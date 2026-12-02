import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { editMemberSchema, requestMemberSchema } from "./member-rules";

export const listAreaMembers = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data: role, error: roleError } = await context.supabase.rpc("meu_papel");
  if (roleError || !role) throw new Error("Acesso não aprovado");
  let query = context.supabase.from("members").select("id, full_name, role_title, photo_url, bio, birth_date, latitude, longitude, phone, address, show_on_map, user_id").order("full_name");
  if (role === "Comum") query = query.eq("user_id", context.userId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
});
export const editAreaMember = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => editMemberSchema.parse(input)).handler(async ({ context, data }) => {
    const { data: role, error: roleError } = await context.supabase.rpc("meu_papel");
    if (roleError || (role !== "Master" && role !== "Admin")) throw new Error("Sem permissão para editar membros");
    if (data.user_id !== undefined && role !== "Master") throw new Error("Apenas o Master pode vincular contas");
    const patch = data.user_id === undefined ? data.patch : { ...data.patch, user_id: data.user_id };
    const { data: member, error } = await context.supabase.from("members").update(patch).eq("id", data.id).select("id, full_name, role_title, photo_url, bio, birth_date, latitude, longitude, phone, address, show_on_map, user_id").single();
    if (error) throw new Error(error.message);
    return member;
  });
export const requestAreaMemberChange = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => requestMemberSchema.parse(input)).handler(async ({ context, data }) => {
    const { data: role } = await context.supabase.rpc("meu_papel");
    if (role !== "Comum") throw new Error("Disponível apenas para usuário Comum aprovado");
    const { data: member } = await context.supabase.from("members").select("id").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    if (!member) throw new Error("Membro não vinculado à sua conta");
    const { error } = await context.supabase.from("solicitacoes_alteracao").insert({ tabela_alvo: "members", registro_id: member.id, tipo_solicitacao: "Edição", dados_novos: data.patch, status: "Pendente", solicitante_id: context.userId });
    if (error) throw new Error(error.code === "23505" ? "Já existe uma solicitação em análise para este registro." : error.message);
    return { ok: true };
  });
export const getPinState = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.rpc("tem_pin");
  if (error) throw new Error(error.message);
  return data === true;
});

export const requestInitialMemberRegistration = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        full_name: z.string().trim().min(1, "Informe o nome completo"),
        phone: z.string().trim().nullable(),
        birth_date: z.string().nullable(),
        address: z.string().trim().nullable(),
        bio: z.string().trim().nullable(),
        latitude: z.number().nullable(),
        longitude: z.number().nullable(),
      })
      .strict()
      .parse(input)
  )
  .handler(async ({ context, data }) => {
    const { data: existing } = await context.supabase
      .from("members")
      .select("id")
      .eq("user_id", context.userId)
      .maybeSingle();

    if (existing) {
      throw new Error("Você já possui um cadastro de membro vinculado.");
    }

    const { error } = await context.supabase
      .from("solicitacoes_alteracao")
      .insert({
        tabela_alvo: "members",
        registro_id: context.userId,
        tipo_solicitacao: "Cadastro",
        dados_novos: data,
        status: "Pendente",
        solicitante_id: context.userId,
      } as never);

    if (error) {
      if (error.code === "23505") {
        throw new Error("Você já possui uma solicitação de cadastro em análise.");
      }
      throw new Error(error.message);
    }

    return { ok: true };
  });
