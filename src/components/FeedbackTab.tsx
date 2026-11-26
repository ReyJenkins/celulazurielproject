import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { MessageSquare, Send, Mail, User, Tag, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { User as SupabaseUser } from "@supabase/supabase-js";

const CATEGORIAS = [
  "Sugestões",
  "Elogios",
  "Reclamações",
  "Louvores da Semana",
] as const;

type Categoria = (typeof CATEGORIAS)[number];

interface FeedbackTabProps {
  user: SupabaseUser;
  profile?: {
    nome?: string | null;
    email?: string | null;
    papel?: string | null;
  } | null;
}

export function FeedbackTab({ user, profile }: FeedbackTabProps) {
  const [nome, setNome] = useState(profile?.nome ?? user.email?.split("@")[0] ?? "");
  const [email, setEmail] = useState(user.email ?? "");
  const [categoria, setCategoria] = useState<Categoria>("Sugestões");
  const [mensagem, setMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);

  const maxChars = 3000;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!nome.trim()) {
      toast.error("Por favor, preencha o seu nome.");
      return;
    }
    if (!email.trim()) {
      toast.error("Por favor, preencha o seu e-mail.");
      return;
    }
    if (!mensagem.trim()) {
      toast.error("Por favor, digite a sua mensagem.");
      return;
    }

    setEnviando(true);
    try {
      // 1. Busca dinamicamente o e-mail do usuário com papel 'Master' na base
      let masterEmail = "reinaldo.atti@gmail.com";
      try {
        const { data: masterUser } = await supabase
          .from("profiles")
          .select("email")
          .eq("papel", "Master")
          .limit(1)
          .maybeSingle();

        if (masterUser?.email) {
          masterEmail = masterUser.email;
        }
      } catch {
        // Fallback default
      }

      const subject = `[Célula Zuriel - ${categoria}] Mensagem de ${nome.trim()}`;
      const body = `Nova mensagem enviada pelo formulário da Área do Líder da Célula Zuriel:

• Nome: ${nome.trim()}
• E-mail: ${email.trim()}
• Categoria: ${categoria}
• Data de Envio: ${new Date().toLocaleString("pt-BR")}

Mensagem:
--------------------------------------------------
${mensagem.trim()}
--------------------------------------------------`;

      let sentViaFunction = false;
      try {
        const res = await supabase.functions.invoke("send-feedback-email", {
          body: {
            to: masterEmail,
            subject,
            text: body,
            nome: nome.trim(),
            email: email.trim(),
            categoria,
            mensagem: mensagem.trim(),
          },
        });

        if (!res.error && res.data) {
          sentViaFunction = true;
        }
      } catch {
        sentViaFunction = false;
      }

      if (sentViaFunction) {
        toast.success("Mensagem enviada com sucesso ao Líder Master!");
        setMensagem("");
      } else {
        // Fallback via mailto
        const mailtoUrl = `mailto:${encodeURIComponent(masterEmail)}?subject=${encodeURIComponent(
          subject
        )}&body=${encodeURIComponent(body)}`;

        window.open(mailtoUrl, "_blank");
        toast.info(
          `Abrindo aplicativo de e-mail para envio ao Master (${masterEmail}).`
        );
      }
    } catch (err) {
      toast.error((err as Error).message || "Erro ao processar mensagem.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="surface-card mx-auto max-w-2xl p-6 sm:p-8">
      <div className="mb-6 flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <MessageSquare className="size-5" />
        </div>
        <div>
          <h2 className="font-display text-xl font-semibold sm:text-2xl">
            Fale com o Líder / Sugestões
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Envie sugestões, dúvidas, elogios ou compartilhe os louvores da semana
            diretamente para a liderança Master da célula.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="fb-nome" className="flex items-center gap-1.5">
              <User className="size-3.5 text-muted-foreground" /> Seu Nome
            </Label>
            <Input
              id="fb-nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Digite seu nome"
              required
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="fb-email" className="flex items-center gap-1.5">
              <Mail className="size-3.5 text-muted-foreground" /> Seu E-mail
            </Label>
            <Input
              id="fb-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu.email@exemplo.com"
              required
            />
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="fb-categoria" className="flex items-center gap-1.5">
            <Tag className="size-3.5 text-muted-foreground" /> Categoria
          </Label>
          <Select
            value={categoria}
            onValueChange={(val) => setCategoria(val as Categoria)}
          >
            <SelectTrigger id="fb-categoria" className="bg-background">
              <SelectValue placeholder="Selecione uma categoria" />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIAS.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat === "Louvores da Semana" ? (
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="size-3.5 text-amber-500" /> {cat}
                    </span>
                  ) : (
                    cat
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="fb-mensagem">Mensagem</Label>
            <span
              className={`text-xs ${
                mensagem.length > maxChars * 0.9
                  ? "text-destructive font-semibold"
                  : "text-muted-foreground"
              }`}
            >
              {mensagem.length} / {maxChars} caracteres
            </span>
          </div>
          <Textarea
            id="fb-mensagem"
            value={mensagem}
            onChange={(e) => {
              if (e.target.value.length <= maxChars) {
                setMensagem(e.target.value);
              }
            }}
            placeholder="Escreva sua mensagem com detalhes..."
            rows={7}
            required
            className="resize-y"
          />
        </div>

        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={enviando} className="gap-2">
            <Send className="size-4" />
            {enviando ? "Enviando..." : "Enviar Mensagem"}
          </Button>
        </div>
      </form>
    </div>
  );
}
