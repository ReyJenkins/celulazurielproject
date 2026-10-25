import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { SiteLayout } from "@/components/SiteLayout";
import { StoragePhoto } from "@/components/StoragePhoto";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { formatDatePt, galleryQuery, type GalleryPhoto } from "@/lib/cell-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/galeria")({
  head: () => ({
    meta: [
      { title: "Galeria — Célula Zuriel" },
      { name: "description", content: "Fotos dos encontros, ações e celebrações da Célula Zuriel." },
      { property: "og:title", content: "Galeria — Célula Zuriel" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:description", content: "Momentos da nossa célula em fotos." },
    ],
  }),
  component: GalleryPage,
});

function GalleryPage() {
  const { data, isLoading } = useQuery(galleryQuery);
  const [filter, setFilter] = useState("Todas");
  const [open, setOpen] = useState<GalleryPhoto | null>(null);
  const photos = data ?? [];
  const categories = ["Todas", ...Array.from(new Set(photos.map((p) => p.category)))];
  const shown = filter === "Todas" ? photos : photos.filter((p) => p.category === filter);

  return (
    <SiteLayout>
      <section className="mx-auto w-full max-w-6xl px-5 py-14">
        <p className="eyebrow">Galeria</p>
        <h1 className="mt-2 font-display text-4xl">Momentos que guardamos</h1>
        <div className="mt-6 flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setFilter(c)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm transition-colors",
                filter === c ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted",
              )}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="mt-8 columns-1 gap-4 sm:columns-2 lg:columns-3">
          {isLoading &&
            Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="mb-4 h-64 w-full" />)}
          {shown.map((photo) => (
            <button
              key={photo.id}
              onClick={() => setOpen(photo)}
              className="surface-card group mb-4 block w-full break-inside-avoid overflow-hidden p-0 text-left"
            >
              <StoragePhoto
                value={photo.image_url}
                alt={photo.title ?? "Foto da célula"}
                className="w-full transition-transform duration-500 group-hover:scale-105"
                fallback={<Skeleton className="h-64 w-full" />}
              />
              <div className="p-4">
                <p className="font-display font-semibold">{photo.title ?? "Sem título"}</p>
                <p className="text-xs text-muted-foreground">
                  {photo.category}
                  {photo.taken_on ? ` · ${formatDatePt(photo.taken_on)}` : ""}
                </p>
              </div>
            </button>
          ))}
        </div>
        {!isLoading && shown.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhuma foto ainda.</p>
        )}
      </section>
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <DialogContent className="max-w-3xl">
          {open && (
            <>
              <DialogTitle className="font-display">{open.title ?? "Foto"}</DialogTitle>
              <StoragePhoto value={open.image_url} alt={open.title ?? "Foto"} className="w-full rounded-md" />
              {open.description && <p className="text-sm text-muted-foreground">{open.description}</p>}
            </>
          )}
        </DialogContent>
      </Dialog>
    </SiteLayout>
  );
}
