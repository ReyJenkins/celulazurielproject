import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ExternalLink, MapPin } from "lucide-react";
import { SiteLayout } from "@/components/SiteLayout";
import { Skeleton } from "@/components/ui/skeleton";
import { eventsQuery, formatEventSchedulePt, isUpcomingOrOngoingEvent, type CellEvent } from "@/lib/cell-data";

export const Route = createFileRoute("/agenda")({
  head: () => ({
    meta: [
      { title: "Agenda — Célula Zuriel" },
      { name: "description", content: "Próximas reuniões, temas e eventos da Célula Zuriel." },
      { property: "og:title", content: "Agenda — Célula Zuriel" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:description", content: "Confira os próximos encontros da célula." },
    ],
  }),
  component: AgendaPage,
});

function EventItem({ event, past }: { event: CellEvent; past?: boolean }) {
  const d = new Date(event.starts_at);
  return (
    <li className={`surface-card flex gap-5 p-5 ${past ? "opacity-60" : ""}`}>
      <div className="gradient-vine flex w-16 shrink-0 flex-col items-center justify-center rounded-lg py-2 text-primary-foreground">
        <span className="font-display text-2xl leading-none">{d.getDate()}</span>
        <span className="text-xs uppercase">{d.toLocaleDateString("pt-BR", { month: "short" })}</span>
      </div>
      <div className="min-w-0">
        <p className="eyebrow">{event.category}</p>
        <h3 className="font-display text-lg font-semibold">{event.title}</h3>
        {event.topic && <p className="text-sm">Tema: {event.topic}</p>}
        {event.description && <p className="mt-1 text-sm text-muted-foreground">{event.description}</p>}
        {event.link && (
          <a
            href={event.link}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-primary underline underline-offset-4 hover:text-primary/80 break-all"
          >
            <ExternalLink className="size-3.5 shrink-0" />
            Acessar link do evento
          </a>
        )}
        <p className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><CalendarDays className="size-3.5" />{formatEventSchedulePt(event.starts_at, event.ends_at)}</span>
          {event.address && <span className="flex items-center gap-1"><MapPin className="size-3.5" />{event.address}</span>}
        </p>
      </div>
    </li>
  );
}

function AgendaPage() {
  const { data, isLoading } = useQuery(eventsQuery);
  const now = new Date();
  const upcoming = (data ?? []).filter((e) => isUpcomingOrOngoingEvent(e, now));
  const past = (data ?? []).filter((e) => !isUpcomingOrOngoingEvent(e, now)).reverse();

  return (
    <SiteLayout>
      <section className="mx-auto w-full max-w-3xl px-5 py-14">
        <p className="eyebrow">Agenda</p>
        <h1 className="mt-2 font-display text-4xl">Próximos encontros</h1>
        <ul className="mt-8 grid gap-4">
          {isLoading && Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
          {upcoming.map((e) => <EventItem key={e.id} event={e} />)}
          {!isLoading && upcoming.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum evento agendado no momento.</p>
          )}
        </ul>
        {past.length > 0 && (
          <>
            <h2 className="mt-14 font-display text-2xl">Já aconteceram</h2>
            <ul className="mt-5 grid gap-4">{past.map((e) => <EventItem key={e.id} event={e} past />)}</ul>
          </>
        )}
      </section>
    </SiteLayout>
  );
}
