import { useEffect, useState } from "react";
import { resolvePhotoUrl } from "@/lib/cell-data";
import { cn } from "@/lib/utils";

/** Exibe uma foto vinda de link público ou do armazenamento privado do app. */
export function StoragePhoto({
  value,
  alt,
  className,
  fallback,
}: {
  value: string | null;
  alt: string;
  className?: string;
  fallback?: React.ReactNode;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!value) {
      setUrl(null);
      return;
    }
    void resolvePhotoUrl(value).then((resolved) => {
      if (active) setUrl(resolved || null);
    });
    return () => {
      active = false;
    };
  }, [value]);

  if (!url) return <>{fallback ?? null}</>;
  return <img src={url} alt={alt} loading="lazy" className={cn("object-cover", className)} />;
}
