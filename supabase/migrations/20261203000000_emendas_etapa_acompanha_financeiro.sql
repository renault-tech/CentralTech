-- A etapa da emenda (cache do último andamento) fica sempre alinhada aos lançamentos financeiros, qualquer que seja a origem
-- do lançamento (tela, importação, SQL). Mesma regra de lib/emendas/etapa-financeira.ts: empenho cobrindo o valor = Empenhada;
-- pago cobrindo o empenhado = Paga. Só avança, nunca recua; erro aqui nunca desfaz o lançamento (vira WARNING).
create or replace function emendas.sincronizar_etapa_financeira(p_emenda uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_valor numeric; v_etapa text; v_sit text; v_mod text;
  v_emp numeric; v_pag numeric; v_alvo text; v_ord_atual int; v_ord_alvo int;
  v_termo boolean; v_proc boolean;
begin
  select e.valor, e.etapa, e.situacao, v.modalidade into v_valor, v_etapa, v_sit, v_mod
    from emendas.emendas e join emendas.v_emendas v on v.id = e.id where e.id = p_emenda;
  if v_valor is null or v_sit is distinct from 'normal' then return; end if;
  select coalesce(sum(valor) filter (where tipo = 'empenho'), 0) - coalesce(sum(valor) filter (where tipo = 'anulacao'), 0),
         coalesce(sum(valor) filter (where tipo = 'pagamento'), 0)
    into v_emp, v_pag from emendas.movimentos_financeiros where emenda_id = p_emenda;
  select coalesce(btrim(x.numero_termo), '') <> '', x.processo_id is not null into v_termo, v_proc
    from emendas.execucao x where x.id = p_emenda;
  if v_pag > 0 and v_emp > 0 and v_pag >= v_emp - 0.005 then v_alvo := 'paga';
  elsif v_emp > 0 and v_emp + 0.005 >= v_valor then v_alvo := 'empenhada';
  elsif v_mod = 'repasse' and coalesce(v_termo, false) then v_alvo := 'termo_parceria';
  elsif v_mod = 'direta' and coalesce(v_proc, false) then v_alvo := 'processo_compra';
  else return; end if;
  select ordem into v_ord_atual from emendas.fluxo_etapas where modalidade = v_mod and chave = v_etapa;
  select ordem into v_ord_alvo from emendas.fluxo_etapas where modalidade = v_mod and chave = v_alvo;
  if v_ord_alvo is null or v_ord_atual is null or v_ord_atual >= v_ord_alvo then return; end if;
  insert into emendas.andamentos (emenda_id, etapa, data, observacao, usuario_nome)
    values (p_emenda, v_alvo, current_date,
            case v_alvo when 'paga' then 'Pagamento total lançado (etapa ajustada automaticamente).'
                        when 'empenhada' then 'Empenho total lançado (etapa ajustada automaticamente).'
                        when 'termo_parceria' then 'Termo de parceria informado (etapa ajustada automaticamente).'
                        else 'Processo do Compras vinculado (etapa ajustada automaticamente).' end,
            'Automático (dados da emenda)');
  update emendas.emendas set etapa = v_alvo where id = p_emenda and etapa is distinct from v_alvo;
exception when others then
  raise warning 'sincronizar_etapa_financeira: %', sqlerrm;
end;
$function$;

create or replace function emendas.trg_sincronizar_etapa()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  perform emendas.sincronizar_etapa_financeira(coalesce(new.emenda_id, old.emenda_id));
  return null;
end;
$function$;

revoke all on function emendas.sincronizar_etapa_financeira(uuid) from public, anon, authenticated;
revoke all on function emendas.trg_sincronizar_etapa() from public, anon, authenticated;

create or replace trigger zz_sincronizar_etapa
  after insert or update or delete on emendas.movimentos_financeiros
  for each row execute function emendas.trg_sincronizar_etapa();

create or replace function emendas.trg_sincronizar_etapa_execucao()
returns trigger language plpgsql security definer set search_path to ''
as $function$ begin perform emendas.sincronizar_etapa_financeira(new.id); return null; end; $function$;
revoke all on function emendas.trg_sincronizar_etapa_execucao() from public, anon, authenticated;
create or replace trigger zz_sincronizar_etapa_execucao
  after insert or update of numero_termo, processo_id on emendas.execucao
  for each row execute function emendas.trg_sincronizar_etapa_execucao();
