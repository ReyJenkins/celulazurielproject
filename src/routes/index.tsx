import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { CalendarDays, Church, ExternalLink, Heart, MapPin } from "lucide-react";

import { SiteLayout } from "@/components/SiteLayout";
import { MemberGrid } from "@/components/MemberGrid";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { eventsQuery, formatEventSchedulePt, isUpcomingOrOngoingEvent, locationsQuery, publicMembersQuery } from "@/lib/cell-data";
import heroImage from "@/assets/hero-videira.jpg";

const MapWidget = lazy(() => import("@/components/MapWidget"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Célula Zuriel — nossa casa, nossa família" },
      {
        name: "description",
        content:
          "Conheça a célula da Igreja Videira: onde nos reunimos, quem faz parte e o que vem pela frente.",
      },
      { property: "og:title", content: "Célula Zuriel — nossa casa, nossa família" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content: "Mapa da célula, diretório de membros e próximos encontros.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  const members = useQuery(publicMembersQuery);
  const locations = useQuery(locationsQuery);
  const events = useQuery(eventsQuery);

  const now = new Date();
  const nextEvents = (events.data ?? [])
    .filter((event) => isUpcomingOrOngoingEvent(event, now))
    .slice(0, 3);

  return (
    <SiteLayout>
      <section className="relative isolate overflow-hidden">
        <img
          src={heroImage}
          alt="Vinhedo ao pôr do sol"
          width={1920}
          height={1088}
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-0 gradient-vine opacity-85" />
        <div className="relative mx-auto w-full max-w-6xl px-5 py-24 sm:py-32">
          <p className="eyebrow text-primary-foreground/70">Igreja Videira</p>
          <h1 className="mt-3 max-w-2xl font-display text-4xl leading-tight text-primary-foreground sm:text-6xl">
            Uma casa aberta para crescer juntos na fé
          </h1>
          <p className="mt-5 max-w-xl text-base text-primary-foreground/85">
            Somos uma célula: um pequeno grupo que se reúne toda semana para orar, estudar a Palavra
            e caminhar de perto com cada pessoa. Você é bem-vindo desde a primeira visita.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" variant="secondary">
              <Link to="/agenda">Ver próximos encontros</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
            >
              <Link to="/sobre">Como funciona a célula</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-16">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: Church,
              title: "Igreja Videira",
              text: "Fazemos parte de uma rede de células que cuida de pessoas em todas as fases da vida.",
            },
            {
              icon: Heart,
              title: "Cuidado de perto",
              text: "Cada membro é acompanhado por um líder que ora, visita e caminha junto.",
            },
            {
              icon: CalendarDays,
              title: "Todo Sábado, 19h30",
              text: "Reunião semanal na Casa de Paz, com louvor, Palavra e um cafezinho ao final.",
            },
          ].map((item) => (
            <div key={item.title} className="surface-card p-6">
              <item.icon className="size-6 text-primary" />
              <h3 className="mt-4 text-lg">{item.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Onde estamos</p>
            <h2 className="mt-2 text-3xl">O mapa da nossa célula</h2>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground">
              Igreja sede, casa onde a célula se reúne e a região aproximada onde mora cada membro.
            </p>
          </div>
          <ul className="flex flex-wrap gap-4 text-xs text-muted-foreground">
            <li className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-primary" /> Igreja sede
            </li>
            <li className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-gold" /> Local da célula
            </li>
            <li className="flex items-center gap-2">
              <span className="size-3 rounded-full bg-vine" /> Casas dos membros
            </li>
          </ul>
        </div>

        <div className="surface-card mt-6 overflow-hidden">
          <ClientOnly fallback={<Skeleton className="h-[420px] w-full rounded-none" />}>
            <Suspense fallback={<Skeleton className="h-[420px] w-full rounded-none" />}>
              <MapWidget locations={locations.data ?? []} members={members.data ?? []} />
            </Suspense>
          </ClientOnly>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(locations.data ?? []).map((location) => (
            <div key={location.id} className="surface-card flex gap-3 p-4">
              <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <p className="font-medium">{location.name}</p>
                <p className="text-sm text-muted-foreground">{location.address}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-border/70 bg-secondary/40">
        <div className="mx-auto w-full max-w-6xl px-5 py-16">
          <p className="eyebrow">Nossa gente</p>
          <h2 className="mt-2 text-3xl">Quem faz parte</h2>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Passe o mouse sobre cada card para ver a foto e o nome de quem caminha com a gente.
          </p>
          <div className="mt-8">
            {members.isLoading ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="aspect-[4/5] w-full" />
                ))}
              </div>
            ) : (
              <MemberGrid members={members.data ?? []} />
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Agenda</p>
            <h2 className="mt-2 text-3xl">Próximos encontros</h2>
          </div>
          <Button asChild variant="outline">
            <Link to="/agenda">Ver calendário completo</Link>
          </Button>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {nextEvents.map((event) => (
            <div key={event.id} className="surface-card p-5">
              <p className="eyebrow">{event.category}</p>
              <h3 className="mt-2 text-lg">{event.title}</h3>
              <p className="mt-1 text-sm font-medium text-primary">
                {formatEventSchedulePt(event.starts_at, event.ends_at)}
              </p>
              {event.topic ? (
                <p className="mt-2 text-sm text-muted-foreground">Tema: {event.topic}</p>
              ) : null}
              {event.address ? (
                <p className="mt-1 text-sm text-muted-foreground">{event.address}</p>
              ) : null}
              {event.link ? (
                <a
                  href={event.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-primary underline underline-offset-4 hover:text-primary/80"
                >
                  <ExternalLink className="size-3" /> Acessar link
                </a>
              ) : null}
            </div>
          ))}
          {nextEvents.length === 0 && !events.isLoading ? (
            <p className="text-sm text-muted-foreground">Nenhum encontro agendado no momento.</p>
          ) : null}
        </div>
      </section>
    </SiteLayout>
  );
}
