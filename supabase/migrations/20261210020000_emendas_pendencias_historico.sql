-- Retrato diário das pendências do exercício, para o gráfico de ritmo no Painel.
-- As pendências são calculadas na hora (nunca foram gravadas); a partir de agora cada dia com acesso de gestor/admin ao Painel
-- grava UM retrato (substituível no mesmo dia). "chaves" guarda quais pendências existiam (nº da emenda + regra), para
-- descobrir depois quantas surgiram e quantas foram sanadas entre dois retratos.
create table if not exists emendas.pendencias_historico (
  exercicio int not null,
  data date not null,
  total int not null,
  alta int not null,
  media int not null,
  baixa int not null,
  emendas_afetadas int not null,
  emendas_total int not null,
  por_area jsonb not null default '{}'::jsonb,
  chaves text[] not null default '{}',
  gravado_em timestamptz not null default now(),
  primary key (exercicio, data)
);
alter table emendas.pendencias_historico enable row level security;
create policy le_pendencias_historico on emendas.pendencias_historico
  for select to authenticated using ((select emendas.eh_gestor()));
revoke all on emendas.pendencias_historico from anon;
grant select on emendas.pendencias_historico to authenticated;
grant select, insert, update on emendas.pendencias_historico to service_role;
