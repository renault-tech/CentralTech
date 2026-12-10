-- Auditoria completa: quem, quando, de onde e por quê, em toda alteração.
--
-- 1. hub.contexto_auditoria(): autor e origem de qualquer escrita.
--    - tela (authenticated): auth.uid();
--    - servidor (service_role): o app manda o autor no cabeçalho x-autor-id (só confiável com role service_role,
--      porque só o servidor tem a chave; para quem está logado vale sempre o auth.uid());
--    - agendador (pg_cron) e manutenção por SQL: usuário de app.usuario_id, se a sessão o definir;
--    - motivo: app.motivo (SQL de manutenção) ou cabeçalho x-motivo.
-- 2. Colunas origem/motivo nas auditorias de emendas, frotas e imóveis; auditoria passa a ser imutável.
-- 3. hub.auditoria (Central, Compras e Requerimentos: cadastros, acessos e configurações).
-- 4. Gatilho nas tabelas que ainda não eram auditadas.

create or replace function hub.contexto_auditoria(out usuario uuid, out origem text, out motivo text)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_papel text;
  v_cab json;
begin
  begin
    v_papel := nullif(current_setting('request.jwt.claims', true), '')::json ->> 'role';
  exception when others then v_papel := null; end;
  begin
    v_cab := nullif(current_setting('request.headers', true), '')::json;
  exception when others then v_cab := null; end;

  usuario := auth.uid();
  if usuario is not null then
    origem := 'tela';
  elsif v_papel = 'service_role' then
    begin usuario := nullif(v_cab ->> 'x-autor-id', '')::uuid; exception when others then usuario := null; end;
    origem := case when usuario is null then 'servidor_sem_autor' else 'servidor' end;
  else
    begin usuario := nullif(current_setting('app.usuario_id', true), '')::uuid; exception when others then usuario := null; end;
    origem := case when current_setting('application_name', true) = 'pg_cron' then 'agendador' else 'sql' end;
  end if;
  motivo := coalesce(nullif(current_setting('app.motivo', true), ''), nullif(v_cab ->> 'x-motivo', ''));
end $$;

revoke all on function hub.contexto_auditoria() from public, anon, authenticated;

-- Auditoria nunca é alterada nem apagada.
create or replace function hub.bloquear_alteracao_auditoria()
returns trigger language plpgsql as $$
begin
  raise exception 'Registro de auditoria não pode ser alterado nem apagado.';
end $$;

-- Colunas novas e funções de registro dos módulos (mesmo corpo de antes + autor/origem/motivo).
alter table emendas.auditoria add column if not exists origem text, add column if not exists motivo text;
alter table frotas.auditoria add column if not exists origem text, add column if not exists motivo text;
alter table imoveis.auditoria add column if not exists origem text, add column if not exists motivo text;

create or replace function emendas.registrar_auditoria()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  c record;
begin
  begin
    v_id := coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id'))::uuid;
  exception when others then v_id := null; end;
  if v_id is null then
    begin
      v_id := coalesce((to_jsonb(new) ->> 'usuario_id'), (to_jsonb(old) ->> 'usuario_id'), (to_jsonb(new) ->> 'emenda_id'), (to_jsonb(old) ->> 'emenda_id'))::uuid;
    exception when others then v_id := null; end;
  end if;
  select * into c from hub.contexto_auditoria();
  insert into emendas.auditoria (tabela, registro_id, acao, usuario_id, origem, motivo, antes, depois)
  values (tg_table_name, v_id, tg_op, c.usuario, c.origem, c.motivo,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end);
  return null;
end $$;

create or replace function frotas.registrar_auditoria()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  c record;
begin
  begin
    v_id := coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id'))::uuid;
  exception when others then v_id := null; end;
  select * into c from hub.contexto_auditoria();
  insert into frotas.auditoria (tabela, registro_id, acao, usuario_id, origem, motivo, antes, depois)
  values (tg_table_name, v_id, tg_op, c.usuario, c.origem, c.motivo,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end);
  return null;
end $$;

create or replace function imoveis.registrar_auditoria()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  c record;
begin
  begin
    v_id := coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id'))::uuid;
  exception when others then v_id := null; end;
  select * into c from hub.contexto_auditoria();
  insert into imoveis.auditoria (tabela, registro_id, acao, usuario_id, origem, motivo, antes, depois)
  values (tg_table_name, v_id, tg_op, c.usuario, c.origem, c.motivo,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end);
  return null;
end $$;

create or replace trigger auditoria_imutavel before update or delete on emendas.auditoria
  for each row execute function hub.bloquear_alteracao_auditoria();
create or replace trigger auditoria_imutavel before update or delete on frotas.auditoria
  for each row execute function hub.bloquear_alteracao_auditoria();
create or replace trigger auditoria_imutavel before update or delete on imoveis.auditoria
  for each row execute function hub.bloquear_alteracao_auditoria();

-- Central, Compras e Requerimentos: uma tabela só, com o esquema de origem.
create table if not exists hub.auditoria (
  id bigint generated always as identity primary key,
  esquema text not null,
  tabela text not null,
  registro_id uuid,
  acao text not null,
  usuario_id uuid,
  origem text,
  motivo text,
  em timestamptz not null default now(),
  antes jsonb,
  depois jsonb
);
create index if not exists auditoria_em_idx on hub.auditoria (em desc);
create index if not exists auditoria_registro_idx on hub.auditoria (registro_id);
alter table hub.auditoria enable row level security;
revoke all on hub.auditoria from anon, authenticated;
grant select on hub.auditoria to authenticated;
grant all on hub.auditoria to service_role;
create policy admin_le_auditoria on hub.auditoria for select to authenticated using ((select hub.eh_admin_hub()));

create or replace trigger auditoria_imutavel before update or delete on hub.auditoria
  for each row execute function hub.bloquear_alteracao_auditoria();

-- Colunas que mudam a cada login (ruído) não geram registro; segredos nunca entram no registro.
create or replace function hub.registrar_auditoria()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_antes jsonb;
  v_depois jsonb;
  c record;
  ignorar constant text[] := array['ultimo_acesso_origem', 'veio_do_hub_em', 'atualizado_em'];
  segredo constant text[] := array['token_cifrado', 'token'];
begin
  v_antes := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) - segredo end;
  v_depois := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) - segredo end;
  if tg_op = 'UPDATE' and (v_antes - ignorar) = (v_depois - ignorar) then
    return null;
  end if;
  begin
    v_id := coalesce(v_depois ->> 'id', v_antes ->> 'id', v_depois ->> 'usuario_id', v_antes ->> 'usuario_id')::uuid;
  exception when others then v_id := null; end;
  select * into c from hub.contexto_auditoria();
  insert into hub.auditoria (esquema, tabela, registro_id, acao, usuario_id, origem, motivo, antes, depois)
  values (tg_table_schema, tg_table_name, v_id, tg_op, c.usuario, c.origem, c.motivo, v_antes, v_depois);
  return null;
end $$;
revoke all on function hub.registrar_auditoria() from public, anon, authenticated;

-- Gatilhos nas tabelas que ainda não eram auditadas.
create or replace trigger auditoria after insert or update or delete on emendas.beneficiarios for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.checklist_itens for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.config_avisos for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.config_impedimentos for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.emenda_checklist for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.etapas for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.exclusoes_justificadas for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.exercicios for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.fluxo_etapas for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.fluxo_fases for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.pareceres_exequibilidade for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.secretarias for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.unidades_orcamentarias for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.vereadores for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.importacoes for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on hub.usuarios for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on hub.acessos_modulo for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on hub.permissoes_documentos for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on hub.config_modulo for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on hub.armazenamento_config for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on hub.armazenamento_pastas for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on hub.config_notificacoes for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on public.contratos_vigentes for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on public.contratos_aditivos for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on public.permissoes for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on public.usuarios for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on public.secretarias for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on public.modalidades for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on public.fases_fluxo for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on public.campos_wizard for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on public.setores for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on public.perfis_fluxo for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on requerimentos.permissoes for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on requerimentos.usuarios for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on requerimentos.secretarias for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on requerimentos.vereadores for each row execute function hub.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on requerimentos.config_prazo for each row execute function hub.registrar_auditoria();

-- Advisor: search_path fixo também no gatilho que bloqueia alteração.
alter function hub.bloquear_alteracao_auditoria() set search_path = '';
