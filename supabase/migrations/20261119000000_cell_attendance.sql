-- Migration: cell_meetings and cell_attendance tables with RLS + Cadastro request support
-- Para aplicar: Execute este script no SQL Editor do painel Supabase.

create table if not exists public.cell_meetings (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  topic text,
  location text,
  leader_id uuid references public.profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.cell_attendance (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.cell_meetings(id) on delete cascade,
  member_id uuid references public.members(id) on delete cascade,
  present boolean not null default false,
  is_visitor boolean not null default false,
  visitor_name text,
  created_at timestamptz not null default now()
);

-- Indexes for performance
create index if not exists idx_cell_meetings_date on public.cell_meetings(date desc);
create index if not exists idx_cell_attendance_meeting on public.cell_attendance(meeting_id);
create index if not exists idx_cell_attendance_member on public.cell_attendance(member_id);

-- RLS
alter table public.cell_meetings enable row level security;
alter table public.cell_attendance enable row level security;

-- Grants
grant select on public.cell_meetings to authenticated;
grant insert, update, delete on public.cell_meetings to authenticated;
grant select on public.cell_attendance to authenticated;
grant insert, update, delete on public.cell_attendance to authenticated;

-- Policies for cell_meetings
drop policy if exists "authenticated can view cell_meetings" on public.cell_meetings;
create policy "authenticated can view cell_meetings" on public.cell_meetings
  for select to authenticated
  using (true);

drop policy if exists "leaders can insert cell_meetings" on public.cell_meetings;
create policy "leaders can insert cell_meetings" on public.cell_meetings
  for insert to authenticated
  with check (public.is_editor());

drop policy if exists "leaders can update cell_meetings" on public.cell_meetings;
create policy "leaders can update cell_meetings" on public.cell_meetings
  for update to authenticated
  using (public.is_editor())
  with check (public.is_editor());

drop policy if exists "leaders can delete cell_meetings" on public.cell_meetings;
create policy "leaders can delete cell_meetings" on public.cell_meetings
  for delete to authenticated
  using (public.is_editor());

-- Policies for cell_attendance
drop policy if exists "authenticated can view cell_attendance" on public.cell_attendance;
create policy "authenticated can view cell_attendance" on public.cell_attendance
  for select to authenticated
  using (true);

drop policy if exists "leaders can insert cell_attendance" on public.cell_attendance;
create policy "leaders can insert cell_attendance" on public.cell_attendance
  for insert to authenticated
  with check (public.is_editor());

drop policy if exists "leaders can update cell_attendance" on public.cell_attendance;
create policy "leaders can update cell_attendance" on public.cell_attendance
  for update to authenticated
  using (public.is_editor())
  with check (public.is_editor());

drop policy if exists "leaders can delete cell_attendance" on public.cell_attendance;
create policy "leaders can delete cell_attendance" on public.cell_attendance
  for delete to authenticated
  using (public.is_editor());

-- Expand validar_solicitacao and decidir_solicitacao to allow initial registration for Comum users
create or replace function public.validar_solicitacao() returns trigger language plpgsql set search_path = public as $$
declare k text;
begin
 if new.tabela_alvo not in ('members','events','gallery_photos','locations') then raise exception 'Tabela inválida'; end if;
 if new.tipo_solicitacao not in ('Edição','Exclusão','Cadastro') then raise exception 'Tipo inválido'; end if;
 if tg_op = 'INSERT' then
   new.solicitante_id := auth.uid(); new.status := 'Pendente'; new.revisado_por := null; new.revisado_em := null;
   if public.meu_papel() is null then raise exception 'Acesso não aprovado' using errcode='42501'; end if;
   if public.meu_papel() = 'Comum' then
     if new.tipo_solicitacao = 'Cadastro' then
       if new.tabela_alvo <> 'members' then raise exception 'Cadastro permitido apenas para membros' using errcode='42501'; end if;
       if exists (select 1 from public.members where user_id = auth.uid()) then
         raise exception 'Sua conta já possui um cadastro de membro vinculado' using errcode='42501';
       end if;
     elsif new.tipo_solicitacao = 'Edição' then
       if new.tabela_alvo <> 'members' or not exists (select 1 from public.members where id=new.registro_id and user_id=auth.uid()) then
         raise exception 'Solicite alterações apenas nos seus próprios dados' using errcode='42501';
       end if;
     else
       raise exception 'Ação não permitida para usuário comum' using errcode='42501';
     end if;
   end if;
   if new.tipo_solicitacao in ('Edição','Cadastro') then
     if new.dados_novos is null or jsonb_typeof(new.dados_novos) <> 'object' or new.dados_novos = '{}'::jsonb then raise exception 'Informe os dados da alteração'; end if;
     for k in select jsonb_object_keys(new.dados_novos) loop
       if k in ('id','user_id','criado_por','created_at','updated_at') or not exists (select 1 from information_schema.columns where table_schema='public' and table_name=new.tabela_alvo and column_name=k) then raise exception 'Campo não permitido: %', k; end if;
       if public.meu_papel() = 'Comum' and k not in ('full_name','phone','address','bio','birth_date','latitude','longitude') then raise exception 'Campo não permitido: %', k using errcode='42501'; end if;
     end loop;
   end if;
 end if;
 if new.status not in ('Pendente','Aprovado','Recusado') then raise exception 'Status inválido'; end if;
 return new;
end $$;

create or replace function public.decidir_solicitacao(_id uuid, _aprovar boolean) returns void language plpgsql security definer set search_path = public as $$
declare s record; k text;
begin
 if not public.is_master() then raise exception 'Apenas o Master decide solicitações' using errcode='42501'; end if;
 select * into s from public.solicitacoes_alteracao where id=_id and status='Pendente' for update;
 if s.id is null then raise exception 'Solicitação não encontrada ou já decidida'; end if;
 if s.tabela_alvo not in ('members','events','gallery_photos','locations') then raise exception 'Tabela inválida'; end if;
 if _aprovar then
   if s.tipo_solicitacao = 'Exclusão' then
     execute format('delete from public.%I where id = $1', s.tabela_alvo) using s.registro_id;
   elsif s.tipo_solicitacao = 'Cadastro' then
     insert into public.members (full_name, role_title, birth_date, phone, address, bio, latitude, longitude, show_on_map, user_id)
     values (
       coalesce(s.dados_novos->>'full_name', 'Membro'),
       'Membro',
       case when s.dados_novos->>'birth_date' is not null and s.dados_novos->>'birth_date' <> '' then (s.dados_novos->>'birth_date')::date else null end,
       s.dados_novos->>'phone',
       s.dados_novos->>'address',
       s.dados_novos->>'bio',
       coalesce((s.dados_novos->>'latitude')::numeric, -23.67),
       coalesce((s.dados_novos->>'longitude')::numeric, -46.69),
       true,
       s.solicitante_id
     );
   else
     for k in select jsonb_object_keys(coalesce(s.dados_novos,'{}'::jsonb)) loop
       if k in ('id','user_id','criado_por','created_at','updated_at') or not exists (select 1 from information_schema.columns where table_schema='public' and table_name=s.tabela_alvo and column_name=k) then raise exception 'Campo não permitido: %', k; end if;
       execute format('update public.%I t set %I = (jsonb_populate_record(t, $1)).%I where id = $2', s.tabela_alvo,k,k) using s.dados_novos,s.registro_id;
     end loop;
   end if;
 end if;
 update public.solicitacoes_alteracao set status=case when _aprovar then 'Aprovado' else 'Recusado' end, revisado_por=auth.uid(), revisado_em=now() where id=_id;
end $$;
