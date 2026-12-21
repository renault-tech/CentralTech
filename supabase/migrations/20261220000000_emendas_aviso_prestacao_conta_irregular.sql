-- Aviso do prazo da prestação de contas: todas as parcerias de repasse recebem; as de conta irregular (prestação reforçada,
-- repasse já pago em conta fora de banco público) ganham o destaque de que os extratos integrais são exigidos nesta fase.
-- Só troca o texto do aviso; a regra de quem recebe e de quando avisar é a mesma. Se o MCP expirar (limite de 60 s em
-- `create or replace function`), rodar no SQL Editor do painel; o arquivo é reexecutável.
create or replace function emendas.avisar_prazos_parcerias() returns integer
language plpgsql security definer set search_path to '' as $$
declare
  c emendas.config_avisos%rowtype;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_dest uuid[];
  v_total integer := 0;
  r record;
begin
  select * into c from emendas.config_avisos where id = 1;
  select coalesce(array_agg(u.id), array[]::uuid[]) into v_dest
    from emendas.usuarios u join hub.usuarios h on h.id = u.id
    where u.perfil = 'gestor' and h.ativo
      and exists (select 1 from hub.acessos_modulo a where a.usuario_id = u.id and a.modulo = 'emendas');
  if cardinality(v_dest) = 0 then return 0; end if;

  if c.avisar_inicio then
    begin
      for r in
        select e.id, e.ano, e.numero, coalesce(x.vigencia_inicio, x.inicio_previsto) as inicio
          from emendas.emendas e join emendas.execucao x on x.id = e.id
         where e.tipo_execucao in ('osc','ente') and e.situacao is distinct from 'cancelada'
           and coalesce(x.vigencia_inicio, x.inicio_previsto) between v_hoje and v_hoje + c.dias_antecedencia
      loop
        v_total := v_total + hub.notificar(v_dest, 'emendas', 'prazo_inicio',
          'Emenda ' || r.numero || '/' || r.ano || ': execução e monitoramento começa em ' || (r.inicio - v_hoje) || ' dia(s)',
          'Início previsto em ' || to_char(r.inicio, 'DD/MM/YYYY') || '. Abra a emenda na aba Parceria.',
          '/emendas/' || r.id, r.id, null, 'prazo-inicio:' || r.id || ':' || r.inicio);
      end loop;
    exception when others then
      raise warning 'emendas.avisar_prazos_parcerias (início): %', sqlerrm;
    end;
  end if;

  if c.avisar_prestacao then
    begin
      for r in
        select e.id, e.ano, e.numero, coalesce(x.vigencia_fim, x.termino_previsto) + 90 as prazo,
               (a.conta_irregular_em is not null) as irregular
          from emendas.emendas e join emendas.execucao x on x.id = e.id
          left join emendas.acompanhamentos a on a.id = e.id
         where e.tipo_execucao in ('osc','ente') and e.situacao is distinct from 'cancelada'
           and coalesce(x.vigencia_fim, x.termino_previsto) is not null
           and coalesce(a.prestacao_situacao, 'pendente') = 'pendente'
           and coalesce(x.vigencia_fim, x.termino_previsto) + 90 between v_hoje and v_hoje + c.dias_antecedencia
      loop
        v_total := v_total + hub.notificar(v_dest, 'emendas', 'prazo_prestacao',
          'Emenda ' || r.numero || '/' || r.ano || ': prazo da prestação de contas em ' || (r.prazo - v_hoje) || ' dia(s)'
            || case when r.irregular then ' · conta irregular: exigir extratos integrais' else '' end,
          'Último dia para a entidade entregar: ' || to_char(r.prazo, 'DD/MM/YYYY') || '. Abra a emenda na aba Parceria.'
            || case when r.irregular then ' Atenção: o repasse foi pago em conta fora de banco público. Nesta fase exija os extratos bancários integrais (do primeiro crédito até zerar a conta) e glose o que não tiver nexo comprovado.' else '' end,
          '/emendas/' || r.id, r.id, null, 'prazo-prestacao:' || r.id || ':' || r.prazo);
      end loop;
    exception when others then
      raise warning 'emendas.avisar_prazos_parcerias (prestação): %', sqlerrm;
    end;
  end if;
  return v_total;
end
$$;
revoke all on function emendas.avisar_prazos_parcerias() from public, anon, authenticated;
