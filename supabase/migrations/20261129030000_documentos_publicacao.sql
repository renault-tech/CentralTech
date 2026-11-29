-- Publicação de documentos: o gestor trata o original no navegador (tarja e compressão) e publica a cópia na pasta Publicada.
-- O original continua em Originais; a cópia tratada vira o documento público ligado à emenda.
alter table emendas.documentos_enviados
  add column if not exists publicado_drive_file_id text,
  add column if not exists publicado_em timestamptz,
  add column if not exists publicado_por uuid,
  add column if not exists publicado_tamanho bigint,
  add column if not exists tarjas integer;

-- no_app = a cópia fica numa pasta criada pela plataforma e o portal a entrega pelo app (link temporário),
-- sem depender de compartilhamento público no Drive. Os documentos antigos (link externo) seguem false.
alter table emendas.documentos_drive add column if not exists no_app boolean not null default false;
