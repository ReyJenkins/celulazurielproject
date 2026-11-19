import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectContent, SelectValue, SelectItem } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { AdminMember } from "@/lib/cell-data";
import { editAreaMember, requestAreaMemberChange } from "@/lib/members.functions";
import { editMemberSchema, requestFields, changedPersonalFields, requestMemberSchema } from "@/lib/member-rules";

function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="grid gap-1.5"><Label asChild><span>{label}</span></Label>{children}</label>; }
export function EditMemberDialog({ member, isMaster, userId, onClose }: { member: AdminMember; isMaster: boolean; userId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const edit = useServerFn(editAreaMember);
  const [account, setAccount] = useState(member.user_id ?? "none");
  const accounts = useQuery({ queryKey: ["member-account-options", userId], enabled: isMaster, queryFn: async () => {
    const { data, error } = await supabase.from("profiles").select("id, nome, email").order("nome");
    if (error) throw error; return data ?? [];
  } });
  const mutation = useMutation({ mutationFn: edit, onSuccess: (updated) => {
    qc.setQueryData<AdminMember[]>(["members-area", userId], (old) => old?.map((m) => m.id === updated.id ? updated : m));
    void qc.invalidateQueries({ queryKey: ["members-area"] });
    void qc.invalidateQueries({ queryKey: ["members-admin"] });
    void qc.invalidateQueries({ queryKey: ["members-public"] });
    toast.success("Membro atualizado"); onClose();
  }, onError: (e) => toast.error(e.message) });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const fd = new FormData(e.currentTarget);
    const text = (key: string) => String(fd.get(key) ?? "").trim() || null;
    const num = (key: string) => text(key) === null ? null : Number(text(key)?.replace(",", "."));
    const parsed = editMemberSchema.safeParse({ id: member.id, patch: { full_name: text("full_name"), role_title: text("role_title"), birth_date: text("birth_date"), phone: text("phone"), address: text("address"), bio: text("bio"), photo_url: text("photo_url"), latitude: num("latitude"), longitude: num("longitude"), show_on_map: fd.get("show_on_map") === "on" }, ...(isMaster ? { user_id: account === "none" ? null : account } : {}) });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Revise os dados"); return; }
    mutation.mutate({ data: parsed.data });
  };
  return <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}><DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto" aria-describedby={undefined}>
    <DialogHeader><DialogTitle>Editar membro</DialogTitle></DialogHeader>
    <form onSubmit={submit} className="grid gap-3">
      <Field label="Nome completo"><Input name="full_name" defaultValue={member.full_name} required /></Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Field label="Função"><Input name="role_title" defaultValue={member.role_title} required /></Field><Field label="Nascimento"><Input name="birth_date" type="date" defaultValue={member.birth_date ?? ""} /></Field></div>
      <Field label="Telefone"><Input name="phone" defaultValue={member.phone ?? ""} /></Field>
      <Field label="Endereço"><Input name="address" defaultValue={member.address ?? ""} /></Field>
      <Field label="Bio"><Textarea name="bio" defaultValue={member.bio ?? ""} /></Field>
      <Field label="Foto (URL ou arquivo existente)"><Input name="photo_url" defaultValue={member.photo_url ?? ""} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Latitude"><Input name="latitude" defaultValue={member.latitude ?? ""} /></Field><Field label="Longitude"><Input name="longitude" defaultValue={member.longitude ?? ""} /></Field></div>
      <label className="flex items-center gap-2 text-sm"><input name="show_on_map" type="checkbox" defaultChecked={member.show_on_map} />Mostrar no mapa</label>
      {isMaster && <Field label="Conta vinculada"><Select value={account} onValueChange={setAccount}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem conta vinculada</SelectItem>{(accounts.data ?? []).map((p) => <SelectItem key={p.id} value={p.id}>{p.nome ?? p.email ?? p.id}</SelectItem>)}</SelectContent></Select>{accounts.isError && <p className="text-sm text-destructive">Não foi possível carregar as contas.</p>}</Field>}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>Cancelar</Button><Button disabled={mutation.isPending}>{mutation.isPending ? "Salvando..." : "Salvar alterações"}</Button></div>
    </form>
  </DialogContent></Dialog>;
}
export function RequestMemberDialog({ member, onClose }: { member: AdminMember; onClose: () => void }) {
  const request = useServerFn(requestAreaMemberChange);
  const qc = useQueryClient();
  const mutation = useMutation({ mutationFn: request, onSuccess: () => { toast.success("Solicitação enviada para aprovação do Master"); void qc.invalidateQueries({ queryKey: ["my-requests"] }); void qc.invalidateQueries({ queryKey: ["solicitacoes-pendentes"] }); onClose(); }, onError: (e) => toast.error(e.message) });
  return <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}><DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto"><DialogHeader><DialogTitle>Solicitar Alteração</DialogTitle><DialogDescription>{member.full_name}</DialogDescription></DialogHeader>
    <form className="grid gap-4" onSubmit={(e) => {
      e.preventDefault(); const fd = new FormData(e.currentTarget);
      const next = Object.fromEntries(Object.keys(requestFields).map((key) => [key, String(fd.get(key) ?? "").trim() || null]));
      const parsed = requestMemberSchema.safeParse({ id: member.id, patch: changedPersonalFields({ ...member }, next) });
      if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Revise os dados"); return; }
      mutation.mutate({ data: parsed.data });
    }}>
      {Object.entries(requestFields).map(([key, label]) => <Field key={key} label={label}>{key === "bio" ? <Textarea name={key} defaultValue={member.bio ?? ""} /> : <Input name={key} type={key === "birth_date" ? "date" : "text"} defaultValue={member[key as keyof typeof requestFields] ?? ""} required={key === "full_name"} />}</Field>)}
      <Button disabled={mutation.isPending}>{mutation.isPending ? "Enviando..." : "Enviar solicitação"}</Button>
    </form>
  </DialogContent></Dialog>;
}
