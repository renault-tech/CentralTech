-- Parecer jurídico ÚNICO por exercício (data + documento) e permissão "pode excluir documento".
alter table emendas.exercicios
  add column if not exists parecer_juridico_data date,
  add column if not exists parecer_juridico_protocolo text,
  add column if not exists parecer_juridico_drive_id text,
  add column if not exists parecer_juridico_nome text,
  add column if not exists parecer_juridico_conta_email text,
  add column if not exists parecer_juridico_em timestamptz,
  add column if not exists parecer_juridico_por uuid;
alter table hub.permissoes_documentos add column if not exists pode_excluir boolean;
