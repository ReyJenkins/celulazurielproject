import { Link } from "@tanstack/react-router";
import { Grape, Menu } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "Início" },
  { to: "/sobre", label: "Quem somos" },
  { to: "/galeria", label: "Galeria" },
  { to: "/agenda", label: "Agenda" },
  { to: "/aniversariantes", label: "Aniversariantes" },
] as const;

export function SiteLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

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
            <a
              href="https://kingstudio-gamma.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Projetor
            </a>
            <Button asChild size="sm" className="ml-2">
              <Link to="/admin">Área do líder</Link>
            </Button>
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
            <a
              href="https://kingstudio-gamma.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
              className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Projetor
            </a>
            <Link
              to="/admin"
              onClick={() => setOpen(false)}
              className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
            >
              Área do líder
            </Link>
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
    </div>
  );
}
