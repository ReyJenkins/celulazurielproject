DO $$
DECLARE atual uuid; alvo uuid; bloqueado boolean;
BEGIN
 SELECT id INTO atual FROM public.profiles WHERE papel='Master';
 IF atual IS NULL THEN RAISE EXCEPTION 'Teste falhou: nenhum Master'; END IF;
 SELECT id INTO alvo FROM public.profiles WHERE id<>atual AND status_acesso='Aprovado' LIMIT 1;
 IF alvo IS NOT NULL THEN
   bloqueado:=false;
   BEGIN UPDATE public.profiles SET papel='Master' WHERE id=alvo; EXCEPTION WHEN unique_violation THEN bloqueado:=true; END;
   IF NOT bloqueado THEN RAISE EXCEPTION 'Teste falhou: segundo Master permitido'; END IF;
 END IF;
 bloqueado:=false;
 BEGIN
   UPDATE public.profiles SET papel='Admin' WHERE id=atual;
   SET CONSTRAINTS trg_exatamente_um_master IMMEDIATE;
 EXCEPTION WHEN raise_exception THEN bloqueado:=true;
 END;
 IF NOT bloqueado THEN RAISE EXCEPTION 'Teste falhou: zero Masters permitido'; END IF;
 bloqueado:=false;
 BEGIN
   PERFORM set_config('request.jwt.claim.sub','',true);
   PERFORM public.transferir_titularidade_master(atual);
 EXCEPTION WHEN insufficient_privilege THEN bloqueado:=true;
 END;
 IF NOT bloqueado THEN RAISE EXCEPTION 'Teste falhou: chamada sem autenticação permitida'; END IF;
 IF alvo IS NOT NULL THEN
   BEGIN
     PERFORM set_config('request.jwt.claim.sub',atual::text,true);
     PERFORM public.transferir_titularidade_master(alvo);
     IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=atual AND papel='Admin') OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=alvo AND papel='Master') THEN RAISE EXCEPTION 'Transferência não aplicada corretamente'; END IF;
     PERFORM set_config('request.jwt.claim.sub',alvo::text,true);
     PERFORM public.transferir_titularidade_master(atual);
     IF (SELECT count(*) FROM public.profiles WHERE papel='Master')<>1 THEN RAISE EXCEPTION 'Quantidade incorreta de Masters'; END IF;
     RAISE EXCEPTION SQLSTATE 'ZX001' USING MESSAGE='Rollback de teste';
   EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
   END;
 END IF;
END $$;