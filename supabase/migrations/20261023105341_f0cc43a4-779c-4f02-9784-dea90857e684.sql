alter table public.members add column user_id uuid references public.profiles(id) on delete set null;
create unique index members_user_id_unique on public.members(user_id) where user_id is not null;
create policy "own member read" on public.members for select to authenticated using (public.meu_papel() = 'Comum' and user_id = auth.uid());
drop policy "master update" on public.members;
create policy "editors update members" on public.members for update to authenticated using (public.is_editor()) with check (public.is_editor());
create or replace function public.protect_member_account_link() returns trigger language plpgsql set search_path = public as $$
begin
 if (tg_op = 'INSERT' and new.user_id is not null) or (tg_op = 'UPDATE' and new.user_id is distinct from old.user_id) then
   if auth.uid() is not null and not public.is_master() then raise exception 'Apenas o Master pode vincular uma conta ao membro' using errcode='42501'; end if;
 end if;
 return new;
end $$;
create trigger protect_member_account_link before insert or update on public.members for each row execute function public.protect_member_account_link();
create or replace function public.validar_solicitacao() returns trigger language plpgsql set search_path = public as $$
declare k text;
begin
 if new.tabela_alvo not in ('members','events','gallery_photos','locations') then raise exception 'Tabela inválida'; end if;
 if new.tipo_solicitacao not in ('Edição','Exclusão') then raise exception 'Tipo inválido'; end if;
 if tg_op = 'INSERT' then
   new.solicitante_id := auth.uid(); new.status := 'Pendente'; new.revisado_por := null; new.revisado_em := null;
   if public.meu_papel() is null then raise exception 'Acesso não aprovado' using errcode='42501'; end if;
   if public.meu_papel() = 'Comum' then
     if new.tabela_alvo <> 'members' or new.tipo_solicitacao <> 'Edição' or not exists (select 1 from public.members where id=new.registro_id and user_id=auth.uid()) then
       raise exception 'Solicite alterações apenas nos seus próprios dados' using errcode='42501';
     end if;
   end if;
   if new.tipo_solicitacao = 'Edição' then
     if new.dados_novos is null or jsonb_typeof(new.dados_novos) <> 'object' or new.dados_novos = '{}'::jsonb then raise exception 'Informe os dados da alteração'; end if;
     for k in select jsonb_object_keys(new.dados_novos) loop
       if k in ('id','user_id','criado_por','created_at','updated_at') or not exists (select 1 from information_schema.columns where table_schema='public' and table_name=new.tabela_alvo and column_name=k) then raise exception 'Campo não permitido: %', k; end if;
       if public.meu_papel() = 'Comum' and k not in ('full_name','phone','address','bio','birth_date') then raise exception 'Campo não permitido: %', k using errcode='42501'; end if;
       if public.meu_papel() = 'Comum' and jsonb_typeof(new.dados_novos->k) not in ('string','null') then raise exception 'Valor inválido'; end if;
     end loop;
   end if;
 end if;
 if new.status not in ('Pendente','Aprovado','Recusado') then raise exception 'Status inválido'; end if;
 return new;
end $$;
-- Never allow legacy or newly submitted requests to change the trusted account link.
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
   else
     for k in select jsonb_object_keys(coalesce(s.dados_novos,'{}'::jsonb)) loop
       if k in ('id','user_id','criado_por','created_at','updated_at') or not exists (select 1 from information_schema.columns where table_schema='public' and table_name=s.tabela_alvo and column_name=k) then raise exception 'Campo não permitido: %', k; end if;
       execute format('update public.%I t set %I = (jsonb_populate_record(t, $1)).%I where id = $2', s.tabela_alvo,k,k) using s.dados_novos,s.registro_id;
     end loop;
   end if;
 end if;
 update public.solicitacoes_alteracao set status=case when _aprovar then 'Aprovado' else 'Recusado' end, revisado_por=auth.uid(), revisado_em=now() where id=_id;
end $$;