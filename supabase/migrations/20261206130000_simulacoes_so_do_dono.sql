-- Simulações são só do dono: nem o administrador lê, altera ou apaga as dos outros (trazem dados de clientes).
-- O painel do admin conta simulações pelo servidor (service role), sem ler o conteúdo; o link público da
-- proposta também é montado pelo servidor.
DROP POLICY IF EXISTS "simulacoes_select_own_or_admin" ON public.simulacoes;
DROP POLICY IF EXISTS "simulacoes_update_own_or_admin" ON public.simulacoes;
DROP POLICY IF EXISTS "simulacoes_delete_own_or_admin" ON public.simulacoes;

CREATE POLICY "simulacoes_select_own" ON public.simulacoes FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "simulacoes_update_own" ON public.simulacoes FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "simulacoes_delete_own" ON public.simulacoes FOR DELETE TO authenticated USING (user_id = auth.uid());
