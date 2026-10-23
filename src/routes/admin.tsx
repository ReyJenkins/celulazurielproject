import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { SiteLayout } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useLeader } from "@/lib/use-leader";
import { excluirOuSolicitar, type TabelaAlvo } from "@/lib/solicitacoes";
import { resetPasswordWithPin } from "@/lib/pin-reset.functions";
import { useServerFn } from "@tanstack/react-start";
import { adminMembersQuery, eventsQuery, formatDateTimePt, galleryQuery } from "@/lib/cell-data";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Área do líder — Célula Zuriel" },
      { name: "description", content: "Área restrita para o líder gerenciar membros, eventos e fotos." },
      { property: "og:title", content: "Área do líder — Célula Zuriel" },
      { property: "og:description", content: "Gestão da célula." },
      { name: "robots", content: "noindex" },
    ],
  }),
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

function PinCard() {
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const pin = String(new FormData(form).get("pin"));
    setBusy(true);
    const { error } = await supabase.rpc("definir_pin" as never, { _pin: pin } as never);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("PIN salvo");
    form.reset();
  };
  return (
    <form onSubmit={submit} className="surface-card mx-auto mt-6 flex max-w-md items-end gap-3 p-4">
      <div className="grid flex-1 gap-1.5">
        <Label>PIN de recuperação de senha</Label>
        <Input name="pin" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="6 dígitos" required />
      </div>
      <Button disabled={busy} variant="outline">Salvar PIN</Button>
    </form>
  );
}

function MembersTab({ isMaster }: { isMaster: boolean }) {
  const qc = useQueryClient();
  const { data } = useQuery(adminMembersQuery);
  const [busy, setBusy] = useState(false);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["members-admin"] });
    void qc.invalidateQueries({ queryKey: ["members-public"] });
  };
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setBusy(true);
    try {
      const file = fd.get("photo") as File;
      const photo_url = file && file.size > 0 ? await uploadFile(file) : null;
      const { error } = await supabase.from("members").insert({
        full_name: text(fd, "full_name")!,
        role_title: text(fd, "role_title") ?? "Membro",
        birth_date: text(fd, "birth_date"),
        phone: text(fd, "phone"),
        address: text(fd, "address"),
        bio: text(fd, "bio"),
        latitude: num(fd, "latitude"),
        longitude: num(fd, "longitude"),
        photo_url,
      });
      if (error) throw error;
      toast.success("Membro cadastrado");
      form.reset();
      refresh();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (id: string) => {
    if (!confirm(isMaster ? "Remover este membro?" : "Enviar pedido de exclusão para o Master?")) return;
    if (await excluirOuSolicitar("members" satisfies TabelaAlvo, id, isMaster)) refresh();
  };
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={submit} className="surface-card grid gap-3 p-5">
        <h2 className="font-display text-xl">Novo membro</h2>
        <Field label="Nome completo"><Input name="full_name" required /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Função"><Input name="role_title" placeholder="Membro" /></Field>
          <Field label="Nascimento"><Input name="birth_date" type="date" /></Field>
        </div>
        <Field label="Telefone (privado)"><Input name="phone" /></Field>
        <Field label="Endereço (privado)"><Input name="address" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Latitude aprox."><Input name="latitude" placeholder="-16.68" /></Field>
          <Field label="Longitude aprox."><Input name="longitude" placeholder="-49.26" /></Field>
        </div>
        <Field label="Bio"><Textarea name="bio" rows={2} /></Field>
        <Field label="Foto"><Input name="photo" type="file" accept="image/*" /></Field>
        <Button disabled={busy}>{busy ? "Salvando..." : "Salvar"}</Button>
      </form>
      <ul className="grid content-start gap-2">
        {(data ?? []).map((m) => (
          <li key={m.id} className="surface-card flex items-center justify-between gap-3 p-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{m.full_name}</p>
              <p className="truncate text-xs text-muted-foreground">{m.role_title} · {m.phone ?? "sem telefone"} · {m.address ?? "sem endereço"}</p>
            </div>
            <Button size="icon" variant="ghost" aria-label="Remover" onClick={() => remove(m.id)}><Trash2 className="size-4" /></Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EventsTab({ isMaster }: { isMaster: boolean }) {
  const qc = useQueryClient();
  const { data } = useQuery(eventsQuery);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["events"] });
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const { error } = await supabase.from("events").insert({
      title: text(fd, "title")!,
      topic: text(fd, "topic"),
      category: text(fd, "category") ?? "Reunião de célula",
      address: text(fd, "address"),
      description: text(fd, "description"),
      starts_at: new Date(String(fd.get("starts_at"))).toISOString(),
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Evento criado");
    form.reset();
    refresh();
  };
  const remove = async (id: string) => {
    if (!confirm(isMaster ? "Remover este evento?" : "Enviar pedido de exclusão para o Master?")) return;
    if (await excluirOuSolicitar("events" satisfies TabelaAlvo, id, isMaster)) refresh();
  };
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form onSubmit={submit} className="surface-card grid gap-3 p-5">
        <h2 className="font-display text-xl">Novo evento</h2>
        <Field label="Título"><Input name="title" required /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Categoria"><Input name="category" placeholder="Reunião de célula" /></Field>
          <Field label="Data e hora"><Input name="starts_at" type="datetime-local" required /></Field>
        </div>
        <Field label="Tema"><Input name="topic" /></Field>
        <Field label="Endereço"><Input name="address" /></Field>
        <Field label="Descrição"><Textarea name="description" rows={2} /></Field>
        <Button>Salvar</Button>
      </form>
      <ul className="grid content-start gap-2">
        {(data ?? []).map((ev) => (
          <li key={ev.id} className="surface-card flex items-center justify-between gap-3 p-3">
            <div className="min-w-0">
              <p className="truncate font-medium">{ev.title}</p>
              <p className="text-xs text-muted-foreground">{formatDateTimePt(ev.starts_at)}</p>
            </div>
            <Button size="icon" variant="ghost" aria-label="Remover" onClick={() => remove(ev.id)}><Trash2 className="size-4" /></Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PhotosTab({ isMaster }: { isMaster: boolean }) {
  const qc = useQueryClient();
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
    if (!confirm(isMaster ? "Remover esta foto?" : "Enviar pedido de exclusão para o Master?")) return;
    if (await excluirOuSolicitar("gallery_photos" satisfies TabelaAlvo, id, isMaster)) refresh();
  };
  return (
    <div className="grid gap-8 lg:grid-cols-2">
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
      <ul className="grid content-start gap-2">
        {(data ?? []).map((p) => (
          <li key={p.id} className="surface-card flex items-center justify-between gap-3 p-3">
            <p className="truncate font-medium">{p.title ?? "Sem título"} <span className="text-xs text-muted-foreground">· {p.category}</span></p>
            <Button size="icon" variant="ghost" aria-label="Remover" onClick={() => remove(p.id)}><Trash2 className="size-4" /></Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AdminPage() {
  const { user, profile, isLeader, isMaster, loading } = useLeader();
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
            <PinCard />
          </>
        ) : !isLeader ? (
          <>
            <div className="surface-card mx-auto max-w-md p-6 text-center">
              <p>Sua conta (Comum) não tem acesso à gestão.</p>
              <Button className="mt-4" variant="outline" onClick={() => supabase.auth.signOut()}>Sair</Button>
            </div>
            <PinCard />
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div>
                <p className="eyebrow">Área do líder</p>
                <h1 className="mt-1 font-display text-3xl">Gestão da célula</h1>
              </div>
              <Button variant="outline" onClick={() => supabase.auth.signOut()}>Sair</Button>
            </div>
            <Tabs defaultValue="membros" className="mt-8">
              <TabsList>
                <TabsTrigger value="membros">Membros</TabsTrigger>
                <TabsTrigger value="eventos">Eventos</TabsTrigger>
                <TabsTrigger value="fotos">Fotos</TabsTrigger>
              </TabsList>
              <TabsContent value="membros" className="mt-6"><MembersTab isMaster={isMaster} /></TabsContent>
              <TabsContent value="eventos" className="mt-6"><EventsTab isMaster={isMaster} /></TabsContent>
              <TabsContent value="fotos" className="mt-6"><PhotosTab isMaster={isMaster} /></TabsContent>
            </Tabs>
            <PinCard />
          </>
        )}
      </section>
    </SiteLayout>
  );
}
