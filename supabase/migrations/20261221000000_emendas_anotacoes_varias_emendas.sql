-- Nota vinculada a até 3 emendas: a principal continua em `emenda_id` (RLS, contagens e avisos seguem nela);
-- as outras até 2 ficam em `emendas_extras` (só referência para exibir a nota também nessas emendas e para os links).
alter table emendas.anotacoes add column if not exists emendas_extras uuid[] not null default '{}';
alter table emendas.anotacoes drop constraint if exists anotacoes_extras_max;
alter table emendas.anotacoes add constraint anotacoes_extras_max check (cardinality(emendas_extras) <= 2 and (emenda_id is not null or cardinality(emendas_extras) = 0) and (emenda_id is null or not (emenda_id = any (emendas_extras))));
create index if not exists anotacoes_extras_idx on emendas.anotacoes using gin (emendas_extras);
