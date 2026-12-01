-- Auditoria de 29/11/2026 (advisor auth_rls_initplan): auth.uid() e funções de permissão chamados sem (select ...)
-- eram reavaliados linha a linha. Mesma semântica, avaliados uma vez por consulta.
alter policy le_propostas on emendas.propostas using ((select emendas.eh_gestor()) or autor = (select auth.uid()));
alter policy pref_exp_ler on frotas.preferencias_exportacao using (usuario_id = (select auth.uid()) and (select frotas.pode_ver()));
alter policy pref_exp_inserir on frotas.preferencias_exportacao with check (usuario_id = (select auth.uid()) and (select frotas.pode_ver()));
alter policy pref_exp_atualizar on frotas.preferencias_exportacao using (usuario_id = (select auth.uid()) and (select frotas.pode_ver())) with check (usuario_id = (select auth.uid()) and (select frotas.pode_ver()));
