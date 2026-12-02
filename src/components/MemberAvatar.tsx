import { StoragePhoto } from "@/components/StoragePhoto";
import { cn } from "@/lib/utils";

type AvatarSize = "sm" | "md" | "lg";

const SIZE_CLASSES: Record<AvatarSize, string> = {
  sm: "size-9",
  md: "size-11",
  lg: "size-14",
};

export function DefaultMemberAvatarSvg({
  className,
  tone = "default",
}: {
  className?: string;
  tone?: "default" | "on-vine";
}) {
  const shapeClass =
    tone === "on-vine"
      ? "fill-primary-foreground/15 stroke-primary-foreground/80"
      : "fill-primary/15 stroke-primary/75";

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("size-full", className)}
    >
      <circle cx="32" cy="24" r="11" className={shapeClass} strokeWidth="2.2" />
      <path
        d="M14 54C14 44.0589 22.0589 36 32 36C41.9411 36 50 44.0589 50 54"
        className={shapeClass}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MemberAvatar({
  photoUrl,
  name,
  size = "md",
  className,
}: {
  photoUrl: string | null | undefined;
  name: string;
  size?: AvatarSize;
  className?: string;
}) {
  const baseClass = cn(
    "relative shrink-0 overflow-hidden rounded-full border border-border/70 flex items-center justify-center",
    SIZE_CLASSES[size],
    className,
  );

  if (!photoUrl) {
    return (
      <div className={baseClass} title={name}>
        <DefaultMemberAvatarSvg />
      </div>
    );
  }

  return (
    <div className={baseClass}>
      <StoragePhoto
        value={photoUrl}
        alt={name}
        className="size-full object-cover object-[50%_20%]"
        fallback={<DefaultMemberAvatarSvg />}
      />
    </div>
  );
}
