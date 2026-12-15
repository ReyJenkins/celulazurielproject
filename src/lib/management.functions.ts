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

export const deleteUserAccount = createServerFn({ method: "POST" })
 .middleware([requireSupabaseAuth])
 .inputValidator((v: unknown) => z.object({ id: z.string().uuid() }).strict().parse(v))
 .handler(async ({ context, data }) => {
  const { data: master } = await context.supabase.rpc("is_master");
  if (!master) throw new Error("Apenas o Master pode excluir usuários");
  if (data.id === context.userId) throw new Error("Você não pode excluir sua própria conta");

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: targetProfile, error: profileErr } = await supabaseAdmin
   .from("profiles")
   .select("id, papel")
   .eq("id", data.id)
   .maybeSingle();
  if (profileErr) throw new Error(profileErr.message);
  if (targetProfile?.papel === "Master") {
   throw new Error("Não é permitido excluir o usuário Master");
  }
  const { count: masterCount, error: masterCountErr } = await supabaseAdmin
   .from("profiles")
   .select("id", { count: "exact", head: true })
   .eq("papel", "Master")
   .eq("status_acesso", "Aprovado");
  if (masterCountErr) throw new Error(masterCountErr.message);
  if (!masterCount || masterCount < 1) {
   throw new Error("Operação bloqueada: é obrigatório manter ao menos um Master ativo");
  }

  // Unlink member records before deleting user so historical member data is preserved
  const { error: unlinkErr } = await supabaseAdmin
   .from("members")
   .update({ user_id: null })
   .eq("user_id", data.id);
  if (unlinkErr) throw new Error(unlinkErr.message);

  // Revoke active sessions and hard-delete from Supabase Auth so the email can be reused
  await supabaseAdmin.auth.admin.signOut(data.id, "global").catch(() => undefined);
  const { error: authErr } = await supabaseAdmin.auth.admin.deleteUser(data.id, false);
  if (authErr && !/not found/i.test(authErr.message)) {
   throw new Error(authErr.message);
  }

  // Ensure no residual profile/role rows remain if auth user was already absent
  await supabaseAdmin.from("profiles").delete().eq("id", data.id);
  return { ok: true };
 });