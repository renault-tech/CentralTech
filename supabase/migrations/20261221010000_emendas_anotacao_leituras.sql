-- Leitura individual de cada complemento de uma nota (tipo checklist). Cada pessoa marca e desmarca só as próprias leituras.
-- A ciência da nota (anotacao_ciencias) continua valendo para tudo o que existia até aquele momento.
create table if not exists emendas.anotacao_leituras (
  complemento_id uuid not null references emendas.anotacao_complementos(id) on delete cascade,
  usuario_id uuid not null,
  em timestamptz not null default now(),
  primary key (complemento_id, usuario_id)
);
create index if not exists anotacao_leituras_usuario_idx on emendas.anotacao_leituras (usuario_id);

alter table emendas.anotacao_leituras enable row level security;
create policy le_leituras on emendas.anotacao_leituras for select to authenticated using (usuario_id = (select auth.uid()));
create policy cria_leituras on emendas.anotacao_leituras for insert to authenticated
  with check (usuario_id = (select auth.uid()) and exists (select 1 from emendas.anotacao_complementos c where c.id = complemento_id));
create policy apaga_leituras on emendas.anotacao_leituras for delete to authenticated using (usuario_id = (select auth.uid()));

revoke all on emendas.anotacao_leituras from anon, public;
grant select, insert, delete on emendas.anotacao_leituras to authenticated;
grant all on emendas.anotacao_leituras to service_role;
