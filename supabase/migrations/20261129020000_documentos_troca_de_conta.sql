-- Troca de conta do Drive: cada envio guarda de qual conta veio, e a troca exige escolher "manter dados" (com backup) ou "conta nova".
alter table emendas.documentos_enviados add column if not exists conta_email text;

-- Os envios que já existem vieram da conta conectada agora.
update emendas.documentos_enviados
   set conta_email = (select conta_email from hub.armazenamento_config where id = 'principal')
 where conta_email is null;

alter table hub.armazenamento_config add column if not exists troca_modo text check (troca_modo in ('manter', 'nova'));
alter table hub.armazenamento_config add column if not exists backup_em timestamptz;
