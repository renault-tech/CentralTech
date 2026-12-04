-- Acompanhamento pós-repasse: situação da prestação de contas (1 linha por emenda, só existe quando há o que registrar).
-- A emenda de repasse encerra na aba Financeiro; a prestação segue aberta até ser aprovada ou rejeitada.
create table if not exists emendas.acompanhamentos (
  id uuid primary key references emendas.emendas(id) on delete cascade,
  prestacao_situacao text not null default 'pendente'
    check (prestacao_situacao in ('pendente','entregue','em_analise','aprovada','rejeitada')),
  prestacao_entregue_em date,
  prestacao_decisao_em date,
  prestacao_observacao text check (prestacao_observacao is null or length(prestacao_observacao) <= 2000),
  definida_por uuid default auth.uid(),
  atualizado_em timestamptz not null default now(),
  constraint acomp_decisao_exige_data check (prestacao_situacao not in ('aprovada','rejeitada') or prestacao_decisao_em is not null)
);
alter table emendas.acompanhamentos enable row level security;
create policy le_acompanhamentos on emendas.acompanhamentos for select to authenticated using (emendas.pode_ver_emenda(id));
create policy gestor_insere_acompanhamentos on emendas.acompanhamentos for insert to authenticated with check (emendas.eh_gestor());
create policy gestor_edita_acompanhamentos on emendas.acompanhamentos for update to authenticated using (emendas.eh_gestor()) with check (emendas.eh_gestor());
create policy gestor_apaga_acompanhamentos on emendas.acompanhamentos for delete to authenticated using (emendas.eh_gestor());
grant select, insert, update, delete on emendas.acompanhamentos to authenticated;
grant select, insert, update, delete, truncate, references, trigger on emendas.acompanhamentos to service_role;
create trigger auditoria after insert or update or delete on emendas.acompanhamentos for each row execute function emendas.registrar_auditoria();
