import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export type TabelaAlvo = "members" | "events" | "gallery_photos" | "locations";

/** Master exclui direto; Admin/Comum geram uma solicitação 'Pendente'. */
export async function excluirOuSolicitar(tabela: TabelaAlvo, id: string, isMaster: boolean) {
  if (isMaster) {
    const { error } = await supabase.from(tabela).delete().eq("id", id);
    if (error) { toast.error(error.message); return false; }
    toast.success("Registro excluído");
    return true;
  }
  return solicitar(tabela, id, "Exclusão", null);
}

export async function solicitar(tabela: TabelaAlvo, id: string, tipo: "Edição" | "Exclusão", dados: Record<string, unknown> | null) {
  const { error } = await supabase.from("solicitacoes_alteracao").insert({
    tabela_alvo: tabela,
    registro_id: id,
    tipo_solicitacao: tipo,
    dados_novos: dados as never,
  } as never);
  if (error) {
    if (error.code === "23505") toast.error("Já existe uma solicitação em análise para este registro.");
    else toast.error(error.message);
    return false;
  }
  toast.success("Solicitação enviada para aprovação da liderança");
  return false;
}
