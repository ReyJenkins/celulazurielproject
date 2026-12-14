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
export type UserRole = "Master" | "Admin" | "Comum" | null;
export interface Permissions {
  // Member management
  membersView: boolean;
  membersCreate: boolean;
  membersEdit: boolean;
  membersDelete: boolean;
  membersRequestChange: boolean;
  // Attendance
  attendanceView: boolean;
  attendanceManage: boolean;
  // Events
  eventsView: boolean;
  eventsCreate: boolean;
  eventsEdit: boolean;
  eventsDelete: boolean;
  eventsRequestChange: boolean;
  // Photos
  photosView: boolean;
  photosCreate: boolean;
  photosEdit: boolean;
  photosDelete: boolean;
  photosRequestChange: boolean;
  // Feedback
  feedbackView: boolean;
  feedbackCreate: boolean;
  // Approvals
  approvalsView: boolean;
  approvalsManage: boolean;
  // Projector
  projectorAccess: boolean;
  // Profile
  profileEdit: boolean;
  changePassword: boolean;
}
export function memberPermissions(role: UserRole, approved: boolean): Permissions {
  const isMaster = role === "Master";
  const isAdmin = role === "Admin";
  const isComum = role === "Comum";
  const base = approved && (isMaster || isAdmin || isComum);

  if (!approved) {
    return {
      membersView: false, membersCreate: false, membersEdit: false, membersDelete: false, membersRequestChange: false,
      attendanceView: false, attendanceManage: false,
      eventsView: false, eventsCreate: false, eventsEdit: false, eventsDelete: false, eventsRequestChange: false,
      photosView: false, photosCreate: false, photosEdit: false, photosDelete: false, photosRequestChange: false,
      feedbackView: false, feedbackCreate: false,
      approvalsView: false, approvalsManage: false,
      projectorAccess: false,
      profileEdit: false, changePassword: false,
    };
  }

  if (isMaster) {
    return {
      membersView: true, membersCreate: true, membersEdit: true, membersDelete: true, membersRequestChange: false,
      attendanceView: true, attendanceManage: true,
      eventsView: true, eventsCreate: true, eventsEdit: true, eventsDelete: true, eventsRequestChange: false,
      photosView: true, photosCreate: true, photosEdit: true, photosDelete: true, photosRequestChange: false,
      feedbackView: true, feedbackCreate: true,
      approvalsView: true, approvalsManage: true,
      projectorAccess: true,
      profileEdit: true, changePassword: true,
    };
  }

  if (isAdmin) {
    return {
      membersView: true, membersCreate: true, membersEdit: true, membersDelete: true, membersRequestChange: false,
      attendanceView: true, attendanceManage: true,
      eventsView: true, eventsCreate: true, eventsEdit: true, eventsDelete: true, eventsRequestChange: false,
      photosView: true, photosCreate: true, photosEdit: true, photosDelete: true, photosRequestChange: false,
      feedbackView: true, feedbackCreate: true,
      approvalsView: false, approvalsManage: false,
      projectorAccess: true,
      profileEdit: true, changePassword: true,
    };
  }

  // Comum
  return {
    membersView: true, membersCreate: false, membersEdit: false, membersDelete: false, membersRequestChange: true,
    attendanceView: false, attendanceManage: false,
    eventsView: false, eventsCreate: false, eventsEdit: false, eventsDelete: false, eventsRequestChange: false,
    photosView: false, photosCreate: false, photosEdit: false, photosDelete: false, photosRequestChange: false,
    feedbackView: true, feedbackCreate: true,
    approvalsView: false, approvalsManage: false,
    projectorAccess: false,
    profileEdit: true, changePassword: true,
  };
}
export function showPinCreation(hasPin: boolean | undefined) { return hasPin === false; }