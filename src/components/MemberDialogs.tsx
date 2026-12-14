import { useState, useRef, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectContent, SelectValue, SelectItem } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { StoragePhoto } from "@/components/StoragePhoto";
import type { AdminMember } from "@/lib/cell-data";
import { editAreaMember, requestAreaMemberChange, requestInitialMemberRegistration } from "@/lib/members.functions";
import { editMemberSchema, requestFields, changedPersonalFields, requestMemberSchema } from "@/lib/member-rules";
import { fetchAddressByCep, formatCep, formatPhone, geocodeAddress, DEFAULT_COORDINATES } from "@/lib/geo";

function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="grid gap-1.5"><Label asChild><span>{label}</span></Label>{children}</label>; }

export function EditMemberDialog({ member, isMaster, userId, onClose }: { member: AdminMember; isMaster: boolean; userId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const edit = useServerFn(editAreaMember);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [account, setAccount] = useState(member.user_id ?? "none");
  const [phone, setPhone] = useState(member.phone ? formatPhone(member.phone) : "");
  const [cep, setCep] = useState("");
  const [address, setAddress] = useState(member.address ?? "");
  const [coords, setCoords] = useState<{ latitude: number | null; longitude: number | null }>({
    latitude: member.latitude ?? null,
    longitude: member.longitude ?? null,
  });
  const [busyGeocoding, setBusyGeocoding] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [currentPhotoUrl, setCurrentPhotoUrl] = useState<string | null>(member.photo_url ?? null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const handleCepChange = async (val: string) => {
    const formatted = formatCep(val);
    setCep(formatted);
    const clean = formatted.replace(/\D/g, "");
    if (clean.length === 8) {
      setBusyGeocoding(true);
      const foundAddress = await fetchAddressByCep(clean);
      if (foundAddress) {
        setAddress(foundAddress);
        const geo = await geocodeAddress(foundAddress, clean);
        setCoords(geo);
        toast.success("Endereço e coordenadas localizados pelo CEP");
      } else {
        toast.error("CEP não encontrado");
      }
      setBusyGeocoding(false);
    }
  };

  const handleAddressBlur = async () => {
    if (address && address.trim()) {
      setBusyGeocoding(true);
      const geo = await geocodeAddress(address, cep);
      setCoords(geo);
      setBusyGeocoding(false);
    }
  };

  const accounts = useQuery({
    queryKey: ["member-account-options", userId], enabled: isMaster, queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, nome, email").order("nome");
      if (error) throw error; return data ?? [];
    }
  });

  const mutation = useMutation({
    mutationFn: async (payload: { id: string; patch: any; user_id?: string | null | undefined }) => {
      const updateData =
        payload.user_id !== undefined
          ? { ...payload.patch, user_id: payload.user_id }
          : payload.patch;

      const { data: updated, error } = await supabase
        .from("members")
        .update(updateData)
        .eq("id", payload.id)
        .select(
          "id, full_name, role_title, photo_url, bio, birth_date, latitude, longitude, phone, address, show_on_map, user_id"
        )
        .single();

      if (error) {
        try {
          return await edit({ data: payload });
        } catch {
          throw new Error(error.message || "Erro ao atualizar membro no Supabase");
        }
      }
      return updated as AdminMember;
    },
    onSuccess: (updated) => {
      qc.setQueryData<AdminMember[]>(["members-area", userId], (old) =>
        old?.map((m) => (m.id === updated.id ? updated : m))
      );
      void qc.invalidateQueries({ queryKey: ["members-area"] });
      void qc.invalidateQueries({ queryKey: ["members-admin"] });
      void qc.invalidateQueries({ queryKey: ["members-public"] });
      toast.success("Membro atualizado");
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const text = (key: string) => String(fd.get(key) ?? "").trim() || null;

    const latStr = text("latitude");
    const lngStr = text("longitude");
    let lat = latStr !== null ? Number(latStr) : coords.latitude;
    let lng = lngStr !== null ? Number(lngStr) : coords.longitude;
    if (lat !== null && isNaN(lat)) lat = null;
    if (lng !== null && isNaN(lng)) lng = null;

    if (address && address.trim()) {
      if (lat == null || lng == null) {
        const g = await geocodeAddress(address, cep);
        lat = g.latitude;
        lng = g.longitude;
      }
    }

    let finalPhotoUrl = currentPhotoUrl ? currentPhotoUrl.trim() : null;
    if (photoFile && photoFile.size > 0) {
      setUploadingPhoto(true);
      try {
        const path = `${crypto.randomUUID()}-${photoFile.name.replace(/[^\w.-]/g, "_")}`;
        const { error: uploadError } = await supabase.storage.from("fotos").upload(path, photoFile);
        if (uploadError) throw uploadError;
        finalPhotoUrl = path;
      } catch (err) {
        toast.error(`Falha ao fazer upload da foto: ${(err as Error).message}`);
        setUploadingPhoto(false);
        return;
      }
      setUploadingPhoto(false);
    }

    const birthDateVal = text("birth_date");
    const parsed = editMemberSchema.safeParse({
      id: member.id,
      patch: {
        full_name: text("full_name") ?? member.full_name,
        role_title: text("role_title") ?? member.role_title ?? "Membro",
        birth_date: birthDateVal ? birthDateVal.slice(0, 10) : null,
        phone: phone ? formatPhone(phone) : null,
        address: address.trim() || null,
        bio: text("bio"),
        photo_url: finalPhotoUrl,
        latitude: lat,
        longitude: lng,
        show_on_map: fd.get("show_on_map") === "on",
      },
      ...(isMaster ? { user_id: account === "none" ? null : account } : {})
    });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Revise os dados"); return; }
    const { user_id, ...rest } = parsed.data;
    mutation.mutate(user_id !== undefined ? { ...rest, user_id } : rest);
  };

  return <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending && !uploadingPhoto) onClose(); }}><DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto" aria-describedby={undefined}>
    <DialogHeader><DialogTitle>Editar membro</DialogTitle></DialogHeader>
    <form onSubmit={submit} className="grid gap-3">
      <Field label="Nome completo"><Input name="full_name" defaultValue={member.full_name} required /></Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Field label="Função"><Input name="role_title" defaultValue={member.role_title} required /></Field><Field label="Nascimento"><Input name="birth_date" type="date" defaultValue={member.birth_date ? member.birth_date.slice(0, 10) : ""} /></Field></div>
      <Field label="Telefone"><Input name="phone" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="(11) 99999-9999" /></Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="Buscar CEP"><Input value={cep} onChange={(e) => void handleCepChange(e.target.value)} placeholder="00000-000" disabled={busyGeocoding} /></Field>
        <div className="sm:col-span-2">
          <Field label="Endereço">
            <Input
              name="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              onBlur={() => void handleAddressBlur()}
              placeholder="Rua, número, bairro..."
            />
          </Field>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Latitude">
          <Input
            name="latitude"
            type="number"
            step="any"
            value={coords.latitude ?? ""}
            onChange={(e) =>
              setCoords((prev) => ({
                ...prev,
                latitude: e.target.value === "" ? null : Number(e.target.value),
              }))
            }
            placeholder="-23.6700"
          />
        </Field>
        <Field label="Longitude">
          <Input
            name="longitude"
            type="number"
            step="any"
            value={coords.longitude ?? ""}
            onChange={(e) =>
              setCoords((prev) => ({
                ...prev,
                longitude: e.target.value === "" ? null : Number(e.target.value),
              }))
            }
            placeholder="-46.6900"
          />
        </Field>
      </div>
      <Field label="Bio"><Textarea name="bio" defaultValue={member.bio ?? ""} /></Field>

      <Field label="Foto do membro">
        <div className="space-y-3 rounded-lg border border-border p-3">
          {(photoPreview || currentPhotoUrl) && (
            <div className="flex items-center gap-3">
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt="Prévia"
                  className="size-16 rounded-full object-cover border-2 border-primary/40 shadow-sm"
                />
              ) : currentPhotoUrl ? (
                <StoragePhoto
                  value={currentPhotoUrl}
                  alt={member.full_name}
                  className="size-16 rounded-full object-cover border shadow-sm"
                />
              ) : null}
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium">
                  {photoPreview ? "Nova foto selecionada" : "Foto atual"}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs text-destructive hover:bg-destructive/10"
                  onClick={() => {
                    setPhotoFile(null);
                    setPhotoPreview(null);
                    setCurrentPhotoUrl(null);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                >
                  <X className="mr-1 size-3" /> Remover foto
                </Button>
              </div>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="cursor-pointer file:cursor-pointer"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setPhotoFile(file);
                  setPhotoPreview(URL.createObjectURL(file));
                }
              }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Selecione uma imagem do computador. O upload para o Storage é feito automaticamente ao salvar.
          </p>
        </div>
      </Field>

      <label className="flex items-center gap-2 text-sm"><input name="show_on_map" type="checkbox" defaultChecked={member.show_on_map} />Mostrar no mapa</label>
      {isMaster && <Field label="Conta vinculada"><Select value={account} onValueChange={setAccount}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Sem conta vinculada</SelectItem>{(accounts.data ?? []).map((p) => <SelectItem key={p.id} value={p.id}>{p.nome ?? p.email ?? p.id}</SelectItem>)}</SelectContent></Select>{accounts.isError && <p className="text-sm text-destructive">Não foi possível carregar as contas.</p>}</Field>}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={mutation.isPending || uploadingPhoto} onClick={onClose}>Cancelar</Button><Button disabled={mutation.isPending || uploadingPhoto}>{mutation.isPending || uploadingPhoto ? "Salvando..." : "Salvar alterações"}</Button></div>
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

export function RegisterMemberDialog({ onClose }: { onClose: () => void }) {
  const registerFn = useServerFn(requestInitialMemberRegistration);
  const qc = useQueryClient();
  const [phone, setPhone] = useState("");
  const [cep, setCep] = useState("");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState<{ latitude: number | null; longitude: number | null }>({
    latitude: DEFAULT_COORDINATES.latitude,
    longitude: DEFAULT_COORDINATES.longitude,
  });
  const [busyGeocoding, setBusyGeocoding] = useState(false);

  const handleCepChange = async (val: string) => {
    const formatted = formatCep(val);
    setCep(formatted);
    const clean = formatted.replace(/\D/g, "");
    if (clean.length === 8) {
      setBusyGeocoding(true);
      const foundAddress = await fetchAddressByCep(clean);
      if (foundAddress) {
        setAddress(foundAddress);
        const geo = await geocodeAddress(foundAddress, clean);
        setCoords(geo);
        toast.success("Endereço e coordenadas localizados pelo CEP");
      } else {
        toast.error("CEP não encontrado");
      }
      setBusyGeocoding(false);
    }
  };

  const handleAddressBlur = async () => {
    if (address && address.trim()) {
      setBusyGeocoding(true);
      const geo = await geocodeAddress(address, cep);
      setCoords(geo);
      setBusyGeocoding(false);
    }
  };

  const mutation = useMutation({
    mutationFn: registerFn,
    onSuccess: () => {
      toast.success("Cadastro enviado com sucesso para aprovação do líder!");
      void qc.invalidateQueries({ queryKey: ["my-requests"] });
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const fullName = String(fd.get("full_name") ?? "").trim();
    if (!fullName) {
      toast.error("Informe seu nome completo");
      return;
    }

    let lat = coords.latitude;
    let lng = coords.longitude;
    if (address && address.trim()) {
      if (!lat || !lng || (lat === DEFAULT_COORDINATES.latitude && lng === DEFAULT_COORDINATES.longitude)) {
        const g = await geocodeAddress(address, cep);
        lat = g.latitude;
        lng = g.longitude;
      }
    }

    mutation.mutate({
      data: {
        full_name: fullName,
        phone: phone ? formatPhone(phone) : null,
        birth_date: String(fd.get("birth_date") ?? "").trim() || null,
        address: address || null,
        bio: String(fd.get("bio") ?? "").trim() || null,
        latitude: lat,
        longitude: lng,
      },
    });
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cadastrar meus dados na Célula</DialogTitle>
          <DialogDescription>
            Envie seus dados para que o líder aprove e vincule à sua conta.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-3">
          <Field label="Nome completo *">
            <Input name="full_name" placeholder="Seu nome completo" required />
          </Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Telefone">
              <Input
                name="phone"
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value))}
                placeholder="(11) 99999-9999"
              />
            </Field>
            <Field label="Data de nascimento">
              <Input name="birth_date" type="date" />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Buscar CEP">
              <Input
                value={cep}
                onChange={(e) => void handleCepChange(e.target.value)}
                placeholder="00000-000"
                disabled={busyGeocoding}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Endereço">
                <Input
                  name="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  onBlur={() => void handleAddressBlur()}
                  placeholder="Rua, número, bairro..."
                />
              </Field>
            </div>
          </div>
          <Field label="Bio / Um pouco sobre você">
            <Textarea name="bio" rows={2} placeholder="Sua história ou profissão..." />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>
              Cancelar
            </Button>
            <Button disabled={mutation.isPending}>
              {mutation.isPending ? "Enviando..." : "Enviar para Aprovação"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
