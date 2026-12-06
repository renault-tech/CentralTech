# Atualização das Emendas pela planilha do IPM — posição de 06/12/2026

Fonte única: `Emendas_Impositivas_2026_Situacao_das_Dotacoes_06-12-2026.xlsx` (Atende.Net IPM, posição de 06/12/2026, 16h55).
Comparadas as 215 emendas de 2026 (valor, dotação, natureza, empenhado e pago) e os 255 empenhos da aba "Empenhos e pagamentos", um a um (número, valor atual e data).

## Resultado

| | Antes | Depois | Planilha do IPM |
|---|---|---|---|
| Valor das emendas | R$ 5.157.490,05 | R$ 5.157.490,05 | R$ 5.157.490,05 |
| Empenhado | R$ 3.247.624,56 | **R$ 3.249.604,19** | R$ 3.249.604,19 |
| Pago | R$ 2.311.624,34 | **R$ 2.298.149,34** | R$ 2.298.149,34 |
| Emendas divergentes | 2 (58 e 81) | **0** | — |

As 215 emendas agora batem ao centavo com a planilha em valor, empenhado e pago.

## O que foi alterado (2 emendas)

### Emenda 81 — 2 empenhos novos (+ R$ 1.979,63 de empenhado)
| Empenho | Data | Credor | Valor | Situação no IPM |
|---|---|---|---|---|
| 12758/2026 | 23/11/2026 | Soueco Tecidos Ecológicos Ltda | R$ 1.711,68 | Não liquidado |
| 12764/2026 | 23/11/2026 | L E G Panificação Ltda | R$ 267,95 | Não liquidado |

Empenhado da emenda: R$ 28.000,62 → R$ 29.974,25 (valor da emenda R$ 30.000,00). Pago sem mudança (R$ 12.817,81).

### Emenda 58 — pagamento retirado e data do empenho corrigida (− R$ 13.475,00 de pago)
- No IPM o empenho 12745/2026 (Inova Comércio e Soluções Ltda, R$ 13.475,00, de 23/11/2026) está **"Não liquidado"**, com pago R$ 0,00.
- Na plataforma havia dois pagamentos lançados à mão em 03/12/2026 (R$ 10.000,00 e R$ 3.475,00). Foram **excluídos**, com o registro guardado em "exclusões justificadas" (motivo: conforme IPM de 06/12/2026).
- A parte de R$ 3.475,00 do empenho estava com data 03/12/2026; corrigida para **23/11/2026** (data do empenho no IPM).
- Etapa: **Paga → Empenhada** (andamento "Ajuste conforme IPM", 06/12/2026).
- Empenhado continua R$ 13.475,00 (acima do valor da emenda, R$ 10.000,00), com a fonte do excesso já registrada (fonte 1362).

## Conferido e sem alteração
- **Emenda 96, empenho 6014/2026** (Unit Construtora): no IPM aparece com valor atual zero (anulado). Não existe na plataforma e não muda nenhum valor; nada lançado.
- **Emenda 12, empenho 5302/2026**: a data na plataforma confere (29/04/2026); o lançamento de 14/09 que aparece no histórico já está anulado.
- **Dotação e nome da dotação**: as 215 conferem com a planilha.
- **Natureza da emenda 28**: o IPM mostra 3.3.90.14 (diárias) com nome "material de consumo"; a plataforma mantém 3.3.90.30, como já decidido (a resolver com a Contabilidade).
- **Liquidação**: o IPM traz liquidado R$ 2.463.858,80; a plataforma não controla liquidação (decisão anterior), então nada foi lançado.
- **Datas dos pagamentos**: a planilha não traz data nem número da ordem de pagamento; os pagamentos sem data continuam assim.

## Como foi feito
Comparação automática de todas as linhas; alterações testadas antes numa transação desfeita (resultado idêntico ao da planilha) e só então gravadas em produção. Lançamentos com a observação "Conforme IPM (posição 06/12/2026)".
