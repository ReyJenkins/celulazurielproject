do $$ begin
  if not exists (select 1 from pg_type where typname='app_role' and typnamespace='public'::regnamespace) then
    create type public.app_role as enum ('leader','member');
  end if;
end $$;

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
drop policy if exists "own roles" on public.user_roles;
create policy "own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.handle_new_user_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where role = 'leader') then
    insert into public.user_roles(user_id, role) values (new.id, 'leader');
  else
    insert into public.user_roles(user_id, role) values (new.id, 'member');
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created_set_role on auth.users;
create trigger on_auth_user_created_set_role after insert on auth.users
for each row execute function public.handle_new_user_role();

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  role_title text not null default 'Membro',
  photo_url text, bio text, birth_date date,
  phone text, address text,
  latitude double precision, longitude double precision,
  show_on_map boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.members to authenticated;
grant all on public.members to service_role;
alter table public.members enable row level security;
drop policy if exists "leaders manage members" on public.members;
create policy "leaders manage members" on public.members for all to authenticated
  using (public.has_role(auth.uid(),'leader')) with check (public.has_role(auth.uid(),'leader'));

create or replace view public.members_public as
  select id, full_name, role_title, photo_url, bio, birth_date,
    case when show_on_map then round(latitude::numeric, 2)::double precision end as latitude,
    case when show_on_map then round(longitude::numeric, 2)::double precision end as longitude
  from public.members;
grant select on public.members_public to anon, authenticated;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null, description text, topic text,
  category text not null default 'Reunião de célula',
  address text, starts_at timestamptz not null, ends_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  image_url text not null, title text, description text,
  category text not null default 'Célula', taken_on date,
  created_at timestamptz not null default now()
);
create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null, kind text not null, address text,
  latitude double precision not null, longitude double precision not null
);
grant select on public.events, public.gallery_photos, public.locations to anon;
grant select, insert, update, delete on public.events, public.gallery_photos, public.locations to authenticated;
grant all on public.events, public.gallery_photos, public.locations to service_role;
alter table public.events enable row level security;
alter table public.gallery_photos enable row level security;
alter table public.locations enable row level security;
drop policy if exists "public read events" on public.events;
drop policy if exists "leaders write events" on public.events;
drop policy if exists "public read gallery" on public.gallery_photos;
drop policy if exists "leaders write gallery" on public.gallery_photos;
drop policy if exists "public read locations" on public.locations;
drop policy if exists "leaders write locations" on public.locations;
create policy "public read events" on public.events for select to anon, authenticated using (true);
create policy "leaders write events" on public.events for all to authenticated using (public.has_role(auth.uid(),'leader')) with check (public.has_role(auth.uid(),'leader'));
create policy "public read gallery" on public.gallery_photos for select to anon, authenticated using (true);
create policy "leaders write gallery" on public.gallery_photos for all to authenticated using (public.has_role(auth.uid(),'leader')) with check (public.has_role(auth.uid(),'leader'));
create policy "public read locations" on public.locations for select to anon, authenticated using (true);
create policy "leaders write locations" on public.locations for all to authenticated using (public.has_role(auth.uid(),'leader')) with check (public.has_role(auth.uid(),'leader'));

drop policy if exists "fotos public read" on storage.objects;
drop policy if exists "fotos leader insert" on storage.objects;
drop policy if exists "fotos leader update" on storage.objects;
drop policy if exists "fotos leader delete" on storage.objects;
create policy "fotos public read" on storage.objects for select to anon, authenticated using (bucket_id = 'fotos');
create policy "fotos leader insert" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and public.has_role(auth.uid(),'leader'));
create policy "fotos leader update" on storage.objects for update to authenticated using (bucket_id = 'fotos' and public.has_role(auth.uid(),'leader'));
create policy "fotos leader delete" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and public.has_role(auth.uid(),'leader'));

insert into public.locations (name, kind, address, latitude, longitude)
select * from (values
 ('Igreja Videira', 'church', 'Goiânia - GO', -16.6869::float8, -49.2648::float8),
 ('Local da célula', 'cell', 'Goiânia - GO', -16.6950, -49.2550)) v
where not exists (select 1 from public.locations);

insert into public.members (full_name, role_title, birth_date, bio, latitude, longitude)
select a, b, c::date, d, e::float8, f::float8 from (values
 ('Reinaldo Souza', 'Líder', '1985-09-14', 'Servindo a célula com alegria.', -16.69, -49.26),
 ('Juliana Alves', 'Auxiliar', '1990-09-03', 'Ama louvor e intercessão.', -16.70, -49.25),
 ('Marcos Lima', 'Anfitrião', '1982-03-21', 'Abre sua casa para os encontros.', -16.68, -49.27),
 ('Ana Paula Rocha', 'Membro', '1995-06-10', 'Cuida das crianças.', -16.71, -49.26),
 ('Pedro Henrique', 'Membro', '2000-12-02', 'Toca violão nas reuniões.', -16.69, -49.24),
 ('Camila Ferreira', 'Membro', '1998-01-28', 'Recepção e boas-vindas.', -16.70, -49.27)) v(a,b,c,d,e,f)
where not exists (select 1 from public.members);

insert into public.events (title, topic, category, address, starts_at)
select a, b, c, d, e::timestamptz from (values
 ('Reunião de célula', 'Frutos do Espírito', 'Reunião de célula', 'Local da célula', '2026-10-07 22:30:00+00'),
 ('Culto de celebração', 'Celebração', 'Culto', 'Igreja Videira', '2026-10-11 21:00:00+00'),
 ('Reunião de célula', 'Perdão', 'Reunião de célula', 'Local da célula', '2026-10-14 22:30:00+00'),
 ('Confraternização', 'Comunhão', 'Evento', 'Casa do Marcos', '2026-10-24 22:00:00+00')) v(a,b,c,d,e)
where not exists (select 1 from public.events);

insert into public.gallery_photos (image_url, title, category, taken_on)
select a, b, c, d::date from (values
 ('/galeria/celula-1.jpg', 'Reunião em casa', 'Célula', '2026-08-12'),
 ('/galeria/celula-2.jpg', 'Louvor', 'Louvor', '2026-08-26'),
 ('/galeria/celula-3.jpg', 'Comunhão', 'Eventos', '2026-09-09')) v(a,b,c,d)
where not exists (select 1 from public.gallery_photos);