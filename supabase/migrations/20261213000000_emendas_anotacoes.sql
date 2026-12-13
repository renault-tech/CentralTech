-- Notas e avisos do módulo Emendas (13/12/2026): notas (post-its) com complementos, ciência e conclusão.
-- Só acrescenta. Quem vê: o autor (sempre); "eu" = só o autor; "gestores" = gestores e administradores;
-- "todos" = gestores e administradores + quem EDITA a emenda (nota geral, sem emenda: qualquer pessoa com acesso ao módulo).
-- Toda ação (criar, complementar, dar ciência, concluir, reabrir) cai na auditoria do módulo.

create table if not exists emendas.anotacoes (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null,
  autor_nome text not null check (length(btrim(autor_nome)) between 1 and 200),
  emenda_id uuid references emendas.emendas(id) on delete cascade,
  texto text not null check (length(btrim(texto)) between 1 and 2000),
  cor text not null default 'amarelo' check (cor in ('amarelo', 'azul', 'rosa', 'verde', 'lilas', 'laranja')),
  visibilidade text not null check (visibilidade in ('eu', 'gestores', 'todos')),
  fixada boolean not null default false,
  aviso_entrada boolean not null default false,
  validade date,
  criada_em timestamptz not null default now(),
  concluida_em timestamptz,
  concluida_por uuid,
  concluida_por_nome text,
  constraint anotacoes_aviso_nao_e_pessoal check (not aviso_entrada or visibilidade <> 'eu')
);
create index if not exists anotacoes_emenda_idx on emendas.anotacoes (emenda_id) where emenda_id is not null;
create index if not exists anotacoes_autor_idx on emendas.anotacoes (autor_id);

create table if not exists emendas.anotacao_complementos (
  id uuid primary key default gen_random_uuid(),
  anotacao_id uuid not null references emendas.anotacoes(id) on delete cascade,
  autor_id uuid not null,
  autor_nome text not null check (length(btrim(autor_nome)) between 1 and 200),
  texto text not null check (length(btrim(texto)) between 1 and 2000),
  criado_em timestamptz not null default now()
);
create index if not exists anotacao_complementos_idx on emendas.anotacao_complementos (anotacao_id, criado_em);

create table if not exists emendas.anotacao_ciencias (
  id uuid primary key default gen_random_uuid(),
  anotacao_id uuid not null references emendas.anotacoes(id) on delete cascade,
  usuario_id uuid not null,
  usuario_nome text not null check (length(btrim(usuario_nome)) between 1 and 200),
  em timestamptz not null default now(),
  unique (anotacao_id, usuario_id)
);

-- Quem pode VER uma nota (a mesma regra vale para complementos e ciências, que herdam pela RLS da nota).
create or replace function emendas.pode_ver_anotacao(p_autor uuid, p_visib text, p_emenda uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select case
    when p_autor = (select auth.uid()) then true
    when p_visib = 'eu' then false
    when emendas.eh_gestor() then true
    when p_visib = 'gestores' then false
    when p_emenda is null then emendas.meu_perfil() is not null
    else coalesce(emendas.pode_editar_emenda(p_emenda), false)
  end
$$;
revoke all on function emendas.pode_ver_anotacao(uuid, text, uuid) from public, anon;
grant execute on function emendas.pode_ver_anotacao(uuid, text, uuid) to authenticated;

alter table emendas.anotacoes enable row level security;
alter table emendas.anotacao_complementos enable row level security;
alter table emendas.anotacao_ciencias enable row level security;

create policy le_anotacoes on emendas.anotacoes for select to authenticated
  using (emendas.pode_ver_anotacao(autor_id, visibilidade, emenda_id));

create policy cria_anotacoes on emendas.anotacoes for insert to authenticated
  with check (
    autor_id = (select auth.uid())
    and emendas.meu_perfil() is not null
    and (
      (emenda_id is null and (visibilidade <> 'todos' or emendas.eh_gestor()))
      or (emenda_id is not null and (emendas.eh_gestor() or coalesce(emendas.pode_editar_emenda(emenda_id), false)))
    )
    and (not aviso_entrada or emendas.eh_gestor())
    and concluida_em is null
  );

-- Altera: o autor (conteúdo, cor, fixar, concluir, reabrir) ou o administrador da Central (só concluir/reabrir, e só do que ele vê).
create policy altera_anotacoes on emendas.anotacoes for update to authenticated
  using (autor_id = (select auth.uid()) or ((select hub.eh_admin_hub()) and emendas.pode_ver_anotacao(autor_id, visibilidade, emenda_id)))
  with check (autor_id = (select auth.uid()) or ((select hub.eh_admin_hub()) and emendas.pode_ver_anotacao(autor_id, visibilidade, emenda_id)));

create policy le_complementos on emendas.anotacao_complementos for select to authenticated
  using (exists (select 1 from emendas.anotacoes a where a.id = anotacao_id));

create policy cria_complementos on emendas.anotacao_complementos for insert to authenticated
  with check (
    autor_id = (select auth.uid())
    and exists (select 1 from emendas.anotacoes a where a.id = anotacao_id and a.concluida_em is null)
  );

-- Ciência: a pessoa vê a própria; o autor da nota e os gestores/administradores veem a lista completa.
create policy le_ciencias on emendas.anotacao_ciencias for select to authenticated
  using (exists (
    select 1 from emendas.anotacoes a
    where a.id = anotacao_id and (usuario_id = (select auth.uid()) or a.autor_id = (select auth.uid()) or emendas.eh_gestor())
  ));

create policy cria_ciencias on emendas.anotacao_ciencias for insert to authenticated
  with check (usuario_id = (select auth.uid()) and exists (select 1 from emendas.anotacoes a where a.id = anotacao_id));

create policy altera_ciencias on emendas.anotacao_ciencias for update to authenticated
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()) and exists (select 1 from emendas.anotacoes a where a.id = anotacao_id));

revoke all on emendas.anotacoes, emendas.anotacao_complementos, emendas.anotacao_ciencias from anon, public;
grant select, insert, update on emendas.anotacoes to authenticated;
grant select, insert on emendas.anotacao_complementos to authenticated;
grant select, insert, update on emendas.anotacao_ciencias to authenticated;
grant all on emendas.anotacoes, emendas.anotacao_complementos, emendas.anotacao_ciencias to service_role;

-- Regras que a RLS não expressa bem: o que cada pessoa pode mudar, limite de notas fixadas e hora da ciência.
create or replace function emendas.anotacoes_antes_gravar() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid()); v_fixadas int;
begin
  if tg_op = 'UPDATE' then
    if (new.autor_id, new.autor_nome, new.emenda_id, new.criada_em) is distinct from (old.autor_id, old.autor_nome, old.emenda_id, old.criada_em) then
      raise exception 'Autor, emenda e data de criação da nota não mudam.';
    end if;
    if old.autor_id is distinct from v_uid
       and (new.texto, new.cor, new.visibilidade, new.fixada, new.aviso_entrada, new.validade) is distinct from (old.texto, old.cor, old.visibilidade, old.fixada, old.aviso_entrada, old.validade) then
      raise exception 'Só quem criou a nota altera o conteúdo dela.';
    end if;
    if new.concluida_em is distinct from old.concluida_em then
      if old.autor_id is distinct from v_uid and not coalesce(hub.eh_admin_hub(), false) then
        raise exception 'Só quem criou a nota (ou o administrador) conclui ou reabre.';
      end if;
      new.concluida_por := case when new.concluida_em is null then null else v_uid end;
      if new.concluida_em is null then new.concluida_por_nome := null; end if;
    end if;
  end if;
  if new.aviso_entrada and not coalesce(emendas.eh_gestor(), false) then
    raise exception 'Só administradores e gestores criam aviso na entrada.';
  end if;
  if new.fixada and new.concluida_em is null then
    select count(*) into v_fixadas from emendas.anotacoes a
      where a.autor_id = new.autor_id and a.fixada and a.concluida_em is null and a.id <> new.id;
    if v_fixadas >= 3 then
      raise exception 'Você já tem 3 notas fixadas sobre a tela. Solte uma antes de fixar outra.';
    end if;
  end if;
  return new;
end $$;
revoke all on function emendas.anotacoes_antes_gravar() from public, anon, authenticated;
create or replace trigger anotacoes_antes_gravar before insert or update on emendas.anotacoes
  for each row execute function emendas.anotacoes_antes_gravar();

create or replace function emendas.anotacao_ciencia_hora() returns trigger language plpgsql set search_path = '' as $$
begin new.em := now(); return new; end $$;
create or replace trigger anotacao_ciencia_hora before insert or update on emendas.anotacao_ciencias
  for each row execute function emendas.anotacao_ciencia_hora();

-- Um complemento novo conta como ciência de quem o escreveu; a de todos os outros deixa de valer (o aviso volta).
create or replace function emendas.anotacao_complemento_apos() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into emendas.anotacao_ciencias (anotacao_id, usuario_id, usuario_nome)
  values (new.anotacao_id, new.autor_id, new.autor_nome)
  on conflict (anotacao_id, usuario_id) do update set usuario_nome = excluded.usuario_nome;
  return null;
end $$;
revoke all on function emendas.anotacao_complemento_apos() from public, anon, authenticated;
create or replace trigger anotacao_complemento_apos after insert on emendas.anotacao_complementos
  for each row execute function emendas.anotacao_complemento_apos();

-- Auditoria (mesmo gatilho genérico das demais tabelas do módulo).
create or replace trigger auditoria after insert or update or delete on emendas.anotacoes
  for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.anotacao_complementos
  for each row execute function emendas.registrar_auditoria();
create or replace trigger auditoria after insert or update or delete on emendas.anotacao_ciencias
  for each row execute function emendas.registrar_auditoria();
