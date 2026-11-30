-- O banco de produção tinha a lista de tipos sem 'atesto' (a de 20261127 foi sobrescrita por outra que acrescentou 'extrato_saneador').
-- União das duas: nada é removido.
alter table emendas.documentos_drive drop constraint documentos_drive_tipo_check,
  add constraint documentos_drive_tipo_check check (tipo = any (array['termo','plano_trabalho','extrato','extrato_saneador','anuencia_sus','relatorio_gestao','jornal_edicao','convenio','nota_fiscal','atesto','prestacao_contas']));
