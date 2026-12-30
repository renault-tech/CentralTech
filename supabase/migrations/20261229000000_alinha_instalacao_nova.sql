-- Alinha uma INSTALAÇÃO NOVA ao que já está em produção. Em produção não muda nada (tudo aqui já existe lá).
--
-- Conferência de 30/12/2026: subindo um banco do zero só com as migrations deste diretório, faltavam as colunas e regras abaixo, que tinham
-- sido aplicadas direto no banco. Sem isto, outra prefeitura (ou a recuperação de um desastre) subiria com a tela de Frotas quebrada e sem a
-- validação do pedido público de acesso.

-- ------------------------------------------------------------------ Frotas: 2ª OC e 2ª NF, tipo da OC e ISS retido
alter table frotas.manutencoes add column if not exists oc_tipo text;
alter table frotas.manutencoes add column if not exists oc2_numero text;
alter table frotas.manutencoes add column if not exists oc2_valor numeric;
alter table frotas.manutencoes add column if not exists oc2_emitida_em date;
alter table frotas.manutencoes add column if not exists oc2_tipo text;
alter table frotas.manutencoes add column if not exists nf_iss_valor numeric not null default 0;
alter table frotas.manutencoes add column if not exists nf2_numero text;
alter table frotas.manutencoes add column if not exists nf2_emissao date;
alter table frotas.manutencoes add column if not exists nf2_valor numeric;
alter table frotas.manutencoes add column if not exists nf2_iss_valor numeric not null default 0;
alter table frotas.parametros add column if not exists iss_padrao_pct numeric(5, 2) not null default 0;

-- ------------------------------------------------------------------ regras de tabela (só entram onde ainda não existem)
do $regras$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'emendas.exclusoes_justificadas'::regclass and conname = 'exclusoes_justificadas_tipo_check2') then
    alter table emendas.exclusoes_justificadas add constraint exclusoes_justificadas_tipo_check2 CHECK ((tipo = ANY (ARRAY['lancamento'::text, 'emenda'::text, 'andamento'::text])));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'frotas.manutencoes'::regclass and conname = 'man_iss_com_nf') then
    alter table frotas.manutencoes add constraint man_iss_com_nf CHECK ((((nf_numero IS NOT NULL) OR (nf_iss_valor = (0)::numeric)) AND ((nf2_numero IS NOT NULL) OR (nf2_iss_valor = (0)::numeric))));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'frotas.manutencoes'::regclass and conname = 'man_nf2_completa') then
    alter table frotas.manutencoes add constraint man_nf2_completa CHECK ((((nf2_numero IS NULL) = (nf2_emissao IS NULL)) AND ((nf2_numero IS NULL) = (nf2_valor IS NULL))));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'frotas.manutencoes'::regclass and conname = 'man_par2_cadeia') then
    alter table frotas.manutencoes add constraint man_par2_cadeia CHECK ((((oc2_numero IS NULL) OR (oc_numero IS NOT NULL)) AND ((nf2_numero IS NULL) OR (oc2_numero IS NOT NULL))));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'frotas.manutencoes'::regclass and conname = 'man_par2_completo') then
    alter table frotas.manutencoes add constraint man_par2_completo CHECK ((((oc2_numero IS NULL) = (oc2_valor IS NULL)) AND ((oc2_numero IS NULL) = (oc2_emitida_em IS NULL))));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'frotas.manutencoes'::regclass and conname = 'man_tipo_par') then
    alter table frotas.manutencoes add constraint man_tipo_par CHECK ((((oc_tipo IS NULL) OR (oc_tipo = ANY (ARRAY['servico'::text, 'peca'::text]))) AND ((oc2_tipo IS NULL) OR (oc2_tipo = ANY (ARRAY['servico'::text, 'peca'::text])))));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'frotas.manutencoes'::regclass and conname = 'man_valores_par2') then
    alter table frotas.manutencoes add constraint man_valores_par2 CHECK ((((oc2_valor IS NULL) OR (oc2_valor > (0)::numeric)) AND ((nf2_valor IS NULL) OR (nf2_valor > (0)::numeric)) AND (nf_iss_valor >= (0)::numeric) AND (nf2_iss_valor >= (0)::numeric)));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'frotas.parametros'::regclass and conname = 'par_iss_faixa') then
    alter table frotas.parametros add constraint par_iss_faixa CHECK (((iss_padrao_pct >= (0)::numeric) AND (iss_padrao_pct <= (20)::numeric)));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'hub.solicitacoes_acesso'::regclass and conname = 'solicitacoes_acesso_email_tamanho') then
    alter table hub.solicitacoes_acesso add constraint solicitacoes_acesso_email_tamanho CHECK ((length(email) <= 320));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'hub.solicitacoes_acesso'::regclass and conname = 'solicitacoes_acesso_justificativa_tamanho') then
    alter table hub.solicitacoes_acesso add constraint solicitacoes_acesso_justificativa_tamanho CHECK (((justificativa IS NULL) OR (length(justificativa) <= 2000)));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'hub.solicitacoes_acesso'::regclass and conname = 'solicitacoes_acesso_nome_tamanho') then
    alter table hub.solicitacoes_acesso add constraint solicitacoes_acesso_nome_tamanho CHECK ((length(nome) <= 200));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'hub.solicitacoes_acesso'::regclass and conname = 'solicitacoes_acesso_secretaria_tamanho') then
    alter table hub.solicitacoes_acesso add constraint solicitacoes_acesso_secretaria_tamanho CHECK (((secretaria_sugerida IS NULL) OR (length(secretaria_sugerida) <= 120)));
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'emendas.movimentos_financeiros'::regclass and conname = 'movimentos_financeiros_tipo_check' and pg_get_constraintdef(oid) like '%arredondamento_pagamento%') then
    alter table emendas.movimentos_financeiros drop constraint if exists movimentos_financeiros_tipo_check;
    alter table emendas.movimentos_financeiros add constraint movimentos_financeiros_tipo_check
      check (tipo in ('empenho', 'liquidacao', 'pagamento', 'anulacao', 'arredondamento_empenho', 'arredondamento_pagamento'));
  end if;
  -- a lista antiga de tipos não tinha "andamento": as duas juntas barrariam a exclusão justificada de um andamento
  if exists (select 1 from pg_constraint where conrelid = 'emendas.exclusoes_justificadas'::regclass and conname = 'exclusoes_justificadas_tipo_check') then
    alter table emendas.exclusoes_justificadas drop constraint exclusoes_justificadas_tipo_check;
  end if;
end
$regras$;

-- ------------------------------------------------------------------ políticas de acesso
do $politicas$
declare
  t text;
begin
  -- catálogos do Emendas: uma política de escrita por comando, no lugar da política única
  foreach t in array array['beneficiarios', 'exercicios', 'secretarias', 'unidades_orcamentarias', 'vereadores'] loop
    if not exists (select 1 from pg_policies where schemaname = 'emendas' and tablename = t and policyname = 'gestor_altera_' || t) then
      execute format('drop policy if exists %I on emendas.%I', case t when 'unidades_orcamentarias' then 'gestor_unidades' else 'gestor_' || t end, t);
      execute format('create policy %I on emendas.%I for insert to authenticated with check ((select emendas.eh_gestor()))', 'gestor_insere_' || t, t);
      execute format('create policy %I on emendas.%I for update to authenticated using ((select emendas.eh_gestor())) with check ((select emendas.eh_gestor()))', 'gestor_altera_' || t, t);
      execute format('create policy %I on emendas.%I for delete to authenticated using ((select emendas.eh_gestor()))', 'gestor_apaga_' || t, t);
    end if;
  end loop;

  -- pedido público de acesso: quem pede não preenche os campos da decisão
  if not exists (select 1 from pg_policies where schemaname = 'hub' and tablename = 'solicitacoes_acesso' and policyname = 'qualquer_um_solicita_acesso' and with_check like '%observacao_decisao%') then
    drop policy if exists qualquer_um_solicita_acesso on hub.solicitacoes_acesso;
    create policy qualquer_um_solicita_acesso on hub.solicitacoes_acesso for insert
      with check (status = 'pendente' and decidido_por is null and decidido_em is null and observacao_decisao is null);
  end if;
end
$politicas$;

-- ------------------------------------------------------------------ funções, como estão em produção
CREATE OR REPLACE FUNCTION emendas.bloquear_troca_dado_preenchido()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'emendas', 'public'
AS $function$
declare
  k text;
  antigo jsonb;
  novo jsonb;
begin
  if auth.uid() is null or emendas.eh_gestor() then
    return new;
  end if;

  if tg_table_name = 'execucao' then
    antigo := to_jsonb(old);
    novo := to_jsonb(new);
    for k in select jsonb_object_keys(antigo) loop
      continue when k in ('id', 'atualizado_em', 'atualizado_por');
      if antigo -> k is not null
         and antigo -> k <> 'null'::jsonb
         and antigo ->> k <> ''
         and (novo -> k) is distinct from (antigo -> k) then
        raise exception 'A alteração de "%" em dado já preenchido precisa da aprovação do gestor (envie como proposta).', k
          using errcode = '42501';
      end if;
    end loop;

  elsif tg_table_name = 'emenda_fases' then
    if old.situacao <> 'pendente'
       and (new.situacao, new.data, new.documento, new.observacao)
           is distinct from (old.situacao, old.data, old.documento, old.observacao) then
      raise exception 'A alteração de uma fase já preenchida precisa da aprovação do gestor (envie como proposta).'
        using errcode = '42501';
    end if;

  elsif tg_table_name = 'emenda_checklist' then
    if old.estado <> 'pendente' and new.estado is distinct from old.estado then
      raise exception 'A alteração de um documento já conferido precisa da aprovação do gestor (envie como proposta).'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION emendas.notificar_execucao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_e emendas.emendas;
  v_sec text;
  v_quem text;
  v_titulo text;
  v_dest uuid[];
begin
  if current_query() ilike '%importar%' then return null; end if;
  select * into v_e from emendas.emendas where id = new.emenda_id;
  if not found then return null; end if;
  select s.nome into v_sec from emendas.unidades_orcamentarias u join emendas.secretarias s on s.id = u.secretaria_id where u.id = v_e.unidade_id;
  select nome into v_quem from hub.usuarios where id = (select auth.uid());
  if tg_table_name = 'andamentos' then
    v_titulo := 'Emenda nº ' || v_e.numero || ': ' || coalesce((select nome from emendas.etapas where chave = new.etapa), new.etapa);
  elsif tg_table_name = 'impedimentos' then
    v_titulo := 'Emenda nº ' || v_e.numero || ': impedimento registrado';
  elsif tg_table_name = 'movimentos_financeiros' then
    if new.tipo not in ('empenho', 'pagamento')
       or exists (select 1 from emendas.andamentos a where a.emenda_id = new.emenda_id and a.criado_em = now()) then
      return null;
    end if;
    v_titulo := 'Emenda nº ' || v_e.numero || ': ' || case new.tipo when 'empenho' then 'empenho' else 'pagamento' end || ' registrado';
  else
    return null;
  end if;
  select coalesce(array_agg(distinct x), array[]::uuid[]) into v_dest from (
    select u.id as x from emendas.usuarios u join hub.usuarios h on h.id = u.id where u.ativo and h.ativo and u.perfil = 'gestor'
    union
    select h.id from hub.usuarios h where h.ativo and h.admin_hub
  ) d;
  perform hub.notificar(v_dest, 'emendas', tg_table_name, v_titulo,
                        coalesce(v_sec || ' · ', '') || v_e.objeto || coalesce(' · por ' || v_quem, ''),
                        '/emendas/' || v_e.id, v_e.id, (select auth.uid()));
  return null;
exception when others then
  raise warning '[emendas.notificar_execucao] %', sqlerrm;
  return null;
end;
$function$;

CREATE OR REPLACE FUNCTION frotas.avisar_pendencias()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  p frotas.parametros%rowtype;
  v_dest uuid[];
  v_total integer := 0;
  r record;
  v_dias integer;
  v_nivel text;
  v_inicio date;
  v_fim date;
  v_nomes text;
begin
  select * into p from frotas.parametros where id = 1;
  select coalesce(array_agg(u.id), array[]::uuid[]) into v_dest
    from frotas.usuarios u
    join hub.usuarios h on h.id = u.id
    where u.perfil = 'gestor' and h.ativo
      and exists (select 1 from hub.acessos_modulo a where a.usuario_id = u.id and a.modulo = 'frotas');
  if cardinality(v_dest) = 0 then
    return 0;
  end if;

  begin
    for r in
      select n.id, n.numero_nf, s.nome as secretaria,
             case when n.retornou_em is null then n.enviada_secretaria_em else n.retornou_em end as desde,
             (n.retornou_em is null) as com_secretaria
      from frotas.notas_combustivel n
      join frotas.secretarias s on s.id = n.secretaria_id
      where n.enviada_contabilidade_em is null and n.enviada_secretaria_em is not null
    loop
      v_dias := v_hoje - r.desde;
      v_nivel := case when v_dias >= p.dias_critico then 'critico' when v_dias >= p.dias_atencao then 'atencao' end;
      continue when v_nivel is null;
      v_total := v_total + hub.notificar(
        v_dest, 'frotas', case when r.com_secretaria then 'nf_parada' else 'nf_contabilidade' end,
        'NF ' || r.numero_nf || ' (' || r.secretaria || '): ' || v_dias || ' dias ' ||
          case when r.com_secretaria then 'sem a assinatura da secretaria' else 'no Frotas, a enviar à Contabilidade' end,
        case v_nivel when 'critico' then 'Prazo crítico (' || p.dias_critico || ' dias) ultrapassado.' else 'Passou de ' || p.dias_atencao || ' dias na mesma etapa.' end,
        '/frotas/combustivel?editar=' || r.id, r.id, null,
        'nf:' || r.id || ':' || case when r.com_secretaria then 's' else 'c' end || ':' || v_nivel);
    end loop;
  exception when others then
    raise warning 'frotas.avisar_pendencias (NFs): %', sqlerrm;
  end;

  begin
    for r in
      select m.id, s.nome as secretaria, coalesce(v.placa, v.modelo) as veiculo, m.servico,
        case
          when m.status_analise = 'a_analisar' then 'a_analisar'
          when m.status_analise <> 'liberado' then null
          when m.enviada_contabilidade_em is not null then null
          when m.nf_numero is not null then 'contabilidade'
          when m.oc_numero is not null then 'nf'
          else 'oc'
        end as etapa,
        case
          when m.status_analise = 'a_analisar' then m.orcamento_recebido_em
          when m.nf_numero is not null then m.nf_emissao
          when m.oc_numero is not null then coalesce(m.oc_emitida_em, m.analisado_em)
          else coalesce(m.analisado_em, m.orcamento_recebido_em)
        end as desde
      from frotas.manutencoes m
      join frotas.secretarias s on s.id = m.secretaria_id
      join frotas.veiculos v on v.id = m.veiculo_id
    loop
      continue when r.etapa is null;
      v_dias := v_hoje - r.desde;
      v_nivel := case when v_dias >= p.dias_critico then 'critico' when v_dias >= p.dias_atencao then 'atencao' end;
      continue when v_nivel is null;
      v_total := v_total + hub.notificar(
        v_dest, 'frotas', 'manutencao_parada',
        case r.etapa
          when 'a_analisar' then 'Orçamento de ' || r.veiculo || ' (' || r.secretaria || ') espera análise há ' || v_dias || ' dias'
          when 'oc' then r.veiculo || ' (' || r.secretaria || '): serviço liberado há ' || v_dias || ' dias, sem OC'
          when 'nf' then r.veiculo || ' (' || r.secretaria || '): ' || v_dias || ' dias sem a NF da oficina'
          else r.veiculo || ' (' || r.secretaria || '): NF emitida há ' || v_dias || ' dias, a enviar à Contabilidade'
        end,
        r.servico || case v_nivel when 'critico' then ' · prazo crítico ultrapassado.' else ' · passou do prazo de atenção.' end,
        '/frotas/manutencao?id=' || r.id, r.id, null,
        'man:' || r.id || ':' || r.etapa || ':' || v_nivel);
    end loop;
  exception when others then
    raise warning 'frotas.avisar_pendencias (manutenções): %', sqlerrm;
  end;

  begin
    if extract(day from v_hoje) <= 15 then
      v_inicio := (date_trunc('month', v_hoje) - interval '1 month')::date + 15;
      v_fim := date_trunc('month', v_hoje)::date - 1;
    else
      v_inicio := date_trunc('month', v_hoje)::date;
      v_fim := v_inicio + 14;
    end if;
    if v_hoje >= v_fim + 5 then
      select string_agg(s.nome, ', ' order by s.nome) into v_nomes
        from frotas.secretarias s
        where s.ativa and s.controla_combustivel
          and not exists (select 1 from frotas.notas_combustivel n where n.secretaria_id = s.id and n.periodo_inicio = v_inicio);
      if v_nomes is not null then
        v_total := v_total + hub.notificar(
          v_dest, 'frotas', 'quinzena_sem_nf',
          'Sem NF de combustível na quinzena de ' || to_char(v_inicio, 'DD/MM') || ' a ' || to_char(v_fim, 'DD/MM'),
          'Secretarias que ainda não mandaram: ' || v_nomes || '.',
          '/frotas/combustivel', null, null, 'quinzena:' || v_inicio);
      end if;
    end if;
  exception when others then
    raise warning 'frotas.avisar_pendencias (quinzena): %', sqlerrm;
  end;

  begin
    for r in
      select v.id, coalesce(v.placa, v.modelo) as veiculo, s.nome as secretaria, c.total, v.valor_referencia,
             c.total / v.valor_referencia * 100 as pct
      from (
        select m.veiculo_id, sum(coalesce(m.nf_valor, m.oc_valor, m.orcamento_valor)) as total
        from frotas.manutencoes m
        where m.status_analise = 'liberado'
          and coalesce(m.nf_emissao, m.oc_emitida_em, m.analisado_em, m.orcamento_recebido_em) >= (v_hoje - interval '12 months')::date
        group by m.veiculo_id
      ) c
      join frotas.veiculos v on v.id = c.veiculo_id
      join frotas.secretarias s on s.id = v.secretaria_id
      where v.vinculo <> 'alugado' and v.valor_referencia > 0
    loop
      v_nivel := case when r.pct >= p.pct_critico then 'critico' when r.pct >= p.pct_atencao then 'atencao' end;
      continue when v_nivel is null;
      v_total := v_total + hub.notificar(
        v_dest, 'frotas', 'custo_veiculo',
        r.veiculo || ' (' || r.secretaria || '): manutenção em ' || round(r.pct) || '% do valor do veículo',
        case v_nivel when 'critico' then 'Passou de ' || p.pct_critico || '%: avaliar baixa ou troca.' else 'Passou de ' || p.pct_atencao || '%: em atenção.' end,
        '/frotas/analise', r.id, null, 'custo:' || r.id || ':' || v_nivel);
    end loop;
  exception when others then
    raise warning 'frotas.avisar_pendencias (custo): %', sqlerrm;
  end;

  return v_total;
end;
$function$;

CREATE OR REPLACE FUNCTION imoveis.avisar_pendencias()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_mes date := date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date;
  p imoveis.parametros%rowtype;
  v_dest uuid[];
  v_total integer := 0;
  r record;
  v_dias integer;
  v_nivel text;
begin
  select * into p from imoveis.parametros where id = 1;
  select coalesce(array_agg(u.id), array[]::uuid[]) into v_dest
    from imoveis.usuarios u
    join hub.usuarios h on h.id = u.id
    where u.perfil = 'gestor' and h.ativo
      and exists (select 1 from hub.acessos_modulo a where a.usuario_id = u.id and a.modulo = 'imoveis');
  if cardinality(v_dest) = 0 then
    return 0;
  end if;

  begin
    for r in select i.id, i.nome, i.vigencia_fim from imoveis.imoveis i
             where i.situacao <> 'entregue' and i.vigencia_fim is not null and i.vigencia_fim - v_hoje <= p.dias_fim_contrato
    loop
      v_dias := r.vigencia_fim - v_hoje;
      v_nivel := case when v_dias < 0 then 'vencido' when v_dias <= 30 then 'critico' else 'atencao' end;
      v_total := v_total + hub.notificar(
        v_dest, 'imoveis', 'contrato',
        r.nome || ': ' || case when v_dias < 0 then 'contrato vencido há ' || (-v_dias) || ' dias' else 'contrato vence em ' || v_dias || ' dias' end,
        'Renovar o contrato ou iniciar a entrega do imóvel.',
        '/imoveis/imoveis/' || r.id, r.id, null, 'contrato:' || r.id || ':' || v_nivel);
    end loop;
  exception when others then
    raise warning 'imoveis.avisar_pendencias (contrato): %', sqlerrm;
  end;

  begin
    for r in
      select distinct on (u.id) u.id as unidade_id, u.tipo, u.numero, i.id as imovel_id, i.nome, c.referencia, c.valor
      from imoveis.entregas e
      join imoveis.imoveis i on i.id = e.id
      join imoveis.unidades u on u.imovel_id = i.id
      join imoveis.contas c on c.unidade_id = u.id
      where e.chaves_entregues_em is not null
        and c.referencia > date_trunc('month', e.chaves_entregues_em)::date
        and c.valor > 0
      order by u.id, c.referencia desc
    loop
      v_total := v_total + hub.notificar(
        v_dest, 'imoveis', 'ligacao_ativa',
        r.nome || ': ' || case r.tipo when 'agua' then 'água' else 'luz' end || ' ainda ligada após a entrega',
        'A conta de ' || to_char(r.referencia, 'MM/YYYY') || ' (R$ ' || to_char(r.valor, 'FM999G990D00') || ') continua chegando em ' || r.numero || '.',
        '/imoveis/imoveis/' || r.imovel_id || '?aba=entrega', r.imovel_id, null, 'ligacao:' || r.unidade_id || ':' || r.referencia);
    end loop;
  exception when others then
    raise warning 'imoveis.avisar_pendencias (ligacao): %', sqlerrm;
  end;

  begin
    for r in select i.id, i.nome, e.agua_desligada_em, e.luz_desligada_em from imoveis.entregas e join imoveis.imoveis i on i.id = e.id
             where e.chaves_entregues_em is not null and e.encerrado_em is null and (e.agua_desligada_em is null or e.luz_desligada_em is null)
    loop
      v_total := v_total + hub.notificar(
        v_dest, 'imoveis', 'desligamento',
        r.nome || ': chaves entregues sem desligamento confirmado',
        'Falta confirmar o desligamento de ' || case when r.agua_desligada_em is null and r.luz_desligada_em is null then 'água e luz' when r.agua_desligada_em is null then 'água' else 'luz' end || '.',
        '/imoveis/imoveis/' || r.id || '?aba=entrega', r.id, null,
        'desligamento:' || r.id || ':' || (r.agua_desligada_em is null)::text || (r.luz_desligada_em is null)::text);
    end loop;
  exception when others then
    raise warning 'imoveis.avisar_pendencias (desligamento): %', sqlerrm;
  end;

  begin
    if extract(day from v_hoje) >= p.dia_lancamento then
      for r in select u.id as unidade_id, u.tipo, u.numero, i.id as imovel_id, i.nome
               from imoveis.unidades u join imoveis.imoveis i on i.id = u.imovel_id
               where u.ativa and i.situacao = 'ativo'
                 and not exists (select 1 from imoveis.contas c where c.unidade_id = u.id and c.referencia >= v_mes)
      loop
        v_total := v_total + hub.notificar(
          v_dest, 'imoveis', 'sem_conta',
          r.nome || ': conta de ' || case r.tipo when 'agua' then 'água' else 'luz' end || ' do mês sem lançamento',
          'Nenhuma conta de ' || to_char(v_mes, 'MM/YYYY') || ' lançada para ' || r.numero || '.',
          '/imoveis/' || r.tipo, r.imovel_id, null, 'semconta:' || r.unidade_id || ':' || v_mes);
      end loop;
    end if;
  exception when others then
    raise warning 'imoveis.avisar_pendencias (sem_conta): %', sqlerrm;
  end;

  begin
    for r in select c.id, c.referencia, c.vencimento, c.valor, u.tipo, u.numero, i.id as imovel_id, i.nome
             from imoveis.contas c join imoveis.unidades u on u.id = c.unidade_id join imoveis.imoveis i on i.id = u.imovel_id
             where c.pago_em is null and c.vencimento is not null and v_hoje - c.vencimento > p.dias_atraso
    loop
      v_total := v_total + hub.notificar(
        v_dest, 'imoveis', 'atraso',
        r.nome || ': conta de ' || case r.tipo when 'agua' then 'água' else 'luz' end || ' em atraso',
        to_char(r.referencia, 'MM/YYYY') || ' (R$ ' || to_char(r.valor, 'FM999G990D00') || ') venceu em ' || to_char(r.vencimento, 'DD/MM/YYYY') || '.',
        '/imoveis/vencimentos', r.imovel_id, null, 'atraso:' || r.id);
    end loop;
  exception when others then
    raise warning 'imoveis.avisar_pendencias (atraso): %', sqlerrm;
  end;

  begin
    for r in
      select ult.unidade_id, ult.referencia, ult.consumo, u.tipo, u.numero, i.id as imovel_id, i.nome, m.media
      from (select distinct on (c.unidade_id) c.unidade_id, c.referencia, c.consumo
              from imoveis.contas c where c.referencia <= v_mes and c.consumo is not null
              order by c.unidade_id, c.referencia desc) ult
      join imoveis.unidades u on u.id = ult.unidade_id and u.ativa
      join imoveis.imoveis i on i.id = u.imovel_id and i.situacao = 'ativo'
      cross join lateral (
        select avg(x.consumo) as media, count(*) as n
          from (select c2.consumo from imoveis.contas c2
                 where c2.unidade_id = ult.unidade_id and c2.referencia < ult.referencia and c2.consumo > 0
                 order by c2.referencia desc limit p.meses_media) x
      ) m
      where m.n >= 3 and ult.consumo > m.media * (1 + p.pct_acima / 100)
    loop
      v_total := v_total + hub.notificar(
        v_dest, 'imoveis', 'consumo',
        r.nome || ': consumo de ' || case r.tipo when 'agua' then 'água' else 'luz' end || ' acima do padrão',
        to_char(r.referencia, 'MM/YYYY') || ': +' || round((r.consumo / r.media - 1) * 100) || '% sobre a média dos meses anteriores.',
        '/imoveis/imoveis/' || r.imovel_id || '?aba=contas', r.imovel_id, null, 'consumo:' || r.unidade_id || ':' || r.referencia);
    end loop;
  exception when others then
    raise warning 'imoveis.avisar_pendencias (consumo): %', sqlerrm;
  end;

  return v_total;
end
$function$;

CREATE OR REPLACE FUNCTION imoveis.avisar_valores()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_mes date := date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date;
  p imoveis.parametros%rowtype;
  v_dest uuid[];
  v_total integer := 0;
  r record;
begin
  select * into p from imoveis.parametros where id = 1;
  select coalesce(array_agg(u.id), array[]::uuid[]) into v_dest
    from imoveis.usuarios u
    join hub.usuarios h on h.id = u.id
    where u.perfil = 'gestor' and h.ativo
      and exists (select 1 from hub.acessos_modulo a where a.usuario_id = u.id and a.modulo = 'imoveis');
  if cardinality(v_dest) = 0 then
    return 0;
  end if;

  -- Valor da conta acima do padrão, para contas SEM consumo informado (planilhas de controle trazem só o valor em reais).
  begin
    for r in
      select ult.unidade_id, ult.referencia, ult.valor, u.tipo, i.id as imovel_id, i.nome, m.media
      from (select distinct on (c.unidade_id) c.unidade_id, c.referencia, c.valor
              from imoveis.contas c where c.referencia <= v_mes and c.consumo is null
              order by c.unidade_id, c.referencia desc) ult
      join imoveis.unidades u on u.id = ult.unidade_id and u.ativa
      join imoveis.imoveis i on i.id = u.imovel_id and i.situacao = 'ativo'
      cross join lateral (
        select avg(x.valor) as media, count(*) as n
          from (select c2.valor from imoveis.contas c2
                 where c2.unidade_id = ult.unidade_id and c2.referencia < ult.referencia and c2.valor > 0
                 order by c2.referencia desc limit p.meses_media) x
      ) m
      where m.n >= 3 and ult.valor > m.media * (1 + p.pct_acima / 100)
    loop
      v_total := v_total + hub.notificar(
        v_dest, 'imoveis', 'valor',
        r.nome || ': valor da conta de ' || case r.tipo when 'agua' then 'água' else 'luz' end || ' acima do padrão',
        to_char(r.referencia, 'MM/YYYY') || ': R$ ' || to_char(r.valor, 'FM999G990D00') || ', +' || round((r.valor / r.media - 1) * 100) || '% sobre a média dos meses anteriores.',
        '/imoveis/imoveis/' || r.imovel_id || '?aba=contas', r.imovel_id, null, 'valor:' || r.unidade_id || ':' || r.referencia);
    end loop;
  exception when others then
    raise warning 'imoveis.avisar_valores: %', sqlerrm;
  end;

  return v_total;
end
$function$;

revoke all on function imoveis.avisar_valores() from public, anon, authenticated;
revoke all on function imoveis.avisar_pendencias() from public, anon, authenticated;
revoke all on function frotas.avisar_pendencias() from public, anon, authenticated;
revoke all on function emendas.notificar_execucao() from public, anon, authenticated;

-- por higiene: função de gatilho não precisa ser chamável pela API
revoke all on function emendas.anotacao_ciencia_hora() from public, anon;
