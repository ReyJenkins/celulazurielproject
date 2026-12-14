import { Link } from "@tanstack/react-router";
import { Grape, Menu, User, LogOut, ChevronDown, Tv, KeyRound, ShieldCheck } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useLeader } from "@/lib/use-leader";
import { memberPermissions } from "@/lib/member-rules";
import { supabase } from "@/integrations/supabase/client";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const NAV = [
  { to: "/", label: "Início" },
  { to: "/sobre", label: "Quem somos" },
  { to: "/galeria", label: "Galeria" },
  { to: "/agenda", label: "Agenda" },
  { to: "/aniversariantes", label: "Aniversariantes" },
] as const;

export function SiteLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const { user, profile, isLeader, approved, loading } = useLeader();

  const roleLabel = profile?.papel === "Comum" ? "Membro" : profile?.papel ?? "Convidado";
  const portalLabel = isLeader ? "Área do líder" : "Área do Líder";
  const permissions = memberPermissions(profile?.papel ?? null, approved);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="gradient-vine flex size-9 items-center justify-center rounded-lg">
              <Grape className="size-5 text-primary-foreground" />
            </span>
            <span className="leading-tight">
              <span className="block font-display text-base font-semibold">Célula Zuriel</span>
              <span className="eyebrow text-[0.6rem]">Igreja Videira</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.to === "/" }}
                activeProps={{ className: "bg-accent text-accent-foreground" }}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}

            {!loading && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="ml-2 gap-2">
                    <User className="size-4 text-primary" />
                    <span className="max-w-28 truncate font-medium">
                      {profile?.nome ?? user.email?.split("@")[0] ?? "Minha Conta"}
                    </span>
                    <Badge variant={profile?.papel === "Master" ? "default" : "secondary"} className="text-[10px] px-1.5 py-0">
                      {roleLabel}
                    </Badge>
                    <ChevronDown className="size-3.5 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  <DropdownMenuLabel className="font-normal text-xs text-muted-foreground truncate">
                    {user.email}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/admin" className="cursor-pointer">
                      <User className="mr-2 size-4" />
                      {portalLabel}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer"
                    onClick={() => setShowChangePassword(true)}
                  >
                    <KeyRound className="mr-2 size-4" />
                    Alterar Senha
                  </DropdownMenuItem>
                  {permissions.approvalsView && (
                    <DropdownMenuItem asChild>
                      <Link to="/aprovacoes" className="cursor-pointer">
                        <ShieldCheck className="mr-2 size-4" />
                        Central de Aprovações
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {permissions.projectorAccess && (
                    <DropdownMenuItem asChild>
                      <a
                        href="https://kingstudio-gamma.vercel.app/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cursor-pointer"
                      >
                        <Tv className="mr-2 size-4" />
                        Projetor
                      </a>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer text-destructive focus:text-destructive"
                    onClick={() => supabase.auth.signOut()}
                  >
                    <LogOut className="mr-2 size-4" />
                    Sair
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild size="sm" className="ml-2">
                <Link to="/admin">Entrar / Área do líder</Link>
              </Button>
            )}
          </nav>

          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Abrir menu"
            onClick={() => setOpen((v) => !v)}
          >
            <Menu className="size-5" />
          </Button>
        </div>

        <div className={cn("border-t border-border/70 md:hidden", open ? "block" : "hidden")}>
          <nav className="mx-auto grid w-full max-w-6xl gap-1 px-5 py-3">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}

            {!loading && user ? (
              <div className="mt-2 border-t pt-2 space-y-1">
                <div className="flex items-center justify-between px-3 py-1 text-sm font-medium">
                  <span className="truncate">{profile?.nome ?? user.email}</span>
                  <Badge variant="outline">{roleLabel}</Badge>
                </div>
                <Link
                  to="/admin"
                  onClick={() => setOpen(false)}
                  className="block rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground text-center"
                >
                  {portalLabel}
                </Link>
                {permissions.approvalsView && (
                  <Link
                    to="/aprovacoes"
                    onClick={() => setOpen(false)}
                    className="flex items-center rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <ShieldCheck className="mr-2 size-4" />
                    Central de Aprovações
                  </Link>
                )}
                {permissions.projectorAccess && (
                  <a
                    href="https://kingstudio-gamma.vercel.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setOpen(false)}
                    className="flex items-center rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <Tv className="mr-2 size-4" />
                    Projetor
                  </a>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-muted-foreground hover:bg-muted hover:text-foreground justify-start"
                  onClick={() => {
                    setOpen(false);
                    setShowChangePassword(true);
                  }}
                >
                  <KeyRound className="mr-2 size-4" /> Alterar Senha
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-destructive hover:bg-destructive/10 justify-start"
                  onClick={() => {
                    setOpen(false);
                    supabase.auth.signOut();
                  }}
                >
                  <LogOut className="mr-2 size-4" /> Sair
                </Button>
              </div>
            ) : (
              <Link
                to="/admin"
                onClick={() => setOpen(false)}
                className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground text-center"
              >
                Entrar / Área do líder
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border/70 bg-secondary/50">
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-5 py-10 text-sm text-muted-foreground sm:grid-cols-2">
          <div>
            <p className="font-display text-base font-semibold text-foreground">Célula Zuriel</p>
            <p className="mt-2 max-w-sm">
              Uma casa aberta, uma família de fé. Nos reunimos toda semana para orar, estudar a
              Palavra e cuidar uns dos outros.
            </p>
          </div>
          <div className="sm:text-right">
            <p>Rua Quararibéia, 367 — Campo Grande, SP</p>
            <p className="mt-1">Reuniões Sábado, 19h30</p>
            <p className="mt-4 text-xs">© {new Date().getFullYear()} Célula Zuriel</p>
          </div>
        </div>
      </footer>

      {showChangePassword && (
        <ChangePasswordDialog onClose={() => setShowChangePassword(false)} />
      )}
    </div>
  );
}
