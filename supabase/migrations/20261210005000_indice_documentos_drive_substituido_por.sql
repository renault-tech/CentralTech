-- Índice da chave estrangeira substituido_por (apontada pelo advisor de desempenho).
create index if not exists documentos_drive_substituido_por_idx on emendas.documentos_drive (substituido_por);
