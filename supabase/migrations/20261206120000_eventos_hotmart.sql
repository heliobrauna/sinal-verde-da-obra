-- Histórico dos avisos da Hotmart (compra, reembolso, chargeback...) com o nome e o telefone do comprador,
-- para o painel do administrador. Só o servidor (service role) lê e grava: sem políticas de RLS.
CREATE TABLE IF NOT EXISTS public.eventos_hotmart (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  evento text NOT NULL,
  transacao text,
  nome text,
  telefone text,
  criado_em timestamptz NOT NULL DEFAULT now()
);

-- A Hotmart repete o mesmo aviso até receber "ok": um registro por e-mail, evento e transação.
CREATE UNIQUE INDEX IF NOT EXISTS eventos_hotmart_unico ON public.eventos_hotmart (email, evento, transacao) NULLS NOT DISTINCT;
CREATE INDEX IF NOT EXISTS eventos_hotmart_email ON public.eventos_hotmart (email, criado_em DESC);

ALTER TABLE public.eventos_hotmart ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.eventos_hotmart FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.eventos_hotmart TO service_role;
