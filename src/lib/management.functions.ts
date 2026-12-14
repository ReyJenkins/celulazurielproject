import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { attachEventLinkFallback, isMissingColumnError } from "@/lib/cell-data";

export const transferMaster = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => z.object({ id: z.string().uuid() }).strict().parse(v)).handler(async ({ context, data }) => {
 const { error } = await context.supabase.rpc("transferir_titularidade_master", { novo_master_id: data.id });
 if (error) throw new Error(error.message);
 return { ok: true };
});
export const editEvent = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => z.object({
 id: z.string().uuid(),
 patch: z.object({
  title: z.string().trim().min(1),
  category: z.string().trim().min(1),
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime().nullable().optional(),
  topic: z.string().nullable(),
  address: z.string().nullable(),
  description: z.string().nullable(),
  link: z.string().trim().nullable().optional(),
 }).strict(),
}).strict().parse(v)).handler(async ({ context, data }) => {
 const { data: editor } = await context.supabase.rpc("is_editor"); if (!editor) throw new Error("Sem permissão para editar");
 const { data: row, error } = await context.supabase.from("events").update(data.patch as never).eq("id", data.id).select("*").single();
 if (error && isMissingColumnError(error, "link")) {
  const { link, description, ...rest } = data.patch;
  const fallbackPatch = { ...rest, description: attachEventLinkFallback(description ?? null, link ?? null) };
  const retry = await context.supabase.from("events").update(fallbackPatch as never).eq("id", data.id).select("*").single();
  if (retry.error) throw new Error(retry.error.message);
  return retry.data;
 }
 if (error) throw new Error(error.message); return row;
});
export const editPhoto = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => z.object({ id: z.string().uuid(), patch: z.object({ title: z.string().trim().nullable(), category: z.string().trim().min(1) }).strict() }).strict().parse(v)).handler(async ({ context, data }) => {
 const { data: editor } = await context.supabase.rpc("is_editor"); if (!editor) throw new Error("Sem permissão para editar");
 const { data: row, error } = await context.supabase.from("gallery_photos").update(data.patch).eq("id", data.id).select("*").single();
 if (error) throw new Error(error.message); return row;
});
export const listMyRequests = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
 const { data, error } = await context.supabase.from("solicitacoes_alteracao").select("id, tabela_alvo, registro_id, tipo_solicitacao, status, created_at, dados_novos").eq("solicitante_id", context.userId).order("created_at", { ascending: false });
 if (error) throw new Error(error.message); return data ?? [];
});

export const updateRequest = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((v: unknown) =>
  z.object({
   id: z.string().uuid(),
   dados_novos: z.record(z.unknown()),
  }).strict().parse(v)
 )
 .handler(async ({ context, data }) => {
  const { data: editor } = await context.supabase.rpc("is_editor");
  if (!editor) throw new Error("Sem permissão para editar solicitações");
  const { error } = await context.supabase
   .from("solicitacoes_alteracao")
   .update({ dados_novos: data.dados_novos as never })
   .eq("id", data.id)
   .eq("status", "Pendente");
  if (error) throw new Error(error.message);
  return { ok: true };
 });

export const deleteRequest = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((v: unknown) => z.object({ id: z.string().uuid() }).strict().parse(v))
 .handler(async ({ context, data }) => {
  const { data: editor } = await context.supabase.rpc("is_editor");
  if (!editor) throw new Error("Sem permissão para excluir solicitações");
  const { error } = await context.supabase.from("solicitacoes_alteracao").delete().eq("id", data.id);
  if (error) throw new Error(error.message);
  return { ok: true };
 });