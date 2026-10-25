<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Member-area reads and edits use authenticated TanStack server functions with the caller's RLS client; ownership uses a Master-controlled account link, never creator attribution.
- PIN visibility reads only the boolean tem_pin RPC, never the recovery hash; query keys for private member and PIN state include the account ID.
- Shared member dialogs and the approvals panel are reusable UI modules; leader-area tabs own approvals navigation, while the existing approvals URL stays compatible.
