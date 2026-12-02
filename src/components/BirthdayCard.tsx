import {
  ageOn,
  birthdayDay,
  MONTHS_PT,
  type PublicMember,
} from "@/lib/cell-data";
import { StoragePhoto } from "@/components/StoragePhoto";
import { DefaultMemberAvatarSvg } from "@/components/MemberAvatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Cake } from "lucide-react";

/** Cartão de aniversariante com tooltip interativo (idade, dia e parabéns). */
export function BirthdayCard({
  member,
  onPhotoClick,
}: {
  member: PublicMember;
  onPhotoClick?: () => void;
}) {
  if (!member.birth_date) return null;
  const day = birthdayDay(member.birth_date);
  const month = MONTHS_PT[Number(member.birth_date.split("-")[1]) - 1];
  const now = new Date();
  const turning = ageOn(member.birth_date, new Date(now.getFullYear(), 11, 31));

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={() => {
            if (member.photo_url && onPhotoClick) {
              onPhotoClick();
            }
          }}
          className={`surface-card group w-full overflow-hidden p-0 text-left transition-shadow hover:shadow-[var(--shadow-lift)] ${member.photo_url ? "cursor-pointer" : ""}`}
        >
          <div className="relative aspect-[4/3] overflow-hidden">
            <div className="absolute inset-0 gradient-vine opacity-90" />
            <StoragePhoto
              value={member.photo_url}
              alt={member.full_name}
              className="absolute inset-0 size-full object-cover object-[50%_20%] transition-transform duration-500 group-hover:scale-105"
              fallback={<DefaultMemberAvatarSvg tone="on-vine" className="absolute inset-0 size-full p-5" />}
            />
            {!member.photo_url && (
              <div className="absolute inset-0 flex items-center justify-center p-5">
                <DefaultMemberAvatarSvg tone="on-vine" className="size-full" />
              </div>
            )}
            <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-gold px-2.5 py-1 text-xs font-semibold text-gold-foreground">
              <Cake className="size-3.5" /> dia {day}
            </span>
          </div>
          <div className="p-4">
            <p className="font-display text-base font-semibold">{member.full_name}</p>
            <p className="text-sm text-muted-foreground">{member.role_title}</p>
          </div>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-56 text-center">
        <p className="font-semibold">
          {day} de {month} — {turning} anos
        </p>
        <p className="mt-1 text-xs opacity-90">
          Parabéns, {member.full_name.split(" ")[0]}! Que este novo ano seja de graça, saúde e
          frutos abundantes.
        </p>
      </TooltipContent>
    </Tooltip>
  );
}
