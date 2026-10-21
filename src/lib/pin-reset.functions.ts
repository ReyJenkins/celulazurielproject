import { createServerFn } from "@tanstack/react-start";

/** Redefine a senha se e-mail + PIN conferirem. Público por natureza: valida tudo no servidor. */
export const resetPasswordWithPin = createServerFn({ method: "POST" })
  .inputValidator((input: { email: string; pin: string; password: string }) => {
    const email = String(input?.email ?? "").trim().toLowerCase();
    const pin = String(input?.pin ?? "");
    const password = String(input?.password ?? "");
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 255) throw new Error("E-mail inválido");
    if (!/^\d{6}$/.test(pin)) throw new Error("PIN deve ter 6 dígitos");
    if (password.length < 6 || password.length > 72) throw new Error("Senha deve ter entre 6 e 72 caracteres");
    return { email, pin, password };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: userId, error } = await supabaseAdmin.rpc("verificar_pin" as never, { _email: data.email, _pin: data.pin } as never);
    if (error) return { ok: false, message: error.message.includes("bloqueado") ? error.message : "Não foi possível validar." };
    if (!userId) return { ok: false, message: "E-mail ou PIN incorretos." };
    const { error: upErr } = await supabaseAdmin.auth.admin.updateUserById(userId as unknown as string, { password: data.password });
    if (upErr) return { ok: false, message: "Não foi possível redefinir a senha." };
    return { ok: true, message: "Senha redefinida! Faça login." };
  });
