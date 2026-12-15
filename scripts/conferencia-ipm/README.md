# Conferência da planilha do IPM com a plataforma (Emendas)

Toda planilha nova do IPM ("Situação das Dotações" / "Processos Licitatórios dos
Empenhos") passa por esta conferência **antes** de qualquer gravação e **de novo
depois**. Nada de conferir por amostra, por nota do `CLAUDE.md` ou de memória.

```bash
python3 -I scripts/conferencia-ipm/gerar_conferencia.py PLANILHA.xlsx > /tmp/conferencia.sql
```

Depois rode o SQL gerado no projeto `nfijlzndlioefayctbsh` (MCP `execute_sql` ou
SQL Editor). Ele **só lê**.

O script para com erro se a leitura não bater com a linha de total ou com a aba
Resumo. Também para se houver empenho repetido ou linha sem número da emenda.

## O que é conferido

| Categoria | O que compara |
|---|---|
| `empenho_falta` / `empenho_so_plataforma` | número do empenho, em **todas** as emendas |
| `empenho_em_outra_emenda` | empenho lançado numa emenda diferente da do IPM |
| `empenho_valor` | valor atual do IPM × (empenhos − anulações) da plataforma |
| `empenho_data` | a data do IPM precisa existir entre as linhas de empenho daquele número |
| `empenho_com_correcoes` (info) | todo empenho com mais de uma linha, com o histórico completo |
| `empenhado_da_emenda` / `pago_da_emenda` | totais por emenda |
| `pago_por_empenho_acima` | pagamento lançado com o nº do empenho acima do pago do IPM |
| `valor_da_emenda`, `dotacao`, `natureza` | cadastro × aba "Por dotação" |
| `ficha_do_empenho` | empenho numa ficha diferente da ficha da emenda |
| `processo_*` | conjunto de processos licitatórios do IPM × plataforma |
| `termo` | nº do termo / instrumento citado no histórico do empenho |
| `excesso` | empenhado acima do valor: exige a fonte do excesso na conciliação |
| `saldo_registrado_desatualizado` | saldo da conciliação ≠ valor − empenhado |

## Decisões (`decisoes.json`)

Uma divergência que o dono decidiu manter entra em `decisoes.json`, com a chave
mostrada na conferência (ex.: `termo:16`). A conferência **não esconde** essas
linhas: mostra cada uma como `aceito`, com o texto da decisão. Toda decisão nova
entra nesse arquivo no mesmo commit em que for aplicada.
