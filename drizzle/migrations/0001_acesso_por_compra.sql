-- Acesso por compra: só quem tem compra liberada na Hotmart (ou o admin) usa o app. Pode ser aplicado mais de uma vez.

-- Uma única vez, antes de a tabela existir: contas que não são do admin perdem o acesso.
DO $$
BEGIN
  IF to_regclass('public.compradores') IS NULL THEN
    UPDATE public.profiles p SET ativo = false WHERE NOT app_private.has_role(p.id, 'admin');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.compradores (
  email text PRIMARY KEY CHECK (email = lower(email)),
  liberado boolean NOT NULL,
  transacao text,
  ultimo_evento text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.compradores ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.compradores FROM anon, authenticated;
GRANT SELECT ON public.compradores TO authenticated;
GRANT ALL ON public.compradores TO service_role;
DROP POLICY IF EXISTS compradores_select_admin ON public.compradores;
CREATE POLICY compradores_select_admin ON public.compradores FOR SELECT TO authenticated
USING (app_private.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION app_private.acesso_ativo(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT app_private.has_role(_user_id, 'admin')
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND ativo);
$$;
REVOKE ALL ON FUNCTION app_private.acesso_ativo(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_private.acesso_ativo(uuid) TO authenticated, service_role;

-- Conta nova só nasce ativa se o e-mail tiver compra liberada (ou se for a primeira conta, a do admin).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE first_role public.app_role;
BEGIN
  PERFORM pg_advisory_xact_lock(70240924);
  first_role := CASE WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN 'user'::public.app_role ELSE 'admin'::public.app_role END;
  INSERT INTO public.profiles (id, email, nome, ativo)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'nome', ''),
    first_role = 'admin' OR EXISTS (SELECT 1 FROM public.compradores c WHERE c.email = lower(NEW.email) AND c.liberado)
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, first_role);
  RETURN NEW;
END;
$$;

-- O usuário pode editar o próprio nome, mas não o próprio acesso.
CREATE OR REPLACE FUNCTION public.proteger_acesso_perfil()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.ativo IS DISTINCT FROM OLD.ativo OR NEW.email IS DISTINCT FROM OLD.email)
     AND auth.uid() IS NOT NULL
     AND NOT app_private.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Sem permissão para alterar o acesso';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.proteger_acesso_perfil() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS profiles_proteger_acesso ON public.profiles;
CREATE TRIGGER profiles_proteger_acesso BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.proteger_acesso_perfil();

-- Sem acesso ativo, o banco não entrega nem grava simulações, mesmo fora das telas do app.
DROP POLICY IF EXISTS simulacoes_exige_acesso ON public.simulacoes;
CREATE POLICY simulacoes_exige_acesso ON public.simulacoes AS RESTRICTIVE FOR ALL TO authenticated
USING (app_private.acesso_ativo(auth.uid()))
WITH CHECK (app_private.acesso_ativo(auth.uid()));
