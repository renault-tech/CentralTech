-- Fase "Relatório de gestão" entre Execução e monitoramento (110) e Prestação de contas (120) nos fluxos de repasse (osc e ente).
-- Fase manual (sem derivação): o documento do relatório de gestão continua sendo anexado em Documentos.
insert into emendas.fluxo_fases (tipo, chave, nome, etapa, referencia, ordem, ativa)
select t.tipo, 'relatorio_gestao', 'Relatório de gestão', 'paga',
  case t.tipo when 'osc' then 'Lei 13.019, art. 59 · IN TCE-MG 05/2025' else 'IN TCE-MG 05/2025' end, 115, true
from (values ('osc'),('ente')) as t(tipo)
where not exists (select 1 from emendas.fluxo_fases f where f.tipo = t.tipo and f.chave = 'relatorio_gestao');
