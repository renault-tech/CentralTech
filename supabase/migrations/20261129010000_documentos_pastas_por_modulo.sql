-- Pastas do Drive por módulo: Raiz/<Módulo>/<categoria>. Uma linha por pasta; categoria '' = a pasta do módulo.
-- O nome é editável (a tela renomeia no Drive e aqui). Só service_role alcança (o navegador nunca vê ids de pasta).
create table if not exists hub.armazenamento_pastas (
  modulo text not null,
  categoria text not null default '',
  pasta_id text not null,
  nome text not null,
  atualizado_em timestamptz not null default now(),
  primary key (modulo, categoria)
);
alter table hub.armazenamento_pastas enable row level security;
revoke all on hub.armazenamento_pastas from anon, authenticated;
grant select, insert, update, delete on hub.armazenamento_pastas to service_role;

-- As três colunas antigas (Originais/Publicada/Internos soltas na raiz) deixam de ser usadas.
-- Estavam vazias (nenhum envio feito); a próxima "Preparar pastas" recria tudo dentro de <Módulo>/.
update hub.armazenamento_config
   set pasta_originais_id = null, pasta_publicada_id = null, pasta_internos_id = null
 where id = 'principal';
