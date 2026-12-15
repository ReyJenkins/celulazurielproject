-- Ensure active users cannot have duplicate emails while allowing deleted emails to be reused
create unique index if not exists profiles_active_email_unique
  on public.profiles (lower(email))
  where email is not null;

-- When a profile is deleted directly, unlink members and remove residual auth.users row so the email can be reused
create or replace function public.cleanup_deleted_user() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  update public.members set user_id = null where user_id = old.id;
  delete from auth.users where id = old.id;
  return old;
end $$;

drop trigger if exists trg_cleanup_deleted_user on public.profiles;
create trigger trg_cleanup_deleted_user
  after delete on public.profiles
  for each row execute function public.cleanup_deleted_user();
