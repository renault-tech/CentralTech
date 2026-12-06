-- Impedimentos: 3 tipos (técnico, legal, recusa da entidade), fase de regularização antes do ofício ao vereador,
-- diligências, ofício numerado, configuração de prazos e a data DO DOCUMENTO (não a do envio) nos arquivos.

-- 1) Tipos: "documentação da entidade" passa a ser "legal"; entra "recusa".
alter table emendas.impedimentos drop constraint impedimentos_tipo_check;
update emendas.impedimentos set tipo = 'legal' where tipo = 'documentacao';
alter table emendas.impedimentos add constraint impedimentos_tipo_check check (tipo in ('tecnico', 'legal', 'recusa'));

-- 2) Situação do impedimento + ofício
alter table emendas.impedimentos
  add column if not exists situacao text not null default 'em_regularizacao' check (situacao in ('em_regularizacao', 'regularizado', 'nao_regularizado')),
  add column if not exists prazo_regularizacao date,
  add column if not exists nao_regularizado_em date,
  add column if not exists nao_regularizado_motivo text check (nao_regularizado_motivo is null or length(nao_regularizado_motivo) <= 2000),
  add column if not exists oficio_numero int check (oficio_numero is null or oficio_numero > 0),
  add column if not exists oficio_ano int,
  add column if not exists oficio_emitido_em date,
  add column if not exists oficio_prazo_resposta date;
update emendas.impedimentos set situacao = 'regularizado' where resolvido_em is not null;
create unique index if not exists impedimentos_oficio_unico on emendas.impedimentos (oficio_ano, oficio_numero) where oficio_numero is not null;

-- 3) Diligências feitas durante a regularização
create table if not exists emendas.impedimento_diligencias (
  id uuid primary key default gen_random_uuid(),
  impedimento_id uuid not null references emendas.impedimentos(id) on delete cascade,
  data date not null default current_date,
  descricao text not null check (length(descricao) between 5 and 2000),
  usuario_id uuid default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists impedimento_diligencias_idx on emendas.impedimento_diligencias (impedimento_id);
alter table emendas.impedimento_diligencias enable row level security;
create policy le_diligencias on emendas.impedimento_diligencias for select to authenticated
  using (exists (select 1 from emendas.impedimentos i where i.id = impedimento_id and emendas.pode_ver_emenda(i.emenda_id)));
create policy registra_diligencias on emendas.impedimento_diligencias for insert to authenticated
  with check (usuario_id = (select auth.uid()) and exists (select 1 from emendas.impedimentos i where i.id = impedimento_id and emendas.pode_editar_emenda(i.emenda_id)));
create policy gestor_apaga_diligencias on emendas.impedimento_diligencias for delete to authenticated using (emendas.eh_gestor());
grant select, insert, delete on emendas.impedimento_diligencias to authenticated;
grant select, insert, update, delete on emendas.impedimento_diligencias to service_role;

-- 4) Configuração (uma linha): prazos e dados do ofício
create table if not exists emendas.config_impedimentos (
  id int primary key default 1 check (id = 1),
  prazo_tecnico int check (prazo_tecnico is null or prazo_tecnico between 1 and 365) default 15,
  prazo_legal int check (prazo_legal is null or prazo_legal between 1 and 365) default 30,
  -- Nulo = recusa da entidade não tem fase de regularização (vai direto ao ofício).
  prazo_recusa int check (prazo_recusa is null or prazo_recusa between 1 and 365),
  prazo_resposta_vereador int not null default 15 check (prazo_resposta_vereador between 1 and 365),
  setor_nome text not null default 'Setor de Convênios' check (length(setor_nome) between 3 and 120),
  cargo_signatario text not null default 'Secretário(a) Municipal de Administração' check (length(cargo_signatario) between 3 and 160),
  fundamento text check (fundamento is null or length(fundamento) <= 1500),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid
);
insert into emendas.config_impedimentos(id) values (1) on conflict do nothing;
alter table emendas.config_impedimentos enable row level security;
create policy le_config_impedimentos on emendas.config_impedimentos for select to authenticated using ((select auth.uid()) is not null);
create policy gestor_edita_config_impedimentos on emendas.config_impedimentos for update to authenticated using (emendas.eh_gestor()) with check (emendas.eh_gestor());
grant select, update on emendas.config_impedimentos to authenticated;
grant select, insert, update, delete on emendas.config_impedimentos to service_role;

-- 5) Data do documento (a data em que ele foi feito, lida do próprio arquivo e confirmada por quem envia)
alter table emendas.documentos_drive add column if not exists data_documento date;
alter table emendas.documentos_enviados add column if not exists data_documento date;
