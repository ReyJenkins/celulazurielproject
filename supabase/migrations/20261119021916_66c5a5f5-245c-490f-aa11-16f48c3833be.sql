CREATE UNIQUE INDEX IF NOT EXISTS uq_apenas_um_master ON public.profiles (papel) WHERE papel = 'Master';
CREATE OR REPLACE FUNCTION public.proteger_profile() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.papel IS DISTINCT FROM OLD.papel THEN
   IF (NEW.papel='Master' OR OLD.papel='Master') AND current_user NOT IN ('postgres','supabase_admin') THEN RAISE EXCEPTION 'Use a transferência de titularidade Master' USING ERRCODE='42501'; END IF;
 END IF;
 IF auth.uid() IS NOT NULL AND current_user NOT IN ('postgres','supabase_admin') AND (NEW.papel IS DISTINCT FROM OLD.papel OR NEW.status_acesso IS DISTINCT FROM OLD.status_acesso) THEN
   IF NEW.id=auth.uid() THEN RAISE EXCEPTION 'Você não pode alterar o próprio papel ou acesso' USING ERRCODE='42501'; END IF;
   IF NOT public.is_master() THEN RAISE EXCEPTION 'Apenas o Master altera papéis e acessos' USING ERRCODE='42501'; END IF;
 END IF;
 IF NEW.papel='Master' AND NEW.status_acesso<>'Aprovado' THEN RAISE EXCEPTION 'O Master deve permanecer aprovado'; END IF;
 NEW.updated_at:=now(); RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.garantir_master_unico() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF (SELECT count(*) FROM public.profiles WHERE papel='Master') <> 1 THEN RAISE EXCEPTION 'O sistema deve possuir exatamente um Master'; END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.garantir_master_unico() FROM PUBLIC,anon,authenticated;
CREATE CONSTRAINT TRIGGER trg_exatamente_um_master AFTER INSERT OR UPDATE OR DELETE ON public.profiles DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.garantir_master_unico();
CREATE OR REPLACE FUNCTION public.transferir_titularidade_master(novo_master_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE atual uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(619482710);
 SELECT id INTO atual FROM public.profiles WHERE papel='Master' AND status_acesso='Aprovado' FOR UPDATE;
 IF auth.uid() IS NULL OR atual IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Apenas o Master atual pode transferir titularidade' USING ERRCODE='42501'; END IF;
 IF novo_master_id IS NULL OR novo_master_id=atual THEN RAISE EXCEPTION 'Escolha outro usuário'; END IF;
 PERFORM 1 FROM public.profiles WHERE id=novo_master_id AND status_acesso='Aprovado' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'O novo Master deve ter uma conta aprovada'; END IF;
 UPDATE public.profiles SET papel='Admin' WHERE id=atual;
 UPDATE public.profiles SET papel='Master' WHERE id=novo_master_id;
END $$;
REVOKE ALL ON FUNCTION public.transferir_titularidade_master(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.transferir_titularidade_master(uuid) TO authenticated;
DROP POLICY IF EXISTS "master update" ON public.events;
CREATE POLICY "editors update events" ON public.events FOR UPDATE TO authenticated USING (public.is_editor()) WITH CHECK (public.is_editor());
DROP POLICY IF EXISTS "master update" ON public.gallery_photos;
CREATE POLICY "editors update photo metadata" ON public.gallery_photos FOR UPDATE TO authenticated USING (public.is_editor()) WITH CHECK (public.is_editor());
CREATE OR REPLACE FUNCTION public.proteger_foto_edicao() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NOT public.is_master() AND current_user NOT IN ('postgres','supabase_admin') AND (NEW.image_url IS DISTINCT FROM OLD.image_url OR NEW.description IS DISTINCT FROM OLD.description OR NEW.taken_on IS DISTINCT FROM OLD.taken_on OR NEW.id IS DISTINCT FROM OLD.id) THEN RAISE EXCEPTION 'Admin pode editar apenas título e categoria da foto' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER trg_proteger_foto_edicao BEFORE UPDATE ON public.gallery_photos FOR EACH ROW EXECUTE FUNCTION public.proteger_foto_edicao();