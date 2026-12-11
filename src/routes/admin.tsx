import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useMemo, useEffect, type FormEvent } from "react";
import { toast } from "sonner";
import { ExternalLink, Pencil, Search, Trash2, Tv, UserPlus, X, Users, Calendar, Image, MessageSquare, ShieldCheck } from "lucide-react";
import { SiteLayout } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useLeader } from "@/lib/use-leader";
import { excluirOuSolicitar, type TabelaAlvo } from "@/lib/solicitacoes";
import { resetPasswordWithPin } from "@/lib/pin-reset.functions";
import { useServerFn } from "@tanstack/react-start";
import {
  attachEventLinkFallback,
  eventsQuery,
  formatEventSchedulePt,
  galleryQuery,
  isMissingColumnError,
  type AdminMember,
} from "@/lib/cell-data";
import { EditMemberDialog, RequestMemberDialog, RegisterMemberDialog } from "@/components/MemberDialogs";
import { FeedbackTab } from "@/components/FeedbackTab";
import { MemberAvatar } from "@/components/MemberAvatar";
import { getPinState, listAreaMembers } from "@/lib/members.functions";
import { memberPermissions, type Permissions, showPinCreation } from "@/lib/member-rules";
import { ConfirmAction } from "@/components/ConfirmAction";
import { EventEditDialog, PhotoEditDialog, MyRequests } from "@/components/ManagementDialogs";
import { AttendanceTab } from "@/components/AttendanceTab";
import { StoragePhoto } from "@/components/StoragePhoto";
import type { CellEvent, GalleryPhoto } from "@/lib/cell-data";
import { fetchAddressByCep, formatCep, formatPhone, geocodeAddress, DEFAULT_COORDINATES } from "@/lib/geo";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Área do líder — Célula Zuriel" },
      { name: "description", content: "Área restrita para o líder gerenciar membros, eventos e fotos." },
      { property: "og:title", content: "Área do líder — Célula Zuriel" },
      { property: "og:description", content: "Gestão da célula." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      throw redirect({ to: "/admin", search: { redirect: window.location.pathname + window.location.search } });
    }
    const { data: profile } = await supabase.from("profiles").select("papel, status_acesso").eq("id", user.id).maybeSingle();
    if (!profile || profile.status_acesso !== "Aprovado") {
      throw redirect({ to: "/admin" });
    }
    const permissions = memberPermissions(profile.papel, true);
    if (!permissions.membersView && !permissions.attendanceView && !permissions.eventsView && !permissions.photosView && !permissions.feedbackView) {
      throw redirect({ to: "/" });
    }
  },
  component: AdminPage,
});

async function uploadFile(file: File) {
  const path = `${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;
  const { error } = await supabase.storage.from("fotos").upload(path, file);
  if (error) throw error;
  return path;
}

const text = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "").trim();
  return v === "" ? null : v;
};
const num = (fd: FormData, k: string) => {
  const v = text(fd, k);
  return v == null ? null : Number(v.replace(",", "."));
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function AuthForm() {
  const [mode, setMode] = useState<"in" | "up" | "pin">("in");
  const [busy, setBusy] = useState(false);
  const reset = useServerFn(resetPasswordWithPin);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email")), password = String(fd.get("password"));
    setBusy(true);
    try {
      if (mode === "pin") {
        const r = await reset({ data: { email, pin: String(fd.get("pin")), password } });
        if (r.ok) { toast.success(r.message); setMode("in"); } else toast.error(r.message);
        return;
      }
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) { toast.error(error.message); return; }
        await supabase.rpc("registrar_acesso" as never);
      } else {
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/admin` } });
        if (error) { toast.error(error.message); return; }
        toast.success("Conta criada! Confirme pelo e-mail se solicitado e aguarde a liberação.");
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="surface-card mx-auto grid max-w-sm gap-4 p-6">
      <h1 className="font-display text-2xl">{mode === "in" ? "Entrar" : mode === "up" ? "Criar conta" : "Esqueci minha senha"}</h1>
      <Field label="E-mail"><Input name="email" type="email" required /></Field>
      {mode === "pin" && <Field label="PIN de segurança (6 dígitos)"><Input name="pin" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></Field>}
      <Field label={mode === "pin" ? "Nova senha" : "Senha"}><Input name="password" type="password" minLength={6} required /></Field>
      <Button disabled={busy}>{mode === "in" ? "Entrar" : mode === "up" ? "Cadastrar" : "Redefinir senha"}</Button>
      <button type="button" className="text-sm text-muted-foreground underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
        {mode === "in" ? "Não tem conta? Cadastre-se" : "Já tenho conta"}
      </button>
      {mode === "in" && (
        <button type="button" className="text-sm text-muted-foreground underline" onClick={() => setMode("pin")}>Esqueci minha senha</button>
      )}
    </form>
  );
}

function PinCard({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const getState = useServerFn(getPinState);
  const { data: hasPin, isError, refetch } = useQuery({ queryKey: ["pin-state", userId], queryFn: () => getState() });
  const mutation = useMutation({
    mutationFn: async (pin: string) => {
      const { error } = await supabase.rpc("definir_pin", { _pin: pin });
      if (error) throw error;
    }, onSuccess: () => { qc.setQueryData(["pin-state", userId], true); toast.success("PIN salvo"); }, onError: (e) => toast.error(e.message)
  });
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const pin = String(new FormData(form).get("pin"));
    mutation.mutate(pin);
  };
  if (isError) return <div className="mt-6 text-center"><p className="text-sm text-destructive">Não foi possível verificar o PIN.</p><Button variant="ghost" onClick={() => void refetch()}>Tentar novamente</Button></div>;
  if (!showPinCreation(hasPin)) return null;
  return (
    <form onSubmit={submit} className="surface-card mx-auto mt-6 flex max-w-md items-end gap-3 p-4">
      <div className="grid flex-1 gap-1.5">
        <Label>PIN de recuperação de senha</Label>
        <Input name="pin" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="6 dígitos" required />
      </div>
      <Button disabled={mutation.isPending} variant="outline">Salvar PIN</Button>
    </form>
  );
}

function MembersTab({ permissions, userId }: { permissions: Permissions; userId: string }) {
  const qc = useQueryClient();
  const list = useServerFn(listAreaMembers);
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ["members-area", userId], queryFn: () => list() });
  const [editing, setEditing] = useState<AdminMember | null>(null);
  const [requesting, setRequesting] = useState<AdminMember | null>(null);
  const [showRegisterDialog, setShowRegisterDialog] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [selectedMember, setSelectedMember] = useState<AdminMember | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const availableRoles = useMemo(() => {
    const roles = new Set<string>();
    (data ?? []).forEach((m) => {
      if (m.role_title && m.role_title.trim()) {
        roles.add(m.role_title.trim());
      }
    });
    return Array.from(roles).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [data]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    let list = data ?? [];

    if (roleFilter !== "all") {
      list = list.filter((m) => (m.role_title ?? "").trim() === roleFilter);
    }

    if (q.length < 3) return list;

    return list.filter((m) => {
      const name = (m.full_name ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const role = (m.role_title ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      return name.includes(q) || role.includes(q);
    });
  }, [data, searchQuery, roleFilter]);

  const displayedMembers = useMemo(() => {
    if (selectedMember) return [selectedMember];
    if (roleFilter !== "all" || searchQuery.trim().length >= 3) return searchResults;
    return data ?? [];
  }, [selectedMember, roleFilter, searchQuery, searchResults, data]);
  const [phone, setPhone] = useState("");
  const [cep, setCep] = useState("");
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState<{ latitude: number; longitude: number }>(DEFAULT_COORDINATES);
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

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["members-admin"] });
    void qc.invalidateQueries({ queryKey: ["members-public"] });
    void qc.invalidateQueries({ queryKey: ["members-area"] });
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setBusy(true);
    try {
      const file = fd.get("photo") as File;
      const photo_url = file && file.size > 0 ? await uploadFile(file) : null;
      const full_name = text(fd, "full_name");
      if (!full_name) throw new Error("Informe o nome completo");

      let lat = coords.latitude;
      let lng = coords.longitude;
      if (address && address.trim()) {
        if (!lat || !lng || (lat === DEFAULT_COORDINATES.latitude && lng === DEFAULT_COORDINATES.longitude)) {
          const g = await geocodeAddress(address, cep);
          lat = g.latitude;
          lng = g.longitude;
        }
      }

      const { error } = await supabase.from("members").insert({
        full_name,
        role_title: text(fd, "role_title") ?? "Membro",
        birth_date: text(fd, "birth_date"),
        phone: phone ? formatPhone(phone) : null,
        address: address || null,
        bio: text(fd, "bio"),
        latitude: lat,
        longitude: lng,
        photo_url,
        show_on_map: fd.get("show_on_map") === "on",
      });
      if (error) throw error;
      toast.success("Membro cadastrado");
      form.reset();
      setPhone("");
      setCep("");
      setAddress("");
      setCoords(DEFAULT_COORDINATES);
      refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (await excluirOuSolicitar("members" satisfies TabelaAlvo, id, permissions.membersDelete)) refresh();
  };

  const canCreate = permissions.membersCreate;
  const canEdit = permissions.membersEdit;
  const canDelete = permissions.membersDelete;
  const canRequestChange = permissions.membersRequestChange;
  const isReadOnly = !canCreate && !canEdit && !canDelete && !canRequestChange;

  return (
    <div className="grid gap-8 lg:grid-cols-[380px_1fr] items-start">
      {canCreate && (
        <form onSubmit={submit} className="surface-card grid gap-3 p-5 h-fit w-full">
          <h2 className="font-display text-xl">Novo membro</h2>
          <Field label="Nome completo"><Input name="full_name" required /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Função"><Input name="role_title" placeholder="Membro" /></Field>
            <Field label="Nascimento"><Input name="birth_date" type="date" /></Field>
          </div>
          <Field label="Telefone (privado)">
            <Input
              name="phone"
              value={phone}
              onChange={(e) => setPhone(formatPhone(e.target.value))}
              placeholder="(11) 99999-9999"
            />
          </Field>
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
              <Field label="Endereço (privado)">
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
          <Field label="Bio"><Textarea name="bio" rows={2} /></Field>
          <Field label="Foto"><Input name="photo" type="file" accept="image/*" /></Field>
          <label className="flex items-center gap-2 text-sm">
            <input name="show_on_map" type="checkbox" defaultChecked />
            Mostrar no mapa
          </label>
          <Button disabled={busy}>{busy ? "Salvando..." : "Salvar"}</Button>
        </form>
      )}

      <div className="grid content-start gap-3 min-w-0">
        {!isReadOnly && (data ?? []).length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <div className="relative flex items-center">
                  <Search className="absolute left-3 size-4 text-muted-foreground pointer-events-none" />
                  <Input
                    type="text"
                    placeholder="Pesquisar membro (mínimo 3 caracteres)..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSelectedMember(null);
                      setIsDropdownOpen(true);
                    }}
                    onFocus={() => setIsDropdownOpen(true)}
                    className="pl-9 pr-9 bg-surface-card"
                  />
                  {searchQuery && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-1 size-7 text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedMember(null);
                        setIsDropdownOpen(false);
                      }}
                    >
                      <X className="size-3.5" />
                    </Button>
                  )}
                </div>

                {isDropdownOpen && searchQuery.trim().length >= 3 && (
                  <div className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-lg">
                    {searchResults.length === 0 ? (
                      <p className="p-3 text-center text-xs text-muted-foreground">
                        Nenhum membro encontrado com &quot;{searchQuery}&quot;
                      </p>
                    ) : (
                      <ul className="space-y-0.5">
                        {searchResults.map((m) => (
                          <li
                            key={m.id}
                            onClick={() => {
                              setSelectedMember(m);
                              setSearchQuery(m.full_name);
                              setIsDropdownOpen(false);
                            }}
                            className="flex cursor-pointer items-center justify-between gap-2 rounded-sm px-3 py-2 text-sm hover:bg-muted transition-colors"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <MemberAvatar photoUrl={m.photo_url} name={m.full_name} size="sm" />
                              <div className="min-w-0">
                                <p className="truncate font-medium text-foreground">{m.full_name}</p>
                                <p className="truncate text-xs text-muted-foreground">{m.role_title}</p>
                              </div>
                            </div>
                            <span className="text-xs text-primary font-medium shrink-0 ml-2">Selecionar</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <div className="w-full sm:w-48 shrink-0">
                <Select
                  value={roleFilter}
                  onValueChange={(val) => {
                    setRoleFilter(val);
                    setSelectedMember(null);
                  }}
                >
                  <SelectTrigger className="bg-surface-card w-full">
                    <SelectValue placeholder="Todas as funções" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as funções</SelectItem>
                    {availableRoles.map((role) => (
                      <SelectItem key={role} value={role}>
                        {role}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {(selectedMember || roleFilter !== "all") && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-primary/10 px-3 py-1.5 text-xs text-primary">
                <span>
                  {selectedMember ? (
                    <>Membro selecionado: <strong>{selectedMember.full_name}</strong></>
                  ) : (
                    <>Filtrando por função: <strong>{roleFilter}</strong> ({displayedMembers.length} {displayedMembers.length === 1 ? "membro" : "membros"})</>
                  )}
                </span>
                <button
                  type="button"
                  className="font-medium underline hover:text-primary/80 cursor-pointer"
                  onClick={() => {
                    setSelectedMember(null);
                    setRoleFilter("all");
                    setSearchQuery("");
                  }}
                >
                  Limpar filtros (ver todos)
                </button>
              </div>
            )}
          </div>
        )}

        <ul className="grid content-start gap-2 min-w-0">
          {isPending && <li className="text-sm text-muted-foreground">Carregando membros...</li>}
          {isError && (
            <li>
              <p className="text-sm text-destructive">Não foi possível carregar os membros.</p>
              <Button variant="outline" onClick={() => void refetch()}>Tentar novamente</Button>
            </li>
          )}
          {data?.length === 0 && (
            <li className="text-sm text-muted-foreground">
              {isReadOnly ? (
                <div className="surface-card p-6 text-center space-y-4">
                  <p>Nenhum cadastro de membro vinculado à sua conta no momento.</p>
                  {canRequestChange && (
                    <Button onClick={() => setShowRegisterDialog(true)}>
                      <UserPlus className="mr-2 size-4" /> Cadastrar meus dados para aprovação do líder
                    </Button>
                  )}
                </div>
              ) : (
                "Nenhum membro cadastrado."
              )}
            </li>
          )}
          {data && data.length > 0 && searchQuery.trim().length >= 3 && displayedMembers.length === 0 && (
            <li className="text-sm text-muted-foreground py-2 text-center">
              Nenhum membro encontrado para o termo pesquisado.
            </li>
          )}
          {displayedMembers.map((m) => (
            <li key={m.id} className="surface-card flex items-center justify-between gap-3 p-3">
              <div className="flex min-w-0 items-center gap-3">
                <MemberAvatar photoUrl={m.photo_url} name={m.full_name} size="md" />
                <div className="min-w-0">
                  <p className="truncate font-medium">{m.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {m.role_title} · {m.phone ?? "sem telefone"} · {m.address ?? "sem endereço"}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                {canEdit && (
                  <Button size="icon" variant="ghost" aria-label={`Editar ${m.full_name}`} title="Editar membro" onClick={() => setEditing(m)}>
                    <Pencil className="size-4" />
                  </Button>
                )}
                {(canDelete || canRequestChange) && (
                  <Button size="icon" variant="ghost" aria-label="Remover" title={canDelete ? "Excluir membro" : "Solicitar exclusão"} onClick={() => setRemoving(m.id)}>
                    <Trash2 className="size-4" />
                  </Button>
                )}
                {canRequestChange && !canEdit && !canDelete && (
                  <Button size="icon" variant="outline" aria-label="Solicitar alteração" title="Solicitar alteração" onClick={() => setRequesting(m)}>
                    <MessageSquare className="size-4" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      {canEdit && editing && <EditMemberDialog member={editing} isMaster={permissions.membersDelete} userId={userId} onClose={() => setEditing(null)} />}
      {canRequestChange && requesting && <RequestMemberDialog member={requesting} onClose={() => setRequesting(null)} />}
      {canRequestChange && showRegisterDialog && <RegisterMemberDialog onClose={() => setShowRegisterDialog(false)} />}
      {(canDelete || canRequestChange) && (
        <ConfirmAction
          open={removing !== null}
          onClose={() => setRemoving(null)}
          title={canDelete ? "Excluir membro?" : "Solicitar exclusão?"}
          description={canDelete ? "O membro será excluído. Esta ação não pode ser desfeita." : "O Master analisará o pedido antes de excluir este membro."}
          actionLabel={canDelete ? "Excluir" : "Enviar pedido"}
          onConfirm={async () => { if (removing) await remove(removing); }}
        />
      )}
    </div>
  );
}

function EventsTab({ permissions }: { permissions: Permissions }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<CellEvent | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const { data } = useQuery(eventsQuery);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["events"] });
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const startsRaw = String(fd.get("starts_at") ?? "").trim();
    const starts = new Date(startsRaw);
    if (Number.isNaN(starts.getTime())) {
      toast.error("Data de início inválida");
      return;
    }

    const endsRaw = text(fd, "ends_at");
    let endsAt: string | null = null;
    if (endsRaw) {
      const ends = new Date(endsRaw);
      if (Number.isNaN(ends.getTime())) {
        toast.error("Data de término inválida");
        return;
      }
      if (ends < starts) {
        toast.error("O término deve ser igual ou posterior ao início");
        return;
      }
      endsAt = ends.toISOString();
    }

    const linkRaw = text(fd, "link");
    let link: string | null = null;
    if (linkRaw) {
      try {
        const normalized = /^https?:\/\//i.test(linkRaw) ? linkRaw : `https://${linkRaw}`;
        new URL(normalized);
        link = normalized;
      } catch {
        toast.error("Informe um link válido (ex: https://...)");
        return;
      }
    }

    const description = text(fd, "description");
    const insertPayload = {
      title: text(fd, "title") ?? "Evento",
      topic: text(fd, "topic"),
      category: text(fd, "category") ?? "Reunião de célula",
      address: text(fd, "address"),
      description,
      starts_at: starts.toISOString(),
      ends_at: endsAt,
      link,
    };

    let { error } = await supabase.from("events").insert(insertPayload as never);
    if (error && isMissingColumnError(error, "link")) {
      const { link: _link, ...rest } = insertPayload;
      const retry = await supabase.from("events").insert({
        ...rest,
        description: attachEventLinkFallback(description, link),
      } as never);
      error = retry.error;
    }
    if (error) { toast.error(error.message); return; }
    toast.success("Evento criado");
    form.reset();
    refresh();
  };
  const remove = async (id: string) => {
    if (await excluirOuSolicitar("events" satisfies TabelaAlvo, id, permissions.eventsDelete)) refresh();
  };

  const canCreate = permissions.eventsCreate;
  const canEdit = permissions.eventsEdit;
  const canDelete = permissions.eventsDelete;
  const isReadOnly = !canCreate && !canEdit && !canDelete;

  if (!permissions.eventsView) {
    return <div className="surface-card p-6 text-center"><p className="text-sm text-muted-foreground">Acesso negado: você não tem permissão para visualizar eventos.</p></div>;
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {canCreate && (
        <form onSubmit={submit} className="surface-card grid gap-3 p-5">
          <h2 className="font-display text-xl">Novo evento</h2>
          <Field label="Título"><Input name="title" required /></Field>
          <Field label="Categoria"><Input name="category" placeholder="Reunião de célula" /></Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Início"><Input name="starts_at" type="datetime-local" required /></Field>
            <Field label="Término"><Input name="ends_at" type="datetime-local" /></Field>
          </div>
          <Field label="Tema"><Input name="topic" /></Field>
          <Field label="Endereço"><Input name="address" /></Field>
          <Field label="Link do evento (opcional)"><Input name="link" type="url" placeholder="https://..." /></Field>
          <Field label="Descrição"><Textarea name="description" rows={2} /></Field>
          <Button>Salvar</Button>
        </form>
      )}
      <ul className="grid content-start gap-2 min-w-0">
        {(data ?? []).map((ev) => (
          <li key={ev.id} className="surface-card flex items-center justify-between gap-3 p-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{ev.title}</p>
              <p className="text-xs text-muted-foreground">{formatEventSchedulePt(ev.starts_at, ev.ends_at)}</p>
              {ev.link && (
                <a
                  href={ev.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary underline"
                >
                  <ExternalLink className="size-3" /> Link do evento
                </a>
              )}
            </div>
            <div className="flex shrink-0 gap-1">
              {canEdit && <Button size="icon" variant="ghost" aria-label={`Editar ${ev.title}`} title="Editar evento" onClick={() => setEditing(ev)}><Pencil className="size-4" /></Button>}
              {(canDelete || permissions.eventsRequestChange) && <Button size="icon" variant="ghost" aria-label="Remover" title={canDelete ? "Excluir evento" : "Solicitar exclusão"} onClick={() => setRemoving(ev.id)}><Trash2 className="size-4" /></Button>}
            </div>
          </li>
        ))}
      </ul>
      {canEdit && editing && <EventEditDialog event={editing} onClose={() => setEditing(null)} />}
      {(canDelete || permissions.eventsRequestChange) && (
        <ConfirmAction open={removing !== null} onClose={() => setRemoving(null)} title={canDelete ? "Excluir registro?" : "Solicitar exclusão?"} description={canDelete ? "Esta exclusão não pode ser desfeita." : "O Master analisará o pedido antes de excluir o registro."} actionLabel={canDelete ? "Excluir" : "Enviar pedido"} onConfirm={async () => { if (removing) await remove(removing); }} />
      )}
    </div>
  );
}

function PhotosTab({ permissions }: { permissions: Permissions }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<GalleryPhoto | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const { data } = useQuery(galleryQuery);
  const [busy, setBusy] = useState(false);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["gallery"] });
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setBusy(true);
    try {
      const path = await uploadFile(fd.get("file") as File);
      const { error } = await supabase.from("gallery_photos").insert({
        image_url: path,
        title: text(fd, "title"),
        description: text(fd, "description"),
        category: text(fd, "category") ?? "Célula",
        taken_on: text(fd, "taken_on"),
      });
      if (error) throw error;
      toast.success("Foto enviada");
      form.reset();
      refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: string) => {
    if (await excluirOuSolicitar("gallery_photos" satisfies TabelaAlvo, id, permissions.photosDelete)) refresh();
  };

  const canCreate = permissions.photosCreate;
  const canEdit = permissions.photosEdit;
  const canDelete = permissions.photosDelete;
  const isReadOnly = !canCreate && !canEdit && !canDelete;

  if (!permissions.photosView) {
    return <div className="surface-card p-6 text-center"><p className="text-sm text-muted-foreground">Acesso negado: você não tem permissão para visualizar fotos.</p></div>;
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {canCreate && (
        <form onSubmit={submit} className="surface-card grid gap-3 p-5">
          <h2 className="font-display text-xl">Enviar foto</h2>
          <Field label="Arquivo"><Input name="file" type="file" accept="image/*" required /></Field>
          <Field label="Título"><Input name="title" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Categoria"><Input name="category" placeholder="Célula" /></Field>
            <Field label="Data"><Input name="taken_on" type="date" /></Field>
          </div>
          <Field label="Descrição"><Textarea name="description" rows={2} /></Field>
          <Button disabled={busy}>{busy ? "Enviando..." : "Enviar"}</Button>
        </form>
      )}
      <ul className="grid content-start gap-2 min-w-0">
        {(data ?? []).map((p) => (
          <li key={p.id} className="surface-card flex items-center justify-between gap-3 p-3">
            <StoragePhoto value={p.image_url} alt={p.title ?? "Foto da célula"} className="size-14 shrink-0 rounded object-cover" />
            <div className="min-w-0 flex-1"><p className="truncate font-medium">{p.title ?? "Sem título"}</p><p className="text-xs text-muted-foreground">{p.category}</p></div>
            <div className="flex shrink-0 gap-1">
              {canEdit && <Button size="icon" variant="ghost" aria-label="Editar foto" title="Editar foto" onClick={() => setEditing(p)}><Pencil className="size-4" /></Button>}
              {(canDelete || permissions.photosRequestChange) && <Button size="icon" variant="ghost" aria-label="Remover" title={canDelete ? "Excluir foto" : "Solicitar exclusão"} onClick={() => setRemoving(p.id)}><Trash2 className="size-4" /></Button>}
            </div>
          </li>
        ))}
      </ul>
      {canEdit && editing && <PhotoEditDialog photo={editing} onClose={() => setEditing(null)} />}
      {(canDelete || permissions.photosRequestChange) && (
        <ConfirmAction open={removing !== null} onClose={() => setRemoving(null)} title={canDelete ? "Excluir registro?" : "Solicitar exclusão?"} description={canDelete ? "Esta exclusão não pode ser desfeita." : "O Master analisará o pedido antes de excluir o registro."} actionLabel={canDelete ? "Excluir" : "Enviar pedido"} onConfirm={async () => { if (removing) await remove(removing); }} />
      )}
    </div>
  );
}

function AdminPage() {
  const { user, profile, isLeader, isMaster, loading } = useLeader();
  const [authCodeHandled, setAuthCodeHandled] = useState(false);

  useEffect(() => {
    if (authCodeHandled || loading) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    if (code) {
      setAuthCodeHandled(true);
      supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
        if (error) toast.error("Falha ao confirmar e-mail: " + error.message);
        else { toast.success("E-mail confirmado! Aguarde a liberação do administrador."); window.location.assign("/admin"); }
      });
    }
  }, [loading, authCodeHandled]);

  const permissions = memberPermissions(profile?.papel ?? null, profile?.status_acesso === "Aprovado");
  const listArea = useServerFn(listAreaMembers);
  const { data: areaMembers } = useQuery({
    queryKey: ["members-area", user?.id],
    enabled: isLeader && !!user?.id,
    queryFn: () => listArea(),
  });

  const showMembersTab = permissions.membersView;
  const showAttendanceTab = permissions.attendanceView;
  const showEventsTab = permissions.eventsView;
  const showPhotosTab = permissions.photosView;
  const showFeedbackTab = permissions.feedbackView;

  const defaultTab = showMembersTab ? "membros" : showFeedbackTab ? "feedback" : "membros";

  return (
    <SiteLayout>
      <section className="mx-auto w-full max-w-6xl px-5 py-14">
        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : !user ? (
          <AuthForm />
        ) : profile?.status_acesso !== "Aprovado" ? (
          <>
            <div className="surface-card mx-auto max-w-md p-6 text-center">
              <h1 className="font-display text-2xl">{profile?.status_acesso === "Bloqueado" ? "Acesso bloqueado" : "Aguardando liberação do administrador"}</h1>
              <p className="mt-2 text-sm text-muted-foreground">Seu cadastro precisa ser aprovado pelo Master antes de usar o sistema.</p>
              <Button className="mt-4" variant="outline" onClick={() => supabase.auth.signOut()}>Sair</Button>
            </div>
            <PinCard userId={user.id} />
          </>
        ) : !isLeader ? (
          <>
            <div className="surface-card mx-auto max-w-md p-6 text-center">
              <h1 className="font-display text-2xl">Meus dados</h1>
              <p className="mt-1 text-sm text-muted-foreground">Área do Membro</p>
              <div className="mt-4 flex justify-center gap-2">
                <Button variant="outline" onClick={() => supabase.auth.signOut()}>Sair</Button>
              </div>
            </div>
            {showMembersTab && <div className="mt-6"><MembersTab key={user.id} permissions={permissions} userId={user.id} /></div>}
            {showFeedbackTab && <MyRequests userId={user.id} />}
            <PinCard userId={user.id} />
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="eyebrow">Área do líder</p>
                <h1 className="mt-1 font-display text-3xl">Gestão da célula</h1>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => supabase.auth.signOut()}>Sair</Button>
              </div>
            </div>
            {(showMembersTab || showAttendanceTab || showEventsTab || showPhotosTab || showFeedbackTab) && (
              <Tabs defaultValue={defaultTab} className="mt-8">
                <TabsList className="h-auto flex-wrap">
                  {showMembersTab && <TabsTrigger value="membros"><Users className="mr-2 size-4" />Membros</TabsTrigger>}
                  {showAttendanceTab && <TabsTrigger value="frequencia"><Calendar className="mr-2 size-4" />Frequência</TabsTrigger>}
                  {showEventsTab && <TabsTrigger value="eventos"><Calendar className="mr-2 size-4" />Eventos</TabsTrigger>}
                  {showPhotosTab && <TabsTrigger value="fotos"><Image className="mr-2 size-4" />Fotos</TabsTrigger>}
                  {showFeedbackTab && <TabsTrigger value="feedback"><MessageSquare className="mr-2 size-4" />Fale com o Líder / Sugestões</TabsTrigger>}
                  {permissions.projectorAccess && (
                    <a
                      href="https://kingstudio-gamma.vercel.app/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center whitespace-nowrap rounded-md px-3 py-1 text-sm font-medium ring-offset-background cursor-pointer transition-all hover:bg-background/80 hover:text-foreground text-muted-foreground gap-1.5"
                    >
                      <Tv className="size-4" />
                      Projetor
                    </a>
                  )}
                </TabsList>
                {showMembersTab && <TabsContent value="membros" className="mt-6"><MembersTab key={user.id} permissions={permissions} userId={user.id} /></TabsContent>}
                {showAttendanceTab && <TabsContent value="frequencia" className="mt-6"><AttendanceTab isMaster={isMaster} members={areaMembers ?? []} /></TabsContent>}
                {showEventsTab && <TabsContent value="eventos" className="mt-6"><EventsTab permissions={permissions} /></TabsContent>}
                {showPhotosTab && <TabsContent value="fotos" className="mt-6"><PhotosTab permissions={permissions} /></TabsContent>}
                {showFeedbackTab && <TabsContent value="feedback" className="mt-6"><FeedbackTab user={user} profile={profile} /></TabsContent>}
              </Tabs>
            )}
            <PinCard userId={user.id} />
          </>
        )}
      </section>
    </SiteLayout>
  );
}
