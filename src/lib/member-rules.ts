import { z } from "zod";

export const requestFields = {
  full_name: "Nome completo", phone: "Telefone", address: "Endereço", bio: "Bio", birth_date: "Nascimento",
} as const;
const nullableText = z.preprocess(
  (v) => (v === "" || v === undefined ? null : v),
  z.string().trim().max(4000).nullable()
);
const date = z.preprocess(
  (v) => (v === "" || v === undefined ? null : typeof v === "string" ? v.slice(0, 10) : v),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((v) => !Number.isNaN(Date.parse(v)), "Data inválida")
    .nullable()
);
export const memberPatchSchema = z.object({
  full_name: z.string().trim().min(1).max(200), role_title: z.string().trim().min(1).max(200),
  phone: nullableText, address: nullableText, bio: nullableText, birth_date: date,
  photo_url: nullableText, latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(), show_on_map: z.boolean(),
}).strict();
export const editMemberSchema = z.object({ id: z.string().uuid(), patch: memberPatchSchema, user_id: z.string().uuid().nullable().optional() }).strict();
export const personalSchema = memberPatchSchema.pick({ full_name: true, phone: true, address: true, bio: true, birth_date: true });
export const requestMemberSchema = z.object({ id: z.string().uuid(), patch: personalSchema.partial().strict().refine((p) => Object.keys(p).length > 0, "Nenhum campo alterado") }).strict();
export function changedPersonalFields(original: Record<string, unknown>, next: Record<string, unknown>) {
  return Object.fromEntries(Object.keys(requestFields).filter((key) => (original[key] ?? null) !== (next[key] ?? null)).map((key) => [key, next[key] ?? null]));
}
export function memberPermissions(role: string | null, approved: boolean) {
  return { edit: approved && (role === "Master" || role === "Admin"), request: approved && role === "Comum", approvals: approved && role === "Master" };
}
export function showPinCreation(hasPin: boolean | undefined) { return hasPin === false; }