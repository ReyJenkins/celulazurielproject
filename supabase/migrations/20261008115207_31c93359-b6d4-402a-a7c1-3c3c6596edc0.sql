do $$ begin create type public.app_role as enum ('leader','member'); exception when duplicate_object then null; end $$;

create table if not exists public.user_roles (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, role public.app_role not null, created_at timestamptz not null default now(), unique(user_id, role));
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create or replace function public.handle_new_user_role() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where role = 'leader') then
    insert into public.user_roles(user_id, role) values (new.id, 'leader');
  else
    insert into public.user_roles(user_id, role) values (new.id, 'member');
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created_set_role on auth.users;
create trigger on_auth_user_created_set_role after insert on auth.users for each row execute function public.handle_new_user_role();

create table if not exists public.members (id uuid primary key default gen_random_uuid(), full_name text not null, birth_date date, role_title text not null default 'Membro', photo_url text, bio text, phone text, address text, latitude double precision, longitude double precision, show_on_map boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
grant select, insert, update, delete on public.members to authenticated;
grant all on public.members to service_role;
alter table public.members enable row level security;
create policy "leaders manage members" on public.members for all to authenticated using (public.has_role(auth.uid(),'leader')) with check (public.has_role(auth.uid(),'leader'));

create or replace view public.members_public as select id, full_name, role_title, photo_url, bio, birth_date, case when show_on_map then round(latitude::numeric,2)::double precision end as latitude, case when show_on_map then round(longitude::numeric,2)::double precision end as longitude from public.members;
grant select on public.members_public to anon, authenticated;

create table if not exists public.events (id uuid primary key default gen_random_uuid(), title text not null, description text, topic text, category text not null default 'Reunião de célula', address text, starts_at timestamptz not null, ends_at timestamptz, created_at timestamptz not null default now());
create table if not exists public.gallery_photos (id uuid primary key default gen_random_uuid(), image_url text not null, title text, description text, category text not null default 'Célula', taken_on date, created_at timestamptz not null default now());
create table if not exists public.locations (id uuid primary key default gen_random_uuid(), name text not null, kind text not null, address text, latitude double precision not null, longitude double precision not null);
grant select on public.events, public.gallery_photos, public.locations to anon;
grant select, insert, update, delete on public.events, public.gallery_photos, public.locations to authenticated;
grant all on public.events, public.gallery_photos, public.locations to service_role;
alter table public.events enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.locations enable row level security;
create policy "public read events" on public.events for select to anon, authenticated using (true);
create policy "leaders write events" on public.events for all to authenticated using (public.has_role(auth.uid(),'leader')) with check (public.has_role(auth.uid(),'leader'));
create policy "public read gallery" on public.gallery_photos for select to anon, authenticated using (true);
create policy "leaders write gallery" on public.gallery_photos for all to authenticated using (public.has_role(auth.uid(),'leader')) with check (public.has_role(auth.uid(),'leader'));
create policy "public read locations" on public.locations for select to anon, authenticated using (true);
create policy "leaders write locations" on public.locations for all to authenticated using (public.has_role(auth.uid(),'leader')) with check (public.has_role(auth.uid(),'leader'));

create policy "fotos public read" on storage.objects for select to anon, authenticated using (bucket_id = 'fotos');
create policy "fotos leader insert" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and public.has_role(auth.uid(),'leader'));
create policy "fotos leader update" on storage.objects for update to authenticated using (bucket_id = 'fotos' and public.has_role(auth.uid(),'leader'));
create policy "fotos leader delete" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and public.has_role(auth.uid(),'leader'));