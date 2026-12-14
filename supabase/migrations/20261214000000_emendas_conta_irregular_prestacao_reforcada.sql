-- Conta em banco não oficial com repasse JÁ PAGO por inteiro: não há saldo a depositar, então não faz sentido novo termo nem nova conta.
-- Orientação do Controle Interno: prestação de contas reforçada (extratos integrais; glosa do que não tiver nexo comprovado).
-- Só acrescenta colunas em emendas.acompanhamentos (RLS e auditoria já existem: lê quem vê a emenda, escreve só gestor) e um tipo de documento.
alter table emendas.acompanhamentos
  add column if not exists conta_irregular_em date,
  add column if not exists conta_irregular_por uuid,
  add column if not exists conta_irregular_motivo text,
  add column if not exists conta_irregular_conta text,
  add column if not exists conta_irregular_valor numeric(14,2),
  add column if not exists conta_irregular_referencia text,
  add column if not exists valor_glosado numeric(14,2),
  add column if not exists glosa_observacao text,
  add column if not exists glosa_devolvida_em date;

alter table emendas.acompanhamentos
  add constraint acomp_conta_irregular_motivo check (conta_irregular_em is null or length(btrim(coalesce(conta_irregular_motivo, ''))) >= 10),
  add constraint acomp_conta_irregular_tamanho check (
    length(coalesce(conta_irregular_motivo, '')) <= 2000 and length(coalesce(conta_irregular_conta, '')) <= 300
    and length(coalesce(conta_irregular_referencia, '')) <= 500 and length(coalesce(glosa_observacao, '')) <= 2000),
  add constraint acomp_glosa_valor check (valor_glosado is null or valor_glosado >= 0),
  add constraint acomp_glosa_devolvida_exige_valor check (glosa_devolvida_em is null or coalesce(valor_glosado, 0) > 0);

-- Novo tipo de documento (interno, nunca vai ao portal): extratos bancários integrais da conta, do primeiro crédito até zerar.
alter table emendas.documentos_drive drop constraint documentos_drive_tipo_check, add constraint documentos_drive_tipo_check check (tipo = any (array['termo','plano_trabalho','extrato','extrato_saneador','anuencia_sus','relatorio_gestao','jornal_edicao','convenio','nota_fiscal','atesto','prestacao_contas','habilitacao','impedimento','termo_aditivo','outro_publico','outro_interno','extratos_integrais']));
alter table emendas.documentos_enviados drop constraint documentos_enviados_tipo_check, add constraint documentos_enviados_tipo_check check (tipo = any (array['termo','plano_trabalho','extrato','extrato_saneador','anuencia_sus','relatorio_gestao','jornal_edicao','convenio','nota_fiscal','atesto','prestacao_contas','habilitacao','impedimento','termo_aditivo','outro_publico','outro_interno','extratos_integrais']));
