import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import type { Profile } from "@/lib/use-leader";

interface TransferMasterDialogProps {
  target: Profile | null;
  onClose: () => void;
  onConfirm: (target: Profile) => Promise<unknown>;
}

export function TransferMasterDialog({
  target,
  onClose,
  onConfirm,
}: TransferMasterDialogProps) {
  const [confirmationText, setConfirmationText] = useState("");
  const [busy, setBusy] = useState(false);

  const canConfirm = confirmationText.trim().toUpperCase() === "TRANSFERIR";

  const handleClose = () => {
    if (busy) return;
    setConfirmationText("");
    onClose();
  };

  const handleConfirm = async () => {
    if (!target || !canConfirm) return;
    setBusy(true);
    try {
      await onConfirm(target);
      handleClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha na transferência");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={target !== null} onOpenChange={(open) => { if (!open) handleClose(); }}>
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-destructive">
            Transferir Titularidade Master?
          </AlertDialogTitle>
          <AlertDialogDescription className="space-y-3 text-left">
            <span>
              Atenção: Você passará a <strong>Admin</strong> e{" "}
              <strong>{target?.nome ?? target?.email ?? "o usuário selecionado"}</strong> será
              o único usuário <strong>Master</strong> da célula.
            </span>
            <span className="block text-xs text-muted-foreground">
              Você perderá o acesso imediato à Central de Aprovações e à gestão de titularidade, e não
              poderá desfazer esta ação por conta própria.
            </span>
            <div className="pt-2">
              <label className="block text-xs font-semibold text-foreground mb-1">
                Para confirmar, digite <span className="font-mono text-destructive">TRANSFERIR</span> abaixo:
              </label>
              <Input
                value={confirmationText}
                onChange={(e) => setConfirmationText(e.target.value)}
                placeholder="TRANSFERIR"
                disabled={busy}
                className="font-mono"
              />
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="mt-4">
          <AlertDialogCancel disabled={busy} onClick={handleClose}>
            Cancelar
          </AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={!canConfirm || busy}
            onClick={handleConfirm}
          >
            {busy ? "Transferindo..." : "Confirmar Transferência"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
