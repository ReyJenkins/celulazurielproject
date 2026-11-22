import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { CellMeeting, CellAttendance } from "./attendance.types";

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

    const insertPayload: Record<string, unknown> = {
      date: data.date,
      meeting_type: data.meeting_type,
      topic: data.topic,
      location: data.location,
      notes: data.notes,
      leader_id: context.userId,
    };

    let { data: meeting, error: meetingErr } = await context.supabase
      .from("cell_meetings" as never)
      .insert(insertPayload as never)
      .select("*")
      .single();

    // Fallback gracioso caso a coluna meeting_type ainda não tenha sido aplicada no Supabase remoto
    if (meetingErr && (meetingErr.message?.includes("meeting_type") || meetingErr.code === "42703" || meetingErr.code === "PGRST204")) {
      delete insertPayload["meeting_type"];
      const retry = await context.supabase
        .from("cell_meetings" as never)
        .insert({
          ...insertPayload,
          topic: data.topic ? `[${data.meeting_type}] ${data.topic}` : `[${data.meeting_type}]`,
        } as never)
        .select("*")
        .single();
      meeting = retry.data;
      meetingErr = retry.error;
    }

    if (meetingErr || !meeting) throw new Error(meetingErr?.message ?? "Falha ao criar reunião");

    const createdMeeting = meeting as unknown as CellMeeting;

    // Populate initial attendance rows for all active members
    const { data: members } = await context.supabase
      .from("members")
      .select("id");

    if (members && members.length > 0) {
      const rows = members.map((m: { id: string }) => ({
        meeting_id: createdMeeting.id,
        member_id: m.id,
        present: false,
        is_visitor: false,
      }));

      await context.supabase
        .from("cell_attendance" as never)
        .insert(rows as never);
    }

    return createdMeeting;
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
            present: false,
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

      if ((existing as { id?: string } | null)?.id) {
        const { error } = await context.supabase
          .from("cell_attendance" as never)
          .update({ present: data.present } as never)
          .eq("id", (existing as { id: string }).id);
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
