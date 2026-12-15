import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { TransferMasterDialog } from "@/components/TransferMasterDialog";
import { transferMaster, updateRequest, deleteRequest, deleteUserAccount } from "@/lib/management.functions";
import { Pencil, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ConfirmAction } from "@/components/ConfirmAction";
import { toast } from "sonner";
import { SiteLayout } from "@/components/SiteLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useLeader, type Papel, type Profile } from "@/lib/use-leader";
import { formatDateTimePt } from "@/lib/cell-data";
import { memberPermissions } from "@/lib/member-rules";

export const Route = createFileRoute("/aprovacoes")({
  head: () => ({
    meta: [
      { title: "Central de Aprovações — Célula Zuriel" },
      { name: "description", content: "Área exclusiva do Master e Admin para aprovar usuários e solicitações." },
      { property: "og:title", content: "Central de Aprovações — Célula Zuriel" },
      { property: "og:description", content: "Aprovação de usuários e alterações." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    let user = null;
    try {
      const { data } = await supabase.auth.getUser();
      user = data.user;
    } catch {
      return;
    }
    if (!user) {
      throw redirect({ to: "/admin" });
    }
    try {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("papel, status_acesso")
        .eq("id", user.id)
        .maybeSingle();
      if (error) return;
      if (!profile || profile.status_acesso !== "Aprovado") {
        throw redirect({ to: "/admin" });
      }
      const permissions = memberPermissions(profile.papel, true);
      if (!permissions.approvalsView) {
        throw redirect({ to: "/admin" });
      }
    } catch (err) {
      if (err && typeof err === "object" && "to" in err) throw err;
    }
  },
  component: AprovacoesPage,
});

type Solicitacao = {
  id: string; tabela_alvo: string; registro_id: string; tipo_solicitacao: string;
  dados_novos: unknown; status: string; solicitante_id: string; created_at: string;
};

const TABELAS: Record<string, string> = { members: "Membros", events: "Eventos", gallery_photos: "Fotos", locations: "Locais" };

function UsuariosTab({ meuId, isMaster }: { meuId: string; isMaster: boolean }) {
  const qc = useQueryClient();
  const [target, setTarget] = useState<Profile | null>(null);
  const [deletingUser, setDeletingUser] = useState<Profile | null>(null);
  const transfer = useServerFn(transferMaster);
  const removeUser = useServerFn(deleteUserAccount);
  const mutation = useMutation({ mutationFn: transfer, onSuccess: () => { toast.success("Titularidade transferida. Sua conta agora é Admin."); window.location.assign("/admin"); } });
  const deleteMutation = useMutation({
    mutationFn: (id: string) => removeUser({ data: { id } }),
    onSuccess: () => {
      toast.success("Usuário excluído definitivamente. O e-mail já pode ser reutilizado.");
      setDeletingUser(null);
      void qc.invalidateQueries({ queryKey: ["profiles-all"] });
    },
    onError: (e) => toast.error(e.message),
  });
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["profiles-all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, email, nome, papel, status_acesso").order("created_at");
      if (error) throw error;
      return (data ?? []) as Profile[];
    },
  });
  const update = async (id: string, patch: Partial<Profile>) => {
    const { error } = await supabase.from("profiles").update(patch as never).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Usuário atualizado");
    void qc.invalidateQueries({ queryKey: ["profiles-all"] });
  };
  if (isPending) return <p className="text-sm text-muted-foreground">Carregando usuários...</p>;
  if (isError) {
    return (
      <div className="surface-card p-6 text-center space-y-3">
        <p className="text-sm text-destructive">Não foi possível carregar os usuários.</p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>Tentar novamente</Button>
      </div>
    );
  }
  if (!data || data.length === 0) return <p className="text-sm text-muted-foreground">Nenhum usuário encontrado.</p>;
  return (
    <div className="surface-card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-muted-foreground">
          <tr><th className="p-3">Usuário</th><th className="p-3">Acesso</th><th className="p-3">Nível</th><th className="p-3 text-right">Ações</th></tr>
        </thead>
        <tbody>
          {data.map((u) => {
            const eu = u.id === meuId;
            return (
              <tr key={u.id} className="border-t border-border/70">
                <td className="p-3"><p className="font-medium">{u.nome ?? "—"}</p><p className="text-xs text-muted-foreground">{u.email}</p></td>
                <td className="p-3"><Badge variant={u.status_acesso === "Aprovado" ? "default" : "secondary"}>{u.status_acesso}</Badge></td>
                <td className="p-3">
                  {u.papel === "Master" ? <Badge>Master</Badge> : <Select value={u.papel} disabled={eu} onValueChange={(v) => update(u.id, { papel: v as Papel })}>
                    <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                    <SelectContent>{(["Admin", "Comum"] as const).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                  </Select>}
                </td>
                <td className="p-3 text-right">
                  {eu ? <span className="text-xs text-muted-foreground">Você</span> : (
                    <div className="flex flex-wrap justify-end gap-2">
                      {isMaster && <Button size="sm" variant="outline" disabled={u.status_acesso !== "Aprovado"} onClick={() => setTarget(u)}>Transferir Titularidade Master</Button>}
                      <Button size="sm" disabled={u.status_acesso === "Aprovado" || (u.papel === "Master" && !isMaster)} onClick={() => update(u.id, { status_acesso: "Aprovado" })}>Aprovar</Button>
                      <Button size="sm" variant="outline" disabled={u.status_acesso === "Bloqueado" || (u.papel === "Master" && !isMaster)} onClick={() => update(u.id, { status_acesso: "Bloqueado" })}>Desaprovar</Button>
                      {isMaster && u.papel !== "Master" && (
                        <Button size="sm" variant="destructive" onClick={() => setDeletingUser(u)}>
                          <Trash2 className="mr-1.5 size-3.5" />
                          Excluir usuário
                        </Button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <TransferMasterDialog
        target={target}
        onClose={() => setTarget(null)}
        onConfirm={async (t) => {
          await mutation.mutateAsync({ data: { id: t.id } });
        }}
      />
      <ConfirmAction
        open={deletingUser !== null}
        onClose={() => setDeletingUser(null)}
        title="Excluir usuário?"
        description={`A conta de ${deletingUser?.email ?? "usuário"} será excluída definitivamente, permitindo reutilizar o e-mail em um novo cadastro.`}
        actionLabel="Excluir"
        onConfirm={async () => { if (deletingUser) await deleteMutation.mutateAsync(deletingUser.id); }}
      />
    </div>
  );
}

function SolicitacoesTab() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<(Solicitacao & { solicitante: string }) | null>(null);
  const [rawJson, setRawJson] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const saveReq = useServerFn(updateRequest);
  const removeReq = useServerFn(deleteRequest);

  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["solicitacoes-pendentes"],
    queryFn: async () => {
      const [{ data: sol, error }, { data: perfis }] = await Promise.all([
        supabase.from("solicitacoes_alteracao").select("*").eq("status", "Pendente").order("created_at"),
        supabase.from("profiles").select("id, nome, email"),
      ]);
      if (error) throw error;
      const nomes = new Map((perfis ?? []).map((p) => [p.id, p.nome ?? p.email]));
      return ((sol ?? []) as Solicitacao[]).map((s) => ({ ...s, solicitante: nomes.get(s.solicitante_id) ?? "—" }));
    },
  });
  const decidir = async (id: string, aprovar: boolean) => {
    const { error } = await supabase.rpc("decidir_solicitacao" as never, { _id: id, _aprovar: aprovar } as never);
    if (error) { toast.error(error.message); return; }
    toast.success(aprovar ? "Solicitação aprovada e aplicada" : "Solicitação recusada");
    void qc.invalidateQueries();
  };
  const handleSaveEdit = async () => {
    if (!editing) return;
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      await saveReq({ data: { id: editing.id, dados_novos: parsed } });
      toast.success("Solicitação atualizada");
      setEditing(null);
      void qc.invalidateQueries({ queryKey: ["solicitacoes-pendentes"] });
    } catch (e) {
      toast.error((e as Error).message || "JSON inválido");
    }
  };
  const handleDelete = async (id: string) => {
    try {
      await removeReq({ data: { id } });
      toast.success("Solicitação excluída");
      void qc.invalidateQueries({ queryKey: ["solicitacoes-pendentes"] });
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  if (isPending) return <p className="text-sm text-muted-foreground">Carregando solicitações...</p>;
  if (isError) {
    return (
      <div className="surface-card p-6 text-center space-y-3">
        <p className="text-sm text-destructive">Não foi possível carregar as solicitações.</p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>Tentar novamente</Button>
      </div>
    );
  }
  if (!data || data.length === 0) return <p className="text-sm text-muted-foreground">Nenhuma solicitação pendente.</p>;
  return (
    <div className="surface-card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-muted-foreground">
          <tr><th className="p-3">Pedido</th><th className="p-3">Solicitante</th><th className="p-3">Dados</th><th className="p-3 text-right">Ações</th></tr>
        </thead>
        <tbody>
          {(data ?? []).map((s) => (
            <tr key={s.id} className="border-t border-border/70 align-top">
              <td className="p-3">
                <Badge variant={s.tipo_solicitacao === "Exclusão" ? "destructive" : "secondary"}>{s.tipo_solicitacao}</Badge>
                <p className="mt-1">{TABELAS[s.tabela_alvo] ?? s.tabela_alvo}</p>
                <p className="text-xs text-muted-foreground">{formatDateTimePt(s.created_at)}</p>
              </td>
              <td className="p-3">{s.solicitante}</td>
              <td className="max-w-xs p-3"><code className="break-all text-xs">{s.dados_novos ? JSON.stringify(s.dados_novos) : s.registro_id}</code></td>
              <td className="p-3 text-right">
                <div className="flex flex-wrap justify-end gap-2">
                  {s.tipo_solicitacao === "Edição" && (
                    <Button size="icon" variant="ghost" title="Editar solicitação" aria-label="Editar solicitação" onClick={() => { setEditing(s); setRawJson(JSON.stringify(s.dados_novos ?? {}, null, 2)); }}>
                      <Pencil className="size-4" />
                    </Button>
                  )}
                  <Button size="icon" variant="ghost" title="Excluir solicitação" aria-label="Excluir solicitação" onClick={() => setDeletingId(s.id)}>
                    <Trash2 className="size-4" />
                  </Button>
                  <Button size="sm" onClick={() => decidir(s.id, true)}>Aprovar</Button>
                  <Button size="sm" variant="outline" onClick={() => decidir(s.id, false)}>Recusar</Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {editing && (
        <Dialog open onOpenChange={(v) => { if (!v) setEditing(null); }}>
          <DialogContent className="w-[calc(100%-2rem)]" aria-describedby={undefined}>
            <DialogHeader><DialogTitle>Editar dados da solicitação</DialogTitle></DialogHeader>
            <div className="grid gap-3">
              <Textarea rows={8} value={rawJson} onChange={(e) => setRawJson(e.target.value)} className="font-mono text-xs" />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
                <Button onClick={() => void handleSaveEdit()}>Salvar</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
      <ConfirmAction
        open={deletingId !== null}
        onClose={() => setDeletingId(null)}
        title="Excluir solicitação?"
        description="A solicitação será removida permanentemente."
        actionLabel="Excluir"
        onConfirm={async () => { if (deletingId) await handleDelete(deletingId); }}
      />
    </div>
  );
}

function AprovacoesPage() {
  const { user, profile, isMaster, loading } = useLeader();
  const permissions = memberPermissions(profile?.papel ?? null, profile?.status_acesso === "Aprovado");
  const canAccess = permissions.approvalsView;

  return (
    <SiteLayout>
      <section className="mx-auto w-full max-w-6xl px-5 py-14">
        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : !user || !canAccess ? (
          <div className="surface-card mx-auto max-w-md p-6 text-center"><p>Acesso exclusivo dos perfis Master e Admin.</p></div>
        ) : (
          <>
            <p className="eyebrow">{isMaster ? "Master" : "Admin"}</p>
            <h1 className="mt-1 font-display text-3xl">Central de Aprovações</h1>
            <ApprovalsPanel userId={user.id} isMaster={isMaster} />
          </>
        )}
      </section>
    </SiteLayout>
  );
}

export function ApprovalsPanel({ userId, isMaster }: { userId: string; isMaster: boolean }) {
  return <Tabs defaultValue={isMaster ? "usuarios" : "solicitacoes"} className="mt-4">
    <TabsList className="h-auto flex-wrap">
      {isMaster && <TabsTrigger value="usuarios">Usuários</TabsTrigger>}
      <TabsTrigger value="solicitacoes">Solicitações de Alteração/Exclusão</TabsTrigger>
    </TabsList>
    {isMaster && <TabsContent value="usuarios" className="mt-6"><UsuariosTab meuId={userId} isMaster={isMaster} /></TabsContent>}
    <TabsContent value="solicitacoes" className="mt-6"><SolicitacoesTab /></TabsContent>
  </Tabs>;
}
