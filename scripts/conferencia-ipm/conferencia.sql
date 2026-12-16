-- Conferência IPM x plataforma (modelo; os dados entram por gerar_conferencia.py).
-- SÓ LEITURA. Cada linha = uma divergência ou um registro para conferência.
with
-- Dados da planilha em texto compacto: linhas separadas por "~", campos por "|".
ipm as (
  select split_part(l, '|', 1)::int em, split_part(l, '|', 2) num, split_part(l, '|', 3)::date data,
         split_part(l, '|', 4)::numeric valor, split_part(l, '|', 5)::numeric liq, split_part(l, '|', 6)::numeric pago,
         split_part(l, '|', 7) ficha, nullif(split_part(l, '|', 8), '') proc, nullif(split_part(l, '|', 9), '') instr,
         '' credor
  from regexp_split_to_table($ipm$/*IPM_EMPENHOS*/$ipm$, '~') l
),
dot as (
  select split_part(l, '|', 1)::int em, split_part(l, '|', 2)::numeric valor, split_part(l, '|', 3) ficha,
         split_part(l, '|', 4) natureza, split_part(l, '|', 5) dotacao
  from regexp_split_to_table($dot$/*IPM_DOTACOES*/$dot$, '~') l
),
dec(chave, decisao) as (values
/*DECISOES*/
),
em as (
  select e.id, e.numero, e.valor, e.ficha, e.natureza_despesa, e.etapa, e.situacao,
         x.processo_licitatorio, x.numero_termo, x.instrumento
  from emendas.emendas e left join emendas.execucao x on x.id = e.id
  where e.ano = /*ANO*/2026
),
mov as (
  select em.numero em, m.tipo, nullif(split_part(m.numero, '/', 1), '') num, m.data, m.valor, m.criado_em
  from emendas.movimentos_financeiros m join em on em.id = m.emenda_id
),
-- empenho da plataforma por NÚMERO (todas as linhas, não só a da emenda esperada)
pemp as (
  select num,
         array_agg(distinct em order by em) ems,
         sum(case when tipo = 'empenho' then valor else -valor end) liquido,
         array_agg(data) filter (where tipo = 'empenho') datas_empenho,
         count(*) linhas,
         string_agg(tipo || ' ' || coalesce(to_char(data, 'DD/MM/YYYY'), 's/ data') || ' R$ ' || valor, '; ' order by criado_em) historico
  from mov where tipo in ('empenho', 'anulacao') and num ~ '^[0-9]+$' group by num
),
-- pagamentos lançados com o nº do EMPENHO (os de ordem bancária não entram aqui)
ppag_num as (
  select num, sum(valor) pago from mov where tipo = 'pagamento' and num ~ '^[0-9]+$' group by num
),
tot_ipm as (select em, sum(valor) emp, sum(pago) pago from ipm group by em),
tot_plat as (
  select em.numero em,
         coalesce(sum(case when m.tipo = 'empenho' then m.valor when m.tipo = 'anulacao' then -m.valor end), 0) emp,
         coalesce(sum(case when m.tipo = 'pagamento' then m.valor end), 0) pago
  from em left join mov m on m.em = em.numero group by em.numero
),
proc_ipm as (
  select em, array_agg(distinct p::int order by p::int) procs
  from ipm, regexp_split_to_table(coalesce(proc, ''), '\s*;\s*') p where p ~ '^[0-9]+$' group by em
),
proc_plat as (
  select numero em, array_agg(distinct p::int order by p::int) procs
  from em, regexp_split_to_table(coalesce(processo_licitatorio, ''), '\s*;\s*') p where p ~ '^[0-9]+$' group by numero
),
termo_ipm as (select em, string_agg(distinct instr, ', ') termo from ipm where instr is not null group by em),
r as (
  -- 1. empenho do IPM que não existe na plataforma
  select 'erro' sev, 'empenho_falta' cat, i.em, i.num ref, i.valor::text ipm, null::text plat,
         'data ' || to_char(i.data, 'DD/MM/YYYY') || ' · ' || i.credor || ' · ficha ' || i.ficha obs,
         'empenho_falta:' || i.num chave
  from ipm i left join pemp p on p.num = i.num where p.num is null
  union all
  -- 2. empenho existe, mas em outra emenda (ou em mais de uma)
  select 'erro', 'empenho_em_outra_emenda', i.em, i.num, i.em::text, array_to_string(p.ems, ','), p.historico, 'empenho_outra:' || i.num
  from ipm i join pemp p on p.num = i.num where p.ems <> array[i.em]
  union all
  -- 3. valor atual do empenho diferente
  select 'erro', 'empenho_valor', i.em, i.num, i.valor::text, p.liquido::text, p.historico, 'empenho_valor:' || i.num
  from ipm i join pemp p on p.num = i.num where p.liquido <> i.valor
  union all
  -- 4. a data do empenho no IPM não aparece em nenhuma linha de empenho da plataforma
  select 'erro', 'empenho_data', i.em, i.num, to_char(i.data, 'DD/MM/YYYY'), null, p.historico, 'empenho_data:' || i.num
  from ipm i join pemp p on p.num = i.num where not (i.data = any (p.datas_empenho))
  union all
  -- 5. empenho com mais de uma linha (emissão + anulação + reemissão): conferir o histórico
  select 'info', 'empenho_com_correcoes', i.em, i.num, i.valor::text, p.liquido::text, p.historico, 'empenho_correcoes:' || i.num
  from ipm i join pemp p on p.num = i.num where p.linhas > 1
  union all
  -- 6. empenho só na plataforma
  select 'erro', 'empenho_so_plataforma', p.ems[1], p.num, null, p.liquido::text, p.historico, 'empenho_so_plataforma:' || p.num
  from pemp p left join ipm i on i.num = p.num where i.num is null and p.liquido <> 0
  union all
  -- 7. pago lançado pelo nº do empenho acima do pago do IPM
  select 'atencao', 'pago_por_empenho_acima', i.em, i.num, i.pago::text, pp.pago::text,
         'o pagamento lançado com este nº cobre mais de um empenho; o total da emenda é conferido em pago_da_emenda', 'pago_empenho:' || i.num
  from ipm i join ppag_num pp on pp.num = i.num where pp.pago > i.pago
  union all
  -- 8. totais por emenda
  select case when coalesce(ti.emp, 0) <> tp.emp then 'erro' end, 'empenhado_da_emenda', tp.em, null, coalesce(ti.emp, 0)::text, tp.emp::text, null, 'empenhado:' || tp.em
  from tot_plat tp left join tot_ipm ti on ti.em = tp.em where coalesce(ti.emp, 0) <> tp.emp
  union all
  select 'erro', 'pago_da_emenda', tp.em, null, coalesce(ti.pago, 0)::text, tp.pago::text,
         case when tp.pago > coalesce(ti.pago, 0) then 'plataforma ACIMA do IPM' else 'falta lançar pagamento' end, 'pago:' || tp.em
  from tot_plat tp left join tot_ipm ti on ti.em = tp.em where coalesce(ti.pago, 0) <> tp.pago
  union all
  -- 9. cadastro da emenda x aba "Por dotação"
  select 'erro', 'valor_da_emenda', d.em, null, d.valor::text, em.valor::text, null, 'valor:' || d.em
  from dot d join em on em.numero = d.em where em.valor <> d.valor
  union all
  select 'erro', 'emenda_nao_encontrada', d.em, null, d.dotacao, null, null, 'emenda:' || d.em
  from dot d left join em on em.numero = d.em where em.id is null
  union all
  -- (emendas.ficha guarda o código da dotação, ex.: "2.087.0201 - EP02 - ...", e não o nº da ficha do IPM)
  select 'atencao', 'dotacao', d.em, null, d.dotacao, em.ficha, null, 'dotacao:' || d.em
  from dot d join em on em.numero = d.em where split_part(coalesce(em.ficha, ''), ' ', 1) <> d.dotacao
  union all
  select 'atencao', 'natureza', d.em, null, d.natureza, em.natureza_despesa, null, 'natureza:' || d.em
  from dot d join em on em.numero = d.em
  where regexp_replace(coalesce(em.natureza_despesa, ''), '[^0-9]', '', 'g') not like regexp_replace(d.natureza, '[^0-9]', '', 'g') || '%'
  union all
  -- 10. empenho lançado numa ficha diferente da ficha da emenda
  select 'atencao', 'ficha_do_empenho', i.em, i.num, i.ficha, d.ficha, null, 'ficha_empenho:' || i.ficha
  from ipm i join dot d on d.em = i.em where i.ficha <> d.ficha
  union all
  -- 11. processo licitatório (conjunto do IPM x conjunto da plataforma)
  select case when pp.procs is null then 'erro' when pp.procs <@ pi.procs then 'erro' else 'atencao' end,
         case when pp.procs is null then 'processo_vazio' when pp.procs <@ pi.procs then 'processo_incompleto' else 'processo_diferente' end,
         pi.em, null, array_to_string(pi.procs, '; '), array_to_string(pp.procs, '; '), null, 'processo:' || pi.em
  from proc_ipm pi left join proc_plat pp on pp.em = pi.em where pp.procs is distinct from pi.procs
  union all
  -- 12. nº do termo / instrumento
  select 'atencao', 'termo', t.em, null, t.termo, em.numero_termo, em.instrumento, 'termo:' || t.em
  from termo_ipm t join em on em.numero = t.em
  where regexp_replace(coalesce(em.numero_termo, ''), '^0+', '') <> regexp_replace(t.termo, '^0+', '')
  union all
  -- 13. empenhado acima do valor: precisa da fonte do excesso na conciliação
  select case when c.excesso_fonte is null then 'erro' else 'info' end, 'excesso', tp.em, null, em.valor::text, tp.emp::text,
         coalesce('fonte do excesso: ' || c.excesso_fonte || ' · ' || coalesce(c.excesso_documento, ''), 'SEM fonte do excesso registrada'), 'excesso:' || tp.em
  from tot_plat tp join em on em.numero = tp.em left join emendas.conciliacoes c on c.id = em.id where tp.emp > em.valor
  union all
  -- 14. saldo registrado que não bate mais com valor - empenhado
  select 'erro', 'saldo_registrado_desatualizado', tp.em, null, (em.valor - tp.emp)::text, c.saldo_valor::text, null, 'saldo:' || tp.em
  from emendas.conciliacoes c join em on em.id = c.id join tot_plat tp on tp.em = em.numero
  where c.saldo_valor is not null and c.saldo_valor <> em.valor - tp.emp
)
select coalesce(case when dec.chave is not null then 'aceito' end, r.sev) severidade, r.cat categoria, r.em emenda, r.ref,
       r.ipm, r.plat plataforma, coalesce(dec.decisao, r.obs) observacao
from r left join dec on dec.chave = r.chave
where r.sev is not null
union all
select 'resumo', 'totais', null, null,
       (select sum(valor) from ipm)::text || ' empenhado / ' || (select sum(pago) from ipm)::text || ' pago',
       (select sum(emp) from tot_plat)::text || ' empenhado / ' || (select sum(pago) from tot_plat)::text || ' pago',
       (select count(*) from ipm)::text || ' empenhos no IPM · ' || (select count(*) from dot)::text || ' dotações'
order by 1, 2, 3, 4;
