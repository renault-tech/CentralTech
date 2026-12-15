-- Escolha de colunas e gráficos da exportação de Emendas, guardada por pessoa (vale em qualquer computador).
create table if not exists emendas.preferencias_exportacao (
  usuario_id uuid primary key references hub.usuarios (id) on delete cascade,
  config jsonb not null default '{}'::jsonb
);
alter table emendas.preferencias_exportacao enable row level security;
drop policy if exists propria_preferencia on emendas.preferencias_exportacao;
create policy propria_preferencia on emendas.preferencias_exportacao for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
revoke all on emendas.preferencias_exportacao from public, anon;
grant select, insert, update, delete on emendas.preferencias_exportacao to authenticated;
grant all on emendas.preferencias_exportacao to service_role;
