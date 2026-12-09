-- Uma fonte só: a view que todas as telas leem passa a trazer a situação de encerramento e o saldo registrado na conciliação.
-- Antes, cada tela calculava "sem empenhar"/"a pagar" só com valor, empenhado e pago, e o Resumo mandava "fechar o empenho" de emenda
-- já encerrada com o saldo registrado (caso da emenda 81). Colunas novas só no fim (a view existente não muda).
create or replace view emendas.v_emendas with (security_invoker = true) as
 SELECT e.id, e.ano, e.numero, e.numero_vereador, e.objeto, e.descricao, e.valor, e.saude, e.modalidade, e.etapa, e.situacao,
    e.etapa_atualizada_em, e.criado_em, e.atualizado_em, e.funcional_programatica, e.natureza_despesa, e.dotacao_texto, e.ficha,
    e.vereador_id, v.numero AS vereador_numero, v.nome AS vereador_nome, e.beneficiario_id, b.nome AS beneficiario_nome,
    b.cnpj AS beneficiario_cnpj, e.unidade_id, u.codigo AS unidade_codigo, u.nome AS unidade_nome, u.secretaria_id,
    s.nome AS secretaria_nome, COALESCE(m.empenhado, 0::numeric) AS empenhado, COALESCE(m.liquidado, 0::numeric) AS liquidado,
    COALESCE(m.pago, 0::numeric) AS pago, m.ultimo_pagamento,
    (EXISTS ( SELECT 1 FROM emendas.remanejamentos r WHERE r.emenda_id = e.id)) AS remanejada,
    ( SELECT count(*) AS count FROM emendas.impedimentos i WHERE i.emenda_id = e.id AND i.resolvido_em IS NULL) AS impedimentos_abertos,
    e.tipo_execucao, b.categoria AS beneficiario_categoria,
    enc.situacao AS situacao_encerramento,
    CASE WHEN con.saldo_registrado_em IS NOT NULL THEN con.saldo_valor ELSE NULL::numeric END AS saldo_registrado,
    (con.anulacao_solicitada_em IS NOT NULL) AS anulacao_solicitada
   FROM emendas.emendas e
     JOIN emendas.vereadores v ON v.id = e.vereador_id
     JOIN emendas.unidades_orcamentarias u ON u.id = e.unidade_id
     JOIN emendas.secretarias s ON s.id = u.secretaria_id
     LEFT JOIN emendas.beneficiarios b ON b.id = e.beneficiario_id
     LEFT JOIN emendas.encerramentos enc ON enc.id = e.id
     LEFT JOIN emendas.conciliacoes con ON con.id = e.id
     LEFT JOIN LATERAL ( SELECT sum(mf.valor) FILTER (WHERE mf.tipo = 'empenho'::text) - COALESCE(sum(mf.valor) FILTER (WHERE mf.tipo = 'anulacao'::text), 0::numeric) AS empenhado,
            sum(mf.valor) FILTER (WHERE mf.tipo = 'liquidacao'::text) AS liquidado,
            sum(mf.valor) FILTER (WHERE mf.tipo = 'pagamento'::text) AS pago,
            max(mf.data) FILTER (WHERE mf.tipo = 'pagamento'::text) AS ultimo_pagamento
           FROM emendas.movimentos_financeiros mf
          WHERE mf.emenda_id = e.id) m ON true;
