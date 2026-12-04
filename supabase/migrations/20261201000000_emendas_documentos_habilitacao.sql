-- Documentos de habilitação (checklist da OSC e do ente): cada arquivo guarda de qual item do checklist é.
alter table emendas.documentos_enviados add column if not exists item_chave text;
alter table emendas.documentos_drive add column if not exists item_chave text;
alter table emendas.documentos_enviados drop constraint documentos_enviados_tipo_check, add constraint documentos_enviados_tipo_check check (tipo = any (array['termo','plano_trabalho','extrato','anuencia_sus','relatorio_gestao','jornal_edicao','convenio','nota_fiscal','atesto','prestacao_contas','habilitacao']));
alter table emendas.documentos_drive drop constraint documentos_drive_tipo_check, add constraint documentos_drive_tipo_check check (tipo = any (array['termo','plano_trabalho','extrato','extrato_saneador','anuencia_sus','relatorio_gestao','jornal_edicao','convenio','nota_fiscal','atesto','prestacao_contas','habilitacao']));
-- Pasta própria do Drive para os documentos de habilitação (internos, sem tarja).
alter table emendas.documentos_enviados drop constraint documentos_enviados_pasta_check, add constraint documentos_enviados_pasta_check check (pasta = any (array['originais','internos','habilitacao']));
