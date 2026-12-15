-- Emendas: tipo de compra do empenho (licitação, dispensa, inexigibilidade…).
-- Só acrescenta: catálogo editável + coluna opcional no lançamento. A obrigatoriedade (empenho de
-- execução direta) é regra do app e vira pendência; o banco aceita nulo para os lançamentos antigos.

create table if not exists emendas.tipos_compra (
  chave text primary key check (chave ~ '^[a-z0-9_]{2,40}$'),
  nome text not null check (length(nome) between 3 and 80),
  grupo text not null check (grupo in ('licitacao','direta','outro','pendente')),
  fundamento text,
  ordem int not null default 100,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

alter table emendas.tipos_compra enable row level security;
do $$ begin
  create policy le_tipos_compra on emendas.tipos_compra for select to authenticated using ((select emendas.meu_perfil()) is not null);
  create policy gestor_insere_tipos_compra on emendas.tipos_compra for insert to authenticated with check ((select emendas.eh_gestor()));
  create policy gestor_altera_tipos_compra on emendas.tipos_compra for update to authenticated using ((select emendas.eh_gestor())) with check ((select emendas.eh_gestor()));
  create policy gestor_apaga_tipos_compra on emendas.tipos_compra for delete to authenticated using ((select emendas.eh_gestor()));
exception when duplicate_object then null; end $$;

grant select, insert, update, delete on emendas.tipos_compra to authenticated;
grant select on emendas.tipos_compra to service_role;
revoke all on emendas.tipos_compra from anon;

create or replace trigger auditoria after insert or update or delete on emendas.tipos_compra
  for each row execute function emendas.registrar_auditoria();

-- Espelha a coluna "Modalidade" da planilha do IPM, para a carga bater 1 a 1.
insert into emendas.tipos_compra(chave, nome, grupo, fundamento, ordem) values
  ('pregao_eletronico',        'Pregão eletrônico',                   'licitacao', null,                         10),
  ('concorrencia_eletronica',  'Concorrência eletrônica',             'licitacao', null,                         20),
  ('dispensa',                 'Dispensa de licitação',               'direta',    'Lei 14.133, art. 75',        30),
  ('inexigibilidade',          'Inexigibilidade',                     'direta',    'Lei 14.133, art. 74',        40),
  ('pronto_pagamento',         'Pequena compra de pronto pagamento',  'direta',    'Lei 14.133, art. 95, § 2º',  50),
  ('compra_direta_a_confirmar','Compra direta (a confirmar)',         'pendente',  null,                         60),
  ('ata_registro_precos',      'Ata de registro de preços (adesão)',  'outro',     null,                         70)
on conflict (chave) do nothing;

alter table emendas.movimentos_financeiros
  add column if not exists tipo_compra text references emendas.tipos_compra(chave);

do $$ begin
  alter table emendas.movimentos_financeiros
    add constraint movimentos_tipo_compra_so_empenho check (tipo_compra is null or tipo = 'empenho');
exception when duplicate_object then null; end $$;
