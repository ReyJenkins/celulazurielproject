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

    const { data: meeting, error: meetingErr } = await context.supabase
      .from("cell_meetings" as never)
      .insert({
        date: data.date,
        topic: data.topic,
        location: data.location,
        notes: data.notes,
        leader_id: context.userId,
      } as never)
      .select("*")
      .single();

    if (meetingErr) throw new Error(meetingErr.message);

    // Populate initial attendance rows for all active members
    const { data: members } = await context.supabase
      .from("members")
      .select("id");

    if (members && members.length > 0) {
      const rows = members.map((m: { id: string }) => ({
        meeting_id: (meeting as CellMeeting).id,
        member_id: m.id,
        present: false,
        is_visitor: false,
      }));

      await context.supabase
        .from("cell_attendance" as never)
        .insert(rows as never);
    }

    return meeting as CellMeeting;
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
    return (records ?? []) as CellAttendance[];
  });

export const toggleAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z
      .object({
        attendanceId: z.string().uuid(),
        present: z.boolean(),
      })
      .strict()
  )
  .handler(async ({ context, data }) => {
    const { data: role } = await context.supabase.rpc("meu_papel");
    if (role !== "Master" && role !== "Admin") {
      throw new Error("Sem permissão para registrar presença");
    }

    const { error } = await context.supabase
      .from("cell_attendance" as never)
      .update({ present: data.present } as never)
      .eq("id", data.attendanceId);

    if (error) throw new Error(error.message);
    return { ok: true };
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
