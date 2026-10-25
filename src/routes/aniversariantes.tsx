import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { BirthdayCard } from "@/components/BirthdayCard";
import { Skeleton } from "@/components/ui/skeleton";
import { birthdayDay, birthdayMonth, MONTHS_PT, publicMembersQuery } from "@/lib/cell-data";

export const Route = createFileRoute("/aniversariantes")({
  head: () => ({
    meta: [
      { title: "Aniversariantes do mês — Célula Zuriel" },
      { name: "description", content: "Celebre com a gente os aniversariantes do mês da Célula Zuriel." },
      { property: "og:title", content: "Aniversariantes do mês — Célula Zuriel" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:description", content: "Quem faz aniversário este mês na nossa célula." },
    ],
  }),
  component: BirthdaysPage,
});

function BirthdaysPage() {
  const { data, isLoading } = useQuery(publicMembersQuery);
  const [month, setMonth] = useState<number | null>(null);
  useEffect(() => setMonth(new Date().getMonth() + 1), []);

  const list = (data ?? [])
    .filter((m) => m.birth_date && month && birthdayMonth(m.birth_date) === month)
    .sort((a, b) => birthdayDay(a.birth_date!) - birthdayDay(b.birth_date!));

  return (
    <SiteLayout>
      <section className="mx-auto w-full max-w-6xl px-5 py-14">
        <p className="eyebrow">Aniversariantes</p>
        <h1 className="mt-2 font-display text-4xl">
          Aniversariantes de {month ? MONTHS_PT[month - 1] : "..."}
        </h1>
        <div className="mt-5 flex flex-wrap gap-2">
          {MONTHS_PT.map((name, i) => (
            <button
              key={name}
              onClick={() => setMonth(i + 1)}
              className={`rounded-full border px-3 py-1 text-xs capitalize ${month === i + 1 ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {isLoading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-60" />)}
          {list.map((m) => <BirthdayCard key={m.id} member={m} />)}
        </div>
        {!isLoading && list.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum aniversariante neste mês.</p>
        )}
      </section>
    </SiteLayout>
  );
}
