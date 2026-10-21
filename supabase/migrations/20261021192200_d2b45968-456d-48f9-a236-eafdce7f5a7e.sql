create extension if not exists pgcrypto with schema extensions;

do $$ begin
  create type public.papel_usuario as enum ('Master','Admin','Comum');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.status_acesso as enum ('Pendente','Aprovado','Bloqueado');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  nome text,
  papel public.papel_usuario not null default 'Comum',
  status_acesso public.status_acesso not null default 'Pendente',
  pin_hash text,
  pin_tentativas int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
-- pin_hash nunca sai para o navegador
revoke select (pin_hash, pin_tentativas) on public.profiles from authenticated;
revoke update on public.profiles from authenticated;
grant update (nome, papel, status_acesso) on public.profiles to authenticated;

create or replace function public.meu_papel() returns public.papel_usuario
language sql stable security definer set search_path = public as $$
  select papel from public.profiles where id = auth.uid() and status_acesso = 'Aprovado'
$$;
create or replace function public.is_master() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() = 'Master', false)
$$;
create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() in ('Master','Admin'), false)
$$;

drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_master());
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_master()) with check (id = auth.uid() or public.is_master());

create or replace function public.proteger_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if; -- service_role / sistema
  if new.papel is distinct from old.papel or new.status_acesso is distinct from old.status_acesso then
    if new.id = auth.uid() then raise exception 'Você não pode alterar o próprio papel ou acesso' using errcode = '42501'; end if;
    if not public.is_master() then raise exception 'Apenas o Master altera papéis e acessos' using errcode = '42501'; end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists trg_proteger_profile on public.profiles;
create trigger trg_proteger_profile before update on public.profiles
  for each row execute function public.proteger_profile();

create or replace function public.handle_new_profile() returns trigger
language plpgsql security definer set search_path = public as $$
declare primeiro boolean;
begin
  select not exists (select 1 from public.profiles) into primeiro;
  insert into public.profiles (id, email, nome, papel, status_acesso)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'nome', split_part(new.email,'@',1)),
          case when primeiro then 'Master'::public.papel_usuario else 'Comum' end,
          case when primeiro then 'Aprovado'::public.status_acesso else 'Pendente' end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
  for each row execute function public.handle_new_profile();

-- backfill contas existentes
insert into public.profiles (id, email, nome, papel, status_acesso)
select u.id, u.email, split_part(u.email,'@',1),
  case when row_number() over (order by u.created_at) = 1 then 'Master'::public.papel_usuario else 'Comum' end,
  case when row_number() over (order by u.created_at) = 1 then 'Aprovado'::public.status_acesso else 'Pendente' end
from auth.users u
where not exists (select 1 from public.profiles)
on conflict (id) do nothing;

-- PIN
create or replace function public.definir_pin(_pin text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then raise exception 'Não autenticado'; end if;
  if _pin !~ '^[0-9]{6}$' then raise exception 'O PIN deve ter 6 dígitos'; end if;
  update public.profiles set pin_hash = extensions.crypt(_pin, extensions.gen_salt('bf')), pin_tentativas = 0
  where id = auth.uid();
end $$;
create or replace function public.tem_pin() returns boolean
language sql stable security definer set search_path = public as $$
  select pin_hash is not null from public.profiles where id = auth.uid()
$$;
create or replace function public.verificar_pin(_email text, _pin text) returns uuid
language plpgsql security definer set search_path = public, extensions as $$
declare p record;
begin
  select id, pin_hash, pin_tentativas into p from public.profiles where lower(email) = lower(_email);
  if p.id is null or p.pin_hash is null then return null; end if;
  if p.pin_tentativas >= 5 then raise exception 'PIN bloqueado por excesso de tentativas. Fale com o Master.'; end if;
  if extensions.crypt(_pin, p.pin_hash) = p.pin_hash then
    update public.profiles set pin_tentativas = 0 where id = p.id;
    return p.id;
  end if;
  update public.profiles set pin_tentativas = pin_tentativas + 1 where id = p.id;
  return null;
end $$;
revoke execute on function public.verificar_pin(text, text) from public, anon, authenticated;
grant execute on function public.verificar_pin(text, text) to service_role;

-- Histórico de acessos
create table if not exists public.historico_acessos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  data_acesso timestamptz not null default now()
);
grant select on public.historico_acessos to authenticated;
grant all on public.historico_acessos to service_role;
alter table public.historico_acessos enable row level security;
drop policy if exists "historico read" on public.historico_acessos;
create policy "historico read" on public.historico_acessos for select to authenticated
  using (user_id = auth.uid() or public.is_master());
create or replace function public.registrar_acesso() returns void
language sql security definer set search_path = public as $$
  insert into public.historico_acessos (user_id) select auth.uid() where auth.uid() is not null
$$;

-- criado_por + políticas de escrita
create or replace function public.set_criado_por() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.criado_por := auth.uid();
  else new.criado_por := old.criado_por; end if;
  return new;
end $$;

do $$ declare t text; begin
  foreach t in array array['members','events','gallery_photos','locations'] loop
    execute format('alter table public.%I add column if not exists criado_por uuid references public.profiles(id) on delete set null default auth.uid()', t);
    execute format('drop trigger if exists trg_criado_por on public.%I', t);
    execute format('create trigger trg_criado_por before insert or update on public.%I for each row execute function public.set_criado_por()', t);
    execute format('drop policy if exists "editors insert" on public.%I', t);
    execute format('drop policy if exists "master update" on public.%I', t);
    execute format('drop policy if exists "master delete" on public.%I', t);
    execute format('create policy "editors insert" on public.%I for insert to authenticated with check (public.is_editor())', t);
    execute format('create policy "master update" on public.%I for update to authenticated using (public.is_master()) with check (public.is_master())', t);
    execute format('create policy "master delete" on public.%I for delete to authenticated using (public.is_master())', t);
  end loop;
end $$;
drop policy if exists "leaders write events" on public.events;
drop policy if exists "leaders write gallery" on public.gallery_photos;
drop policy if exists "leaders write locations" on public.locations;
drop policy if exists "leaders manage members" on public.members;
drop policy if exists "editors read members" on public.members;
create policy "editors read members" on public.members for select to authenticated using (public.is_editor());

-- storage
drop policy if exists "fotos leader insert" on storage.objects;
drop policy if exists "fotos leader update" on storage.objects;
drop policy if exists "fotos leader delete" on storage.objects;
create policy "fotos leader insert" on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and public.is_editor());
create policy "fotos leader update" on storage.objects for update to authenticated using (bucket_id = 'fotos' and public.is_master());
create policy "fotos leader delete" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and public.is_master());

-- Solicitações
create table if not exists public.solicitacoes_alteracao (
  id uuid primary key default gen_random_uuid(),
  tabela_alvo text not null,
  registro_id uuid not null,
  tipo_solicitacao text not null,
  dados_novos jsonb,
  status text not null default 'Pendente',
  solicitante_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  revisado_por uuid references public.profiles(id) on delete set null,
  revisado_em timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists idx_unica_solicitacao_pendente
  on public.solicitacoes_alteracao (tabela_alvo, registro_id) where status = 'Pendente';
grant select, insert on public.solicitacoes_alteracao to authenticated;
grant all on public.solicitacoes_alteracao to service_role;
alter table public.solicitacoes_alteracao enable row level security;

create or replace function public.validar_solicitacao() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.tabela_alvo not in ('members','events','gallery_photos','locations') then raise exception 'Tabela inválida'; end if;
  if new.tipo_solicitacao not in ('Edição','Exclusão') then raise exception 'Tipo inválido'; end if;
  if tg_op = 'INSERT' then
    new.solicitante_id := auth.uid(); new.status := 'Pendente'; new.revisado_por := null; new.revisado_em := null;
  end if;
  if new.status not in ('Pendente','Aprovado','Recusado') then raise exception 'Status inválido'; end if;
  return new;
end $$;
drop trigger if exists trg_validar_solicitacao on public.solicitacoes_alteracao;
create trigger trg_validar_solicitacao before insert or update on public.solicitacoes_alteracao
  for each row execute function public.validar_solicitacao();

drop policy if exists "sol read" on public.solicitacoes_alteracao;
create policy "sol read" on public.solicitacoes_alteracao for select to authenticated
  using (solicitante_id = auth.uid() or public.is_master());
drop policy if exists "sol insert" on public.solicitacoes_alteracao;
create policy "sol insert" on public.solicitacoes_alteracao for insert to authenticated
  with check (public.meu_papel() is not null);

create or replace function public.decidir_solicitacao(_id uuid, _aprovar boolean) returns void
language plpgsql security definer set search_path = public as $$
declare s record; k text;
begin
  if not public.is_master() then raise exception 'Apenas o Master decide solicitações' using errcode = '42501'; end if;
  select * into s from public.solicitacoes_alteracao where id = _id and status = 'Pendente' for update;
  if s.id is null then raise exception 'Solicitação não encontrada ou já decidida'; end if;
  if _aprovar then
    if s.tipo_solicitacao = 'Exclusão' then
      execute format('delete from public.%I where id = $1', s.tabela_alvo) using s.registro_id;
    else
      for k in select jsonb_object_keys(coalesce(s.dados_novos, '{}'::jsonb)) loop
        if k in ('id','criado_por','created_at','updated_at') or not exists (
          select 1 from information_schema.columns where table_schema='public' and table_name=s.tabela_alvo and column_name=k
        ) then continue; end if;
        execute format('update public.%I t set %I = (jsonb_populate_record(t, $1)).%I where id = $2', s.tabela_alvo, k, k)
          using s.dados_novos, s.registro_id;
      end loop;
    end if;
  end if;
  update public.solicitacoes_alteracao
    set status = case when _aprovar then 'Aprovado' else 'Recusado' end, revisado_por = auth.uid(), revisado_em = now()
    where id = _id;
end $$;
revoke execute on function public.decidir_solicitacao(uuid, boolean) from public, anon;
grant execute on function public.decidir_solicitacao(uuid, boolean) to authenticated;