import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, useMemo } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { SiteLayout } from "@/components/SiteLayout";
import { BirthdayCard } from "@/components/BirthdayCard";
import { StoragePhoto } from "@/components/StoragePhoto";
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
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => setMonth(new Date().getMonth() + 1), []);

  const list = useMemo(() => {
    return (data ?? [])
      .filter((m) => m.birth_date && month && birthdayMonth(m.birth_date) === month)
      .sort((a, b) => birthdayDay(a.birth_date!) - birthdayDay(b.birth_date!));
  }, [data, month]);

  const photoMembers = useMemo(() => {
    return list.filter((m) => !!m.photo_url);
  }, [list]);

  // Reset lightbox if month changes
  useEffect(() => {
    setLightboxIndex(null);
  }, [month]);

  const handleClose = () => setLightboxIndex(null);

  const handlePrev = () => {
    if (photoMembers.length === 0) return;
    setLightboxIndex((prev) => (prev === null ? 0 : (prev - 1 + photoMembers.length) % photoMembers.length));
  };

  const handleNext = () => {
    if (photoMembers.length === 0) return;
    setLightboxIndex((prev) => (prev === null ? 0 : (prev + 1) % photoMembers.length));
  };

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, photoMembers.length]);

  const currentMember = lightboxIndex !== null && photoMembers[lightboxIndex] ? photoMembers[lightboxIndex] : null;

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
          {list.map((m) => (
            <BirthdayCard
              key={m.id}
              member={m}
              onPhotoClick={() => {
                const idx = photoMembers.findIndex((pm) => pm.id === m.id);
                if (idx !== -1) setLightboxIndex(idx);
              }}
            />
          ))}
        </div>
        {!isLoading && list.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum aniversariante neste mês.</p>
        )}
      </section>

      {currentMember && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={handleClose}
        >
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar"
            className="absolute right-4 top-4 z-10 rounded-full bg-black/60 p-2 text-white/80 hover:bg-black/90 hover:text-white transition-colors"
          >
            <X className="size-6" />
          </button>

          {photoMembers.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrev();
                }}
                aria-label="Anterior"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-black/60 p-2.5 text-white/80 hover:bg-black/90 hover:text-white transition-colors md:left-6"
              >
                <ChevronLeft className="size-6 md:size-8" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNext();
                }}
                aria-label="Próximo"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 rounded-full bg-black/60 p-2.5 text-white/80 hover:bg-black/90 hover:text-white transition-colors md:right-6"
              >
                <ChevronRight className="size-6 md:size-8" />
              </button>
            </>
          )}

          <div
            className="relative flex max-h-[90vh] max-w-2xl flex-col items-center p-2 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <StoragePhoto
              value={currentMember.photo_url}
              alt={currentMember.full_name}
              className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain shadow-2xl"
            />
            <div className="mt-4 text-white">
              <p className="font-display text-xl font-bold">{currentMember.full_name}</p>
              <p className="mt-1 text-sm text-white/80">
                Aniversário: {birthdayDay(currentMember.birth_date!)} de{" "}
                {MONTHS_PT[Number(currentMember.birth_date!.split("-")[1]) - 1]}
                {currentMember.role_title ? ` • ${currentMember.role_title}` : ""}
              </p>
              {photoMembers.length > 1 && (
                <p className="mt-1 text-xs text-white/60">
                  {lightboxIndex! + 1} de {photoMembers.length}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </SiteLayout>
  );
}
