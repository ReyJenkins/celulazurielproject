import { type PublicMember } from "@/lib/cell-data";
import { StoragePhoto } from "@/components/StoragePhoto";
import { DefaultMemberAvatarSvg } from "@/components/MemberAvatar";

/** Grade do diretório de membros com revelação da foto e do nome no hover. */
export function MemberGrid({ members }: { members: PublicMember[] }) {
  if (members.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhum membro cadastrado ainda. O líder pode adicionar pela área restrita.
      </p>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {members.map((member) => (
        <li key={member.id} className="group">
          <div className="surface-card relative aspect-[4/5] overflow-hidden">
            <div className="absolute inset-0 gradient-vine opacity-90" />
            <StoragePhoto
              value={member.photo_url}
              alt={member.full_name}
              className="absolute inset-0 size-full scale-105 transition-transform duration-500 group-hover:scale-100"
              fallback={<DefaultMemberAvatarSvg tone="on-vine" className="absolute inset-0 size-full p-6" />}
            />
            {!member.photo_url && (
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <DefaultMemberAvatarSvg tone="on-vine" className="size-full" />
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 translate-y-2 bg-gradient-to-t from-black/80 to-transparent p-3 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
              <p className="font-display text-sm font-semibold text-white">{member.full_name}</p>
              <p className="text-xs text-white/75">{member.role_title}</p>
            </div>
          </div>
          <p className="mt-2 truncate text-sm font-medium">{member.full_name}</p>
          <p className="text-xs text-muted-foreground">{member.role_title}</p>
        </li>
      ))}
    </ul>
  );
}
