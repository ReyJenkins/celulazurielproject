import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { changedPersonalFields, memberPermissions, requestMemberSchema, editMemberSchema, showPinCreation } from "./member-rules";

const expect = (value: unknown) => ({ toBe: (expected: unknown) => assert.equal(value, expected), toEqual: (expected: unknown) => assert.deepEqual(value, expected) });

describe("Leader area rules", () => {
  test("One request carries all changed personal fields and omits unchanged fields", () => {
    const patch = changedPersonalFields({ full_name: "Reinaldo", phone: "111", address: "Rua A", bio: null, birth_date: null }, { full_name: "Reinaldo", phone: "222", address: "Rua B", bio: null, birth_date: null });
    assert.deepEqual(patch, { phone: "222", address: "Rua B" });
    assert.equal(requestMemberSchema.safeParse({ id: "00000000-0000-4000-8000-000000000001", patch }).success, true);
    assert.equal(requestMemberSchema.safeParse({ id: "00000000-0000-4000-8000-000000000001", patch: {} }).success, false);
  });
  test("Master and Admin can edit directly", () => { expect(memberPermissions("Master", true).membersEdit).toBe(true); expect(memberPermissions("Admin", true).membersEdit).toBe(true); expect(memberPermissions("Admin", false).membersEdit).toBe(false); });
  test("Comum requests but cannot directly edit", () => { const permissions = memberPermissions("Comum", true); expect(permissions.membersEdit).toBe(false); expect(permissions.membersRequestChange).toBe(true); expect(permissions.approvalsView).toBe(false); expect(requestMemberSchema.safeParse({ id: "00000000-0000-4000-8000-000000000001", patch: { phone: "11912345678", address: "Rua Nova" } }).success).toBe(true); expect(requestMemberSchema.safeParse({ id: "00000000-0000-4000-8000-000000000001", patch: { user_id: "other" } }).success).toBe(false); });
  test("PIN creation is hidden once set and until checked", () => { expect(showPinCreation(true)).toBe(false); expect(showPinCreation(undefined)).toBe(false); expect(showPinCreation(false)).toBe(true); });
  test("Only approved Master sees approvals", () => { expect(memberPermissions("Master", true).approvalsView).toBe(true); expect(memberPermissions("Admin", true).approvalsView).toBe(false); expect(memberPermissions("Master", false).approvalsView).toBe(false); });
  test("Member patch cannot smuggle ownership fields", () => { const patch = { full_name: "Reinaldo", role_title: "Membro", birth_date: null, phone: null, address: null, bio: null, photo_url: null, latitude: null, longitude: null, show_on_map: true }; expect(editMemberSchema.safeParse({ id: "00000000-0000-4000-8000-000000000001", patch }).success).toBe(true); expect(editMemberSchema.safeParse({ id: "00000000-0000-4000-8000-000000000001", patch: { ...patch, user_id: "other" } }).success).toBe(false); });
});
