import { StoragePhoto } from "@/components/StoragePhoto";
import { initials } from "@/lib/cell-data";
import { cn } from "@/lib/utils";

const SIZE_CLASSES = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-12 text-base",
} as const;

export interface MemberAvatarProps {
  photoUrl: string | null;
  name: string;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}

/** Avatar circular de membro com resolução de foto privada/pública e fallback para iniciais. */
export function MemberAvatar({ photoUrl, name, size = "md", className }: MemberAvatarProps) {
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted font-medium text-muted-foreground",
        SIZE_CLASSES[size],
        className,
      )}
    >
      <StoragePhoto
        value={photoUrl}
        alt={name}
        className="size-full"
        fallback={<span aria-hidden="true">{initials(name)}</span>}
      />
    </div>
  );
}
