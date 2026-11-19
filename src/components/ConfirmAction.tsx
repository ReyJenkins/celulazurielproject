import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";

export function ConfirmAction({ open, onClose, title, description, actionLabel, onConfirm }: { open: boolean; onClose: () => void; title: string; description: string; actionLabel: string; onConfirm: () => Promise<unknown> }) {
 const [busy, setBusy] = useState(false);
 return <AlertDialog open={open} onOpenChange={(v) => { if (!v && !busy) onClose(); }}><AlertDialogContent className="w-[calc(100%-2rem)]"><AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{description}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel><Button disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm(); onClose(); } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível concluir"); } finally { setBusy(false); } }}>{busy ? "Processando..." : actionLabel}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>;
}