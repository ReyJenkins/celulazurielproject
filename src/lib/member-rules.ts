import { z } from "zod";

export const requestFields = {
  full_name: "Nome completo", phone: "Telefone", address: "Endereço", bio: "Bio", birth_date: "Nascimento",
} as const;
const nullableText = z.string().trim().max(4000).nullable();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(v)), "Data inválida").nullable();
export const memberPatchSchema = z.object({
  full_name: z.string().trim().min(1).max(200), role_title: z.string().trim().min(1).max(200),
  phone: nullableText, address: nullableText, bio: nullableText, birth_date: date,
  photo_url: nullableText, latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(), show_on_map: z.boolean(),
}).strict();
export const editMemberSchema = z.object({ id: z.string().uuid(), patch: memberPatchSchema, user_id: z.string().uuid().nullable().optional() }).strict();
export const requestMemberSchema = z.object({
  id: z.string().uuid(), field: z.enum(["full_name", "phone", "address", "bio", "birth_date"]), value: z.string().trim().max(4000),
}).strict().superRefine((data, ctx) => {
  if (data.field === "full_name" && !data.value) ctx.addIssue({ code: "custom", message: "Informe o nome" });
  if (data.field === "birth_date" && data.value && !date.safeParse(data.value).success) ctx.addIssue({ code: "custom", message: "Data inválida" });
});
export function memberPermissions(role: string | null, approved: boolean) {
  return { edit: approved && (role === "Master" || role === "Admin"), request: approved && role === "Comum", approvals: approved && role === "Master" };
}
export function showPinCreation(hasPin: boolean | undefined) { return hasPin === false; }