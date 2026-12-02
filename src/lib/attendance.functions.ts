import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import type { CellMeeting, CellAttendance } from "./attendance.types";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const optionalTime = z
  .string()
  .trim()
  .refine((v) => v === "" || TIME_RE.test(v), "Horário inválido")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

function formatYmdInSaoPaulo(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function getCurrentWeekWeekendDates(): { saturdayDate: string; sundayDate: string } {
  const todayYmd = formatYmdInSaoPaulo(new Date());
  const [y, m, d] = todayYmd.split("-").map(Number);
  const anchor = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1, 12, 0, 0));
  const day = anchor.getUTCDay(); // 0=Dom, 1=Seg, ..., 6=Sab
  const daysSinceMonday = (day + 6) % 7;

  const saturday = new Date(anchor);
  saturday.setUTCDate(anchor.getUTCDate() - daysSinceMonday + 5);

  const sunday = new Date(anchor);
  sunday.setUTCDate(anchor.getUTCDate() - daysSinceMonday + 6);

  return {
    saturdayDate: saturday.toISOString().slice(0, 10),
    sundayDate: sunday.toISOString().slice(0, 10),
  };
}

function stripMissingMeetingColumns(
  payload: Record<string, unknown>,
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error) return false;
  const isMissingCol =
    error.code === "42703" ||
    error.code === "PGRST204" ||
    Boolean(error.message?.includes("column")) ||
    Boolean(error.message?.includes("schema cache"));
  if (!isMissingCol) return false;

  let removed = false;
  for (const col of ["meeting_type", "start_time", "end_time"]) {
    if (col in payload && (!error.message || error.message.includes(col))) {
      delete payload[col];
      removed = true;
    }
  }
  if (!removed) {
    for (const col of ["start_time", "end_time", "meeting_type"]) {
      if (col in payload) {
        delete payload[col];
        removed = true;
      }
    }
  }
  return removed;
}

async function insertMeetingWithAttendance(
  supabase: SupabaseClient<Database>,
  payload: {
    date: string;
    meeting_type: string;
    start_time?: string | null;
    end_time?: string | null;
    topic: string | null;
    location: string | null;
    notes: string | null;
    leader_id: string;
  },
): Promise<CellMeeting> {
  const insertPayload: Record<string, unknown> = {
    date: payload.date,
    meeting_type: payload.meeting_type,
    start_time: payload.start_time ?? null,
    end_time: payload.end_time ?? null,
    topic: payload.topic,
    location: payload.location,
    notes: payload.notes,
    leader_id: payload.leader_id,
  };

  let res: { data: unknown; error: { code?: string; message?: string } | null } = await supabase
    .from("cell_meetings" as never)
    .insert(insertPayload as never)
    .select("*")
    .single();

  while (res.error && stripMissingMeetingColumns(insertPayload, res.error)) {
    res = await supabase
      .from("cell_meetings" as never)
      .insert(insertPayload as never)
      .select("*")
      .single();
  }

  if (res.error || !res.data) {
    throw new Error(res.error?.message ?? "Falha ao criar reunião");
  }

  const createdMeeting = res.data as CellMeeting;

  const { data: members } = await supabase.from("members").select("id");
  if (members && members.length > 0) {
    const rows = members.map((m: { id: string }) => ({
      meeting_id: createdMeeting.id,
      member_id: m.id,
      present: true,
      is_visitor: false,
    }));

    await supabase.from("cell_attendance" as never).insert(rows as never);
  }

  return createdMeeting;
}

const inFlightWeeklyEnsures = new Map<string, Promise<{ created: number }>>();

export const ensureWeeklyDefaultMeetings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: role } = await context.supabase.rpc("meu_papel");
    if (role !== "Master" && role !== "Admin") {
      return { created: 0 };
    }

    const { saturdayDate, sundayDate } = getCurrentWeekWeekendDates();
    const lockKey = `${saturdayDate}_${sundayDate}`;
    const existingPromise = inFlightWeeklyEnsures.get(lockKey);
    if (existingPromise) {
      return existingPromise;
    }

    const job = (async () => {
      const { data: existing, error } = await context.supabase
        .from("cell_meetings" as never)
        .select("*")
        .in("date", [saturdayDate, sundayDate]);

      if (error) {
        if (error.code === "PGRST205" || error.message?.includes("does not exist") || error.code === "42P01") {
          return { created: 0 };
        }
        throw new Error(error.message);
      }

      const list = (existing ?? []) as CellMeeting[];
      const hasSaturday = list.some(
        (m) => m.date === saturdayDate && (!m.meeting_type || m.meeting_type === "Célula de Sábado"),
      );
      const hasSunday = list.some(
        (m) => m.date === sundayDate && (!m.meeting_type || m.meeting_type === "Culto de Domingo"),
      );

      let created = 0;

      if (!hasSaturday) {
        try {
          await insertMeetingWithAttendance(context.supabase, {
            date: saturdayDate,
            meeting_type: "Célula de Sábado",
            start_time: "19:30",
            end_time: "21:30",
            topic: null,
            location: "Casa de Paz",
            notes: null,
            leader_id: context.userId,
          });
          created += 1;
        } catch (err) {
          const msg = (err as Error).message ?? "";
          if (!msg.includes("duplicate") && !msg.includes("23505")) throw err;
        }
      }

      if (!hasSunday) {
        try {
          await insertMeetingWithAttendance(context.supabase, {
            date: sundayDate,
            meeting_type: "Culto de Domingo",
            start_time: "18:00",
            end_time: "20:00",
            topic: null,
            location: "Igreja Videira",
            notes: null,
            leader_id: context.userId,
          });
          created += 1;
        } catch (err) {
          const msg = (err as Error).message ?? "";
          if (!msg.includes("duplicate") && !msg.includes("23505")) throw err;
        }
      }

      return { created };
    })().finally(() => {
      inFlightWeeklyEnsures.delete(lockKey);
    });

    inFlightWeeklyEnsures.set(lockKey, job);
    return job;
  });

export const listMeetings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("cell_meetings" as never)
      .select("*")
      .order("date", { ascending: false });

    if (error) {
      // If table doesn't exist yet, return empty list gracefully
      if (error.code === "PGRST205" || error.message?.includes("does not exist") || error.code === "42P01") {
        return [];
      }
      throw new Error(error.message);
    }
    return (data ?? []) as CellMeeting[];
  });

export const createMeeting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) =>
    z
      .object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
        meeting_type: z.enum(["Culto de Domingo", "Célula de Sábado", "Outro dia"]).optional().default("Célula de Sábado"),
        start_time: optionalTime,
        end_time: optionalTime,
        topic: z.string().trim().nullable(),
        location: z.string().trim().nullable(),
        notes: z.string().trim().nullable(),
      })
      .strict()
      .parse(v)
  )
  .handler(async ({ context, data }) => {
    const { data: role } = await context.supabase.rpc("meu_papel");
    if (role !== "Master" && role !== "Admin") {
      throw new Error("Sem permissão para criar reuniões de célula");
    }

    return insertMeetingWithAttendance(context.supabase, {
      date: data.date,
      meeting_type: data.meeting_type,
      start_time: data.start_time ?? null,
      end_time: data.end_time ?? null,
      topic: data.topic || null,
      location: data.location || null,
      notes: data.notes || null,
      leader_id: context.userId,
    });
  });

export const updateMeeting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida"),
        meeting_type: z.enum(["Culto de Domingo", "Célula de Sábado", "Outro dia"]),
        start_time: optionalTime,
        end_time: optionalTime,
        topic: z.string().trim().nullable(),
        location: z.string().trim().nullable(),
        notes: z.string().trim().nullable(),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    const { data: role } = await context.supabase.rpc("meu_papel");
    if (role !== "Master" && role !== "Admin") {
      throw new Error("Sem permissão para editar encontros");
    }

    const patch: Record<string, unknown> = {
      date: data.date,
      meeting_type: data.meeting_type,
      start_time: data.start_time ?? null,
      end_time: data.end_time ?? null,
      topic: data.topic || null,
      location: data.location || null,
      notes: data.notes || null,
    };

    let res: { data: unknown; error: { code?: string; message?: string } | null } =
      await context.supabase
        .from("cell_meetings" as never)
        .update(patch as never)
        .eq("id", data.id)
        .select("*")
        .single();

    while (res.error && stripMissingMeetingColumns(patch, res.error)) {
      res = await context.supabase
        .from("cell_meetings" as never)
        .update(patch as never)
        .eq("id", data.id)
        .select("*")
        .single();
    }

    if (res.error || !res.data) {
      throw new Error(res.error?.message ?? "Falha ao atualizar encontro");
    }

    return res.data as CellMeeting;
  });

export const getMeetingAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ meetingId: z.string().uuid() }).strict().parse(v))
  .handler(async ({ context, data }) => {
    const { data: records, error } = await context.supabase
      .from("cell_attendance" as never)
      .select("id, meeting_id, member_id, present, is_visitor, visitor_name, created_at")
      .eq("meeting_id", data.meetingId);

    if (error) {
      if (error.code === "PGRST205" || error.message?.includes("does not exist") || error.code === "42P01") {
        return [];
      }
      throw new Error(error.message);
    }

    const attendanceList = (records ?? []) as CellAttendance[];

    // Garantir que todos os membros ativos cadastrados existam na chamada deste encontro
    try {
      const { data: allMembers } = await context.supabase
        .from("members")
        .select("id");

      if (allMembers && allMembers.length > 0) {
        const existingMemberIds = new Set(
          attendanceList.filter((a) => !a.is_visitor && a.member_id).map((a) => a.member_id!)
        );
        const missing = allMembers.filter((m: { id: string }) => !existingMemberIds.has(m.id));

        if (missing.length > 0) {
          const newRows = missing.map((m: { id: string }) => ({
            meeting_id: data.meetingId,
            member_id: m.id,
            present: true,
            is_visitor: false,
          }));

          const { data: inserted } = await context.supabase
            .from("cell_attendance" as never)
            .insert(newRows as never)
            .select("id, meeting_id, member_id, present, is_visitor, visitor_name, created_at");

          if (inserted) {
            attendanceList.push(...(inserted as unknown as CellAttendance[]));
          }
        }
      }
    } catch {
      // Prossegue normalmente com a lista existente caso a verificação falhe
    }

    return attendanceList;
  });

export const toggleAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z
      .object({
        attendanceId: z.string().uuid().optional(),
        meetingId: z.string().uuid().optional(),
        memberId: z.string().uuid().optional(),
        present: z.boolean(),
      })
      .strict()
  )
  .handler(async ({ context, data }) => {
    const { data: role } = await context.supabase.rpc("meu_papel");
    if (role !== "Master" && role !== "Admin") {
      throw new Error("Sem permissão para registrar presença");
    }

    if (data.attendanceId) {
      const { error } = await context.supabase
        .from("cell_attendance" as never)
        .update({ present: data.present } as never)
        .eq("id", data.attendanceId);

      if (error) throw new Error(error.message);
      return { ok: true };
    }

    if (data.meetingId && data.memberId) {
      const { data: existing } = await context.supabase
        .from("cell_attendance" as never)
        .select("id")
        .eq("meeting_id", data.meetingId)
        .eq("member_id", data.memberId)
        .maybeSingle();

      const existingRow = existing as unknown as { id?: string } | null;
      if (existingRow?.id) {
        const { error } = await context.supabase
          .from("cell_attendance" as never)
          .update({ present: data.present } as never)
          .eq("id", existingRow.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await context.supabase
          .from("cell_attendance" as never)
          .insert({
            meeting_id: data.meetingId,
            member_id: data.memberId,
            present: data.present,
            is_visitor: false,
          } as never);
        if (error) throw new Error(error.message);
      }
      return { ok: true };
    }

    throw new Error("ID de presença não informado");
  });

export const addVisitorAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z
      .object({
        meetingId: z.string().uuid(),
        visitorName: z.string().trim().min(1, "Informe o nome do visitante"),
      })
      .strict()
  )
  .handler(async ({ context, data }) => {
    const { data: role } = await context.supabase.rpc("meu_papel");
    if (role !== "Master" && role !== "Admin") {
      throw new Error("Sem permissão para adicionar visitantes");
    }

    const { data: record, error } = await context.supabase
      .from("cell_attendance" as never)
      .insert({
        meeting_id: data.meetingId,
        is_visitor: true,
        visitor_name: data.visitorName,
        present: true,
      } as never)
      .select("*")
      .single();

    if (error) throw new Error(error.message);
    return record as CellAttendance;
  });

export const deleteAttendanceRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ attendanceId: z.string().uuid() }).strict())
  .handler(async ({ context, data }) => {
    const { data: role } = await context.supabase.rpc("meu_papel");
    if (role !== "Master" && role !== "Admin") {
      throw new Error("Sem permissão");
    }

    const { error } = await context.supabase
      .from("cell_attendance" as never)
      .delete()
      .eq("id", data.attendanceId);

    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteMeeting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ meetingId: z.string().uuid() }).strict())
  .handler(async ({ context, data }) => {
    const { data: role } = await context.supabase.rpc("meu_papel");
    if (role !== "Master" && role !== "Admin") {
      throw new Error("Sem permissão para excluir reuniões");
    }

    const { error } = await context.supabase
      .from("cell_meetings" as never)
      .delete()
      .eq("id", data.meetingId);

    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getPeriodReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z
      .object({
        startDate: z.string().optional(),
        endDate: z.string().optional(),
      })
      .strict()
  )
  .handler(async ({ context, data }) => {
    let query = context.supabase
      .from("cell_meetings" as never)
      .select("*, cell_attendance(*)")
      .order("date", { ascending: false });

    if (data.startDate) {
      query = query.gte("date", data.startDate);
    }
    if (data.endDate) {
      query = query.lte("date", data.endDate);
    }

    const { data: records, error } = await query;
    if (error) {
      if (error.code === "PGRST205" || error.message?.includes("does not exist") || error.code === "42P01") {
        return [];
      }
      throw new Error(error.message);
    }
    return (records ?? []) as Array<CellMeeting & { cell_attendance: CellAttendance[] }>;
  });
