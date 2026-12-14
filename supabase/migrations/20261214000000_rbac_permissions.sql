-- RBAC permissions for Master, Admin, and Comum

-- 1. Allow Admin (via is_editor()) to update and delete records in Leader Area tables
do $$ declare t text; begin
  foreach t in array array['events','gallery_photos','locations'] loop
    execute format('drop policy if exists "master update" on public.%I', t);
    execute format('drop policy if exists "master delete" on public.%I', t);
    execute format('create policy "editors update" on public.%I for update to authenticated using (public.is_editor()) with check (public.is_editor())', t);
    execute format('create policy "editors delete" on public.%I for delete to authenticated using (public.is_editor())', t);
  end loop;
end $$;

drop policy if exists "master delete" on public.members;
create policy "editors delete members" on public.members for delete to authenticated using (public.is_editor());

-- Comum (approved) can view members in Leader Area (read-only)
drop policy if exists "own member read" on public.members;
create policy "comum read members" on public.members for select to authenticated
  using (public.meu_papel() = 'Comum');

-- 2. Storage bucket 'fotos': allow Admin (is_editor) to update/delete
drop policy if exists "fotos leader update" on storage.objects;
drop policy if exists "fotos leader delete" on storage.objects;
create policy "fotos leader update" on storage.objects for update to authenticated using (bucket_id = 'fotos' and public.is_editor());
create policy "fotos leader delete" on storage.objects for delete to authenticated using (bucket_id = 'fotos' and public.is_editor());

-- 3. Profiles: Admin (is_editor) can read profiles for request attribution; only Master updates roles/access
drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_editor());

drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_master())
  with check (id = auth.uid() or public.is_master());

create or replace function public.proteger_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if new.papel is distinct from old.papel or new.status_acesso is distinct from old.status_acesso then
    if new.id = auth.uid() then
      raise exception 'Você não pode alterar o próprio papel ou acesso' using errcode = '42501';
    end if;
    if not public.is_master() then
      raise exception 'Apenas o Master altera papéis e acessos' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

-- 4. Solicitacoes de alteracao: Admin and Master can read, edit, delete, and decide requests; Comum can request member edit/delete
grant select, insert, update, delete on public.solicitacoes_alteracao to authenticated;

drop policy if exists "sol read" on public.solicitacoes_alteracao;
create policy "sol read" on public.solicitacoes_alteracao for select to authenticated
  using (solicitante_id = auth.uid() or public.is_editor());

drop policy if exists "sol update" on public.solicitacoes_alteracao;
create policy "sol update" on public.solicitacoes_alteracao for update to authenticated
  using (public.is_editor())
  with check (public.is_editor());

drop policy if exists "sol delete" on public.solicitacoes_alteracao;
create policy "sol delete" on public.solicitacoes_alteracao for delete to authenticated
  using (public.is_editor());

create or replace function public.validar_solicitacao() returns trigger
language plpgsql set search_path = public as $$
declare k text;
begin
  if new.tabela_alvo not in ('members','events','gallery_photos','locations') then
    raise exception 'Tabela inválida';
  end if;
  if new.tipo_solicitacao not in ('Edição','Exclusão') then
    raise exception 'Tipo inválido';
  end if;

  if tg_op = 'INSERT' then
    new.solicitante_id := auth.uid();
    new.status := 'Pendente';
    new.revisado_por := null;
    new.revisado_em := null;
    if public.meu_papel() is null then
      raise exception 'Acesso não aprovado' using errcode = '42501';
    end if;
    if public.meu_papel() = 'Comum' then
      if new.tabela_alvo <> 'members' or new.tipo_solicitacao <> 'Edição' or not exists (
        select 1 from public.members where id = new.registro_id and user_id = auth.uid()
      ) then
        raise exception 'Solicite alterações apenas nos seus próprios dados' using errcode = '42501';
      end if;
    end if;
  elsif tg_op = 'UPDATE' then
    if not public.is_editor() then
      raise exception 'Sem permissão para editar solicitações' using errcode = '42501';
    end if;
    new.solicitante_id := old.solicitante_id;
    new.created_at := old.created_at;
  end if;

  if new.tipo_solicitacao = 'Edição' then
    if new.dados_novos is null or jsonb_typeof(new.dados_novos) <> 'object' or new.dados_novos = '{}'::jsonb then
      raise exception 'Informe os dados da alteração';
    end if;
    for k in select jsonb_object_keys(new.dados_novos) loop
      if k in ('id','user_id','criado_por','created_at','updated_at') or not exists (
        select 1 from information_schema.columns where table_schema='public' and table_name=new.tabela_alvo and column_name=k
      ) then
        raise exception 'Campo não permitido: %', k;
      end if;
      if public.meu_papel() = 'Comum' and k not in ('full_name','phone','address','bio','birth_date') then
        raise exception 'Campo não permitido: %', k using errcode = '42501';
      end if;
      if public.meu_papel() = 'Comum' and jsonb_typeof(new.dados_novos->k) not in ('string','null') then
        raise exception 'Valor inválido';
      end if;
    end loop;
  end if;

  if new.status not in ('Pendente','Aprovado','Recusado') then
    raise exception 'Status inválido';
  end if;
  return new;
end $$;

create or replace function public.decidir_solicitacao(_id uuid, _aprovar boolean) returns void
language plpgsql security definer set search_path = public as $$
declare s record; k text;
begin
  if not public.is_editor() then
    raise exception 'Apenas Master ou Admin podem decidir solicitações' using errcode = '42501';
  end if;
  select * into s from public.solicitacoes_alteracao where id = _id and status = 'Pendente' for update;
  if s.id is null then
    raise exception 'Solicitação não encontrada ou já decidida';
  end if;
  if s.tabela_alvo not in ('members','events','gallery_photos','locations') then
    raise exception 'Tabela inválida';
  end if;
  if _aprovar then
    if s.tipo_solicitacao = 'Exclusão' then
      execute format('delete from public.%I where id = $1', s.tabela_alvo) using s.registro_id;
    else
      for k in select jsonb_object_keys(coalesce(s.dados_novos, '{}'::jsonb)) loop
        if k in ('id','user_id','criado_por','created_at','updated_at') or not exists (
          select 1 from information_schema.columns where table_schema='public' and table_name=s.tabela_alvo and column_name=k
        ) then
          raise exception 'Campo não permitido: %', k;
        end if;
        execute format('update public.%I t set %I = (jsonb_populate_record(t, $1)).%I where id = $2', s.tabela_alvo, k, k)
          using s.dados_novos, s.registro_id;
      end loop;
    end if;
  end if;
  update public.solicitacoes_alteracao
    set status = case when _aprovar then 'Aprovado' else 'Recusado' end, revisado_por = auth.uid(), revisado_em = now()
    where id = _id;
end $$;
