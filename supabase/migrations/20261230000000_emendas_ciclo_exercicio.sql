-- Emendas: ciclo do exercício (preparação do ano). SÓ ACRESCENTA (nada existente muda de valor).
--
-- 1. regras e calendário por exercício (exercicios.regras, exercicios.loa_publicada_em)
-- 2. normas do ano (LOM, PPA, LDO, LOA, decretos, IN) e os dispositivos ligados às regras da plataforma
-- 3. entendimentos da Procuradoria e do Controle Interno, por exercício, com o parecer anexado e o efeito na cobrança
-- 4. prazos do ano por área
-- 5. remessas: a planilha da Câmara e a devolutiva da Prefeitura, linha a linha, e a avaliação de cada área

alter table emendas.exercicios add column if not exists regras jsonb not null default '{}'::jsonb;
alter table emendas.exercicios add column if not exists loa_publicada_em date;
comment on column emendas.exercicios.regras is 'Regras próprias do ano (ver src/lib/emendas/ciclo/regras-ano.ts). Chave ausente = padrão da plataforma para o ano.';
comment on column emendas.exercicios.loa_publicada_em is 'Publicação da LOA: é dela que correm os prazos de análise e de remanejamento da LDO.';

-- ------------------------------------------------------------------ normas
create table if not exists emendas.normas (
  id uuid primary key default gen_random_uuid(),
  ano integer not null references emendas.exercicios (ano) on update cascade on delete restrict,
  tipo text not null check (tipo in ('lom', 'ppa', 'ldo', 'loa', 'decreto', 'tce', 'mpc', 'federal', 'outra')),
  titulo text not null check (char_length(titulo) between 3 and 200),
  numero text check (char_length(numero) <= 80),
  data date,
  ementa text check (char_length(ementa) <= 2000),
  link text check (link is null or link ~* '^https?://'),
  drive_file_id text,
  arquivo_nome text,
  conta_email text,
  conferida_em date,
  conferida_por uuid,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists normas_ano_idx on emendas.normas (ano);

create table if not exists emendas.norma_dispositivos (
  id uuid primary key default gen_random_uuid(),
  norma_id uuid not null references emendas.normas (id) on delete cascade,
  referencia text not null check (char_length(referencia) between 1 and 80),
  texto text not null check (char_length(texto) between 5 and 4000),
  regras text[] not null default '{}',
  ordem integer not null default 0,
  criado_em timestamptz not null default now()
);
create index if not exists norma_dispositivos_norma_idx on emendas.norma_dispositivos (norma_id);

-- ------------------------------------------------------------------ entendimentos
create table if not exists emendas.entendimentos (
  id uuid primary key default gen_random_uuid(),
  ano integer not null references emendas.exercicios (ano) on update cascade on delete restrict,
  origem text not null check (origem in ('procuradoria', 'controle_interno', 'contabilidade', 'tce', 'outro')),
  titulo text not null check (char_length(titulo) between 5 and 200),
  texto text not null check (char_length(texto) between 10 and 6000),
  -- informativo: aparece ao lado da regra; dispensa: a regra deixa de cobrar; gravidade: muda o peso da cobrança
  efeito text not null default 'informativo' check (efeito in ('informativo', 'dispensa', 'gravidade')),
  regra text,
  escopo_tipo text check (escopo_tipo in ('direta', 'osc', 'ente')),
  gravidade text check (gravidade in ('alta', 'media', 'baixa')),
  documento_numero text check (char_length(documento_numero) <= 80),
  documento_data date,
  drive_file_id text,
  arquivo_nome text,
  conta_email text,
  -- rascunho não produz efeito: só vale depois que o gestor confirma
  situacao text not null default 'rascunho' check (situacao in ('rascunho', 'vigente', 'revogado')),
  copiado_de uuid references emendas.entendimentos (id) on delete set null,
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now(),
  constraint entendimento_efeito_tem_regra check (efeito = 'informativo' or regra is not null),
  constraint entendimento_gravidade_informada check (efeito <> 'gravidade' or gravidade is not null),
  -- dispensar uma cobrança exige o documento que a sustenta
  constraint entendimento_dispensa_documentada check (not (efeito = 'dispensa' and situacao = 'vigente') or documento_numero is not null or drive_file_id is not null)
);
create index if not exists entendimentos_ano_idx on emendas.entendimentos (ano);
create index if not exists entendimentos_copiado_idx on emendas.entendimentos (copiado_de) where copiado_de is not null;

-- ------------------------------------------------------------------ prazos por área
create table if not exists emendas.prazos (
  id uuid primary key default gen_random_uuid(),
  ano integer not null references emendas.exercicios (ano) on update cascade on delete restrict,
  chave text,
  area text not null check (area in ('camara', 'secretarias', 'procuradoria', 'controle_interno', 'contabilidade', 'convenios', 'gabinete')),
  titulo text not null check (char_length(titulo) between 3 and 200),
  base_legal text check (char_length(base_legal) <= 300),
  inicio date,
  fim date not null,
  concluido_em date,
  concluido_por uuid,
  observacao text check (char_length(observacao) <= 1000),
  criado_em timestamptz not null default now(),
  constraint prazo_periodo check (inicio is null or inicio <= fim),
  constraint prazo_chave_unica unique (ano, chave)
);
create index if not exists prazos_ano_idx on emendas.prazos (ano, fim);

-- ------------------------------------------------------------------ remessas (planilhas) e avaliação
create table if not exists emendas.remessas (
  id uuid primary key default gen_random_uuid(),
  ano integer not null references emendas.exercicios (ano) on update cascade on delete restrict,
  origem text not null check (origem in ('camara', 'devolutiva')),
  arquivo_nome text not null check (char_length(arquivo_nome) <= 200),
  sha256 text not null,
  situacao text not null default 'vigente' check (situacao in ('vigente', 'substituida')),
  total numeric(14, 2) not null default 0,
  quantidade integer not null default 0,
  avisos jsonb not null default '[]'::jsonb,
  documento text check (char_length(documento) <= 120),
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
-- uma só planilha vigente por origem e ano; as anteriores ficam no histórico
create unique index if not exists remessas_vigente_unica on emendas.remessas (ano, origem) where situacao = 'vigente';

create table if not exists emendas.remessa_linhas (
  id uuid primary key default gen_random_uuid(),
  remessa_id uuid not null references emendas.remessas (id) on delete cascade,
  numero integer not null,
  ordem integer not null,
  secretaria_id uuid references emendas.secretarias (id) on delete set null,
  dados jsonb not null
);
create index if not exists remessa_linhas_remessa_idx on emendas.remessa_linhas (remessa_id, ordem);
create index if not exists remessa_linhas_secretaria_idx on emendas.remessa_linhas (secretaria_id);

create table if not exists emendas.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  ano integer not null references emendas.exercicios (ano) on update cascade on delete restrict,
  numero integer not null check (numero > 0),
  area text not null check (area in ('secretarias', 'procuradoria', 'controle_interno', 'contabilidade')),
  secretaria_id uuid references emendas.secretarias (id) on delete set null,
  resultado text not null check (resultado in ('exequivel', 'ajuste', 'impedimento')),
  texto text check (char_length(texto) <= 3000),
  autor uuid not null default auth.uid(),
  avaliado_em timestamptz not null default now(),
  constraint avaliacao_unica unique (ano, numero, area),
  constraint avaliacao_motivada check (resultado = 'exequivel' or char_length(coalesce(texto, '')) >= 10)
);
create index if not exists avaliacoes_secretaria_idx on emendas.avaliacoes (secretaria_id);

-- ------------------------------------------------------------------ RLS
alter table emendas.normas enable row level security;
alter table emendas.norma_dispositivos enable row level security;
alter table emendas.entendimentos enable row level security;
alter table emendas.prazos enable row level security;
alter table emendas.remessas enable row level security;
alter table emendas.remessa_linhas enable row level security;
alter table emendas.avaliacoes enable row level security;

do $$
declare t text;
begin
  -- normas, entendimentos, prazos e o cabeçalho das remessas: lê quem tem perfil no módulo, escreve só gestor
  foreach t in array array['normas', 'norma_dispositivos', 'entendimentos', 'prazos', 'remessas'] loop
    if not exists (select 1 from pg_policies where schemaname = 'emendas' and tablename = t) then
      execute format('create policy le_%1$s on emendas.%1$I for select to authenticated using ((select emendas.meu_perfil()) is not null)', t);
      execute format('create policy gestor_insere_%1$s on emendas.%1$I for insert to authenticated with check ((select emendas.eh_gestor()))', t);
      execute format('create policy gestor_altera_%1$s on emendas.%1$I for update to authenticated using ((select emendas.eh_gestor())) with check ((select emendas.eh_gestor()))', t);
      execute format('create policy gestor_apaga_%1$s on emendas.%1$I for delete to authenticated using ((select emendas.eh_gestor()))', t);
    end if;
  end loop;

  -- linhas da planilha: a secretaria vê as dela
  if not exists (select 1 from pg_policies where schemaname = 'emendas' and tablename = 'remessa_linhas') then
    create policy le_remessa_linhas on emendas.remessa_linhas for select to authenticated
      using ((select emendas.eh_gestor()) or (secretaria_id is not null and emendas.pode_ver_secretaria(secretaria_id)));
    create policy gestor_insere_remessa_linhas on emendas.remessa_linhas for insert to authenticated with check ((select emendas.eh_gestor()));
    create policy gestor_apaga_remessa_linhas on emendas.remessa_linhas for delete to authenticated using ((select emendas.eh_gestor()));
  end if;

  -- avaliação: a secretaria avalia as emendas dela; as demais áreas são registradas pelo gestor
  if not exists (select 1 from pg_policies where schemaname = 'emendas' and tablename = 'avaliacoes') then
    create policy le_avaliacoes on emendas.avaliacoes for select to authenticated
      using ((select emendas.eh_gestor()) or (secretaria_id is not null and emendas.pode_ver_secretaria(secretaria_id)));
    create policy insere_avaliacoes on emendas.avaliacoes for insert to authenticated
      with check (autor = (select auth.uid()) and ((select emendas.eh_gestor()) or (area = 'secretarias' and secretaria_id is not null and emendas.pode_editar_secretaria(secretaria_id))));
    create policy altera_avaliacoes on emendas.avaliacoes for update to authenticated
      using ((select emendas.eh_gestor()) or (area = 'secretarias' and secretaria_id is not null and emendas.pode_editar_secretaria(secretaria_id)))
      with check (autor = (select auth.uid()) and ((select emendas.eh_gestor()) or (area = 'secretarias' and secretaria_id is not null and emendas.pode_editar_secretaria(secretaria_id))));
    create policy gestor_apaga_avaliacoes on emendas.avaliacoes for delete to authenticated using ((select emendas.eh_gestor()));
  end if;
end $$;

grant select, insert, update, delete on emendas.normas, emendas.norma_dispositivos, emendas.entendimentos, emendas.prazos, emendas.remessas, emendas.avaliacoes to authenticated;
grant select, insert, delete on emendas.remessa_linhas to authenticated;
grant all on emendas.normas, emendas.norma_dispositivos, emendas.entendimentos, emendas.prazos, emendas.remessas, emendas.remessa_linhas, emendas.avaliacoes to service_role;

-- A secretaria só avalia emenda que está na planilha vigente da Câmara COMO SENDO DELA: a RLS confere quem escreve,
-- este gatilho confere se o número é mesmo daquela secretaria (a tela não é a única porta de entrada).
create or replace function emendas.validar_avaliacao() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  if new.area = 'secretarias' and not exists (
    select 1 from emendas.remessa_linhas l join emendas.remessas r on r.id = l.remessa_id
    where r.ano = new.ano and r.origem = 'camara' and r.situacao = 'vigente'
      and l.numero = new.numero and l.secretaria_id is not distinct from new.secretaria_id
  ) then
    raise exception 'A emenda % não está na planilha vigente de % para esta secretaria.', new.numero, new.ano;
  end if;
  new.avaliado_em := now();
  return new;
end $f$;
revoke all on function emendas.validar_avaliacao() from public, anon, authenticated;
create or replace trigger validar_avaliacao before insert or update on emendas.avaliacoes
  for each row execute function emendas.validar_avaliacao();

-- ------------------------------------------------------------------ auditoria (as linhas da planilha ficam de fora: a remessa já registra quem enviou)
create or replace trigger auditoria after insert or update or delete on emendas.normas for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.norma_dispositivos for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.entendimentos for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.prazos for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.remessas for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.avaliacoes for each row execute function emendas.registrar_auditoria();
