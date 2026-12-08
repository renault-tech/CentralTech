-- Versões de documento: o novo substitui o anterior na linha principal e o antigo fica guardado (nunca apagado).
alter table emendas.documentos_drive
  add column if not exists substituido_em timestamptz,
  add column if not exists substituido_por uuid references emendas.documentos_drive(id) on delete set null,
  add column if not exists motivo_substituicao text;
create index if not exists documentos_drive_vigentes_idx on emendas.documentos_drive (emenda_id, tipo) where substituido_em is null;

-- Novo tipo: termo aditivo (ex.: troca de conta bancária).
alter table emendas.documentos_drive drop constraint documentos_drive_tipo_check, add constraint documentos_drive_tipo_check check (tipo = any (array['termo','plano_trabalho','extrato','extrato_saneador','anuencia_sus','relatorio_gestao','jornal_edicao','convenio','nota_fiscal','atesto','prestacao_contas','habilitacao','impedimento','termo_aditivo']));
alter table emendas.documentos_enviados drop constraint documentos_enviados_tipo_check, add constraint documentos_enviados_tipo_check check (tipo = any (array['termo','plano_trabalho','extrato','extrato_saneador','anuencia_sus','relatorio_gestao','jornal_edicao','convenio','nota_fiscal','atesto','prestacao_contas','habilitacao','impedimento','termo_aditivo']));
