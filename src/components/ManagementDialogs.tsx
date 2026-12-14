import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { editEvent, editPhoto, listMyRequests } from "@/lib/management.functions";
import { formatDateTimePt, type CellEvent, type GalleryPhoto } from "@/lib/cell-data";

export function EventEditDialog({ event, onClose }: { event: CellEvent; onClose: () => void }) {
 const edit = useServerFn(editEvent); const qc = useQueryClient();
 const mutation = useMutation({ mutationFn: edit, onSuccess: () => { void qc.invalidateQueries({ queryKey: ["events"] }); toast.success("Evento atualizado"); onClose(); }, onError: (e) => toast.error(e.message) });
 const date = new Date(event.starts_at); const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16);
 return <Dialog open onOpenChange={(v) => { if (!v && !mutation.isPending) onClose(); }}><DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto" aria-describedby={undefined}><DialogHeader><DialogTitle>Editar evento</DialogTitle></DialogHeader><form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); const text = (k: string) => String(fd.get(k) ?? "").trim(); const starts = new Date(text("starts_at")); if (Number.isNaN(starts.getTime())) { toast.error("Data inválida"); return; } mutation.mutate({ data: { id: event.id, patch: { title: text("title"), category: text("category"), starts_at: starts.toISOString(), topic: text("topic") || null, address: text("address") || null, description: text("description") || null } } }); }}>
 {[["title","Título",event.title],["category","Categoria",event.category],["starts_at","Data e hora",localDate],["topic","Tema",event.topic],["address","Endereço",event.address]].map(([key,label,value]) => <label key={key ?? ""} className="grid gap-1.5 text-sm">{label}<Input name={key ?? ""} type={key === "starts_at" ? "datetime-local" : "text"} defaultValue={value ?? ""} required={key === "title" || key === "category" || key === "starts_at"} /></label>)}
 <label className="grid gap-1.5 text-sm">Descrição<Textarea name="description" defaultValue={event.description ?? ""} /></label><Button disabled={mutation.isPending}>{mutation.isPending ? "Salvando..." : "Salvar alterações"}</Button></form></DialogContent></Dialog>;
}
export function PhotoEditDialog({ photo, onClose }: { photo: GalleryPhoto; onClose: () => void }) {
 const edit = useServerFn(editPhoto); const qc = useQueryClient();
 const mutation = useMutation({ mutationFn: edit, onSuccess: () => { void qc.invalidateQueries({ queryKey: ["gallery"] }); toast.success("Foto atualizada"); onClose(); }, onError: (e) => toast.error(e.message) });
 return <Dialog open onOpenChange={(v) => { if (!v && !mutation.isPending) onClose(); }}><DialogContent className="w-[calc(100%-2rem)]" aria-describedby={undefined}><DialogHeader><DialogTitle>Editar foto</DialogTitle></DialogHeader><form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); mutation.mutate({ data: { id: photo.id, patch: { title: String(fd.get("title") ?? "").trim() || null, category: String(fd.get("category") ?? "").trim() } } }); }}><label className="grid gap-1.5 text-sm">Título<Input name="title" defaultValue={photo.title ?? ""} /></label><label className="grid gap-1.5 text-sm">Categoria<Input name="category" defaultValue={photo.category} required /></label><Button disabled={mutation.isPending}>{mutation.isPending ? "Salvando..." : "Salvar alterações"}</Button></form></DialogContent></Dialog>;
}
export function MyRequests({ userId }: { userId: string }) {
 const list = useServerFn(listMyRequests);
 const { data, isPending, isError, refetch } = useQuery({ queryKey: ["my-requests", userId], queryFn: () => list(), refetchInterval: 30000 });
 return <section className="mt-8"><h2 className="font-display text-xl">Minhas Solicitações</h2>{isPending ? <p className="mt-4 text-sm text-muted-foreground">Carregando...</p> : isError ? <Button variant="outline" className="mt-4" onClick={() => void refetch()}>Tentar novamente</Button> : !data?.length ? <p className="mt-4 text-sm text-muted-foreground">Nenhuma solicitação enviada.</p> : <ul className="mt-4 grid gap-3">{data.map((r) => <li key={r.id} className="surface-card flex flex-wrap items-center justify-between gap-3 p-4"><time className="text-sm">{formatDateTimePt(r.created_at)}</time><Badge variant={r.status === "Recusado" ? "destructive" : r.status === "Aprovado" ? "default" : "secondary"}>{r.status === "Pendente" ? "Em análise" : r.status}</Badge></li>)}</ul>}</section>;
}