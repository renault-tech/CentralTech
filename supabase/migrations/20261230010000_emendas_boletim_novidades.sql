-- Boletim do Portal da Transparência: o que cada pessoa acompanha, frequência e entrega sem repetir nem perder.
-- Só acrescenta. As tabelas continuam sem política de RLS: só a chave de serviço lê e grava.

-- 1) O que a pessoa acompanha (vereador já existia) e de quanto em quanto tempo.
alter table emendas.portal_assinantes
  add column if not exists secretaria text check (secretaria is null or length(secretaria) <= 200),
  add column if not exists emenda_ano int,
  add column if not exists emenda_numero int,
  add column if not exists frequencia text not null default 'diaria' check (frequencia in ('diaria', 'semanal')),
  -- Última novidade já entregue a esta pessoa. É ela, e não a fotografia, que decide o que falta enviar:
  -- falha num e-mail ou limite do dia não repete para quem recebeu nem faz ninguém perder a edição.
  add column if not exists ultima_novidade_id bigint not null default 0;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'portal_assinantes_emenda_completa') then
    alter table emendas.portal_assinantes add constraint portal_assinantes_emenda_completa check ((emenda_ano is null) = (emenda_numero is null));
  end if;
end $$;

-- 2) A fotografia passa a guardar os documentos publicados (para avisar quando sai um novo).
alter table emendas.portal_boletim_estado add column if not exists documentos text[] not null default '{}';

-- 3) Registro do que mudou, uma linha por mudança.
create table if not exists emendas.portal_novidades (
  id bigint generated always as identity primary key,
  ano int not null,
  numero int not null,
  tipo text not null check (length(tipo) <= 40),
  dados jsonb not null,
  criado_em timestamptz not null default now()
);
create index if not exists portal_novidades_ano_idx on emendas.portal_novidades (ano, id);
alter table emendas.portal_novidades enable row level security;
revoke all on emendas.portal_novidades from public, anon, authenticated;
grant select, insert, delete on emendas.portal_novidades to service_role;

-- 4) Grava as novidades e a nova fotografia juntas. `p_lida_em` é a data da fotografia que foi comparada: se outra
--    execução já avançou a fotografia, esta não grava nada (sem novidade repetida).
create or replace function emendas.registrar_novidades(p_ano int, p_lida_em timestamptz, p_novidades jsonb, p_estado jsonb)
returns int
language plpgsql
set search_path = ''
as $$
declare
  v_atual timestamptz;
  v_n int := 0;
begin
  perform pg_advisory_xact_lock(hashtext('emendas.portal_novidades'), p_ano);
  select max(atualizado_em) into v_atual from emendas.portal_boletim_estado where ano = p_ano;
  if v_atual is distinct from p_lida_em then
    return -1;
  end if;
  insert into emendas.portal_novidades (ano, numero, tipo, dados)
  select p_ano, (x ->> 'numero')::int, x ->> 'tipo', x from jsonb_array_elements(coalesce(p_novidades, '[]'::jsonb)) x;
  get diagnostics v_n = row_count;
  insert into emendas.portal_boletim_estado as e (ano, numero, etapa, situacao, valor, empenhado, pago, documentos, atualizado_em)
  select p_ano, s.numero, s.etapa, s.situacao, s.valor, s.empenhado, s.pago, coalesce(s.documentos, '{}'), now()
  from jsonb_to_recordset(p_estado) as s(numero int, etapa text, situacao text, valor numeric, empenhado numeric, pago numeric, documentos text[])
  on conflict (ano, numero) do update set etapa = excluded.etapa, situacao = excluded.situacao, valor = excluded.valor,
    empenhado = excluded.empenhado, pago = excluded.pago, documentos = excluded.documentos, atualizado_em = excluded.atualizado_em;
  return v_n;
end;
$$;
revoke all on function emendas.registrar_novidades(int, timestamptz, jsonb, jsonb) from public, anon, authenticated;
grant execute on function emendas.registrar_novidades(int, timestamptz, jsonb, jsonb) to service_role;
