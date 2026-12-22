#!/usr/bin/env python3
"""Conferência completa: planilha do IPM ("Situação das Dotações / Processos
Licitatórios dos Empenhos") x plataforma (schema emendas).

Uso:
    python3 -I scripts/conferencia-ipm/gerar_conferencia.py PLANILHA.xlsx [ANO] > conferencia.sql

Gera UMA consulta SQL só de leitura (nada é gravado). Rodar no projeto
nfijlzndlioefayctbsh (MCP execute_sql ou SQL Editor). Cada linha do resultado
é uma divergência ou um registro informativo, com severidade:
    erro     -> a plataforma está diferente do IPM e não há decisão registrada
    atencao  -> precisa de decisão (ex.: processo diferente, excesso sem fonte)
    info     -> registro para conferência humana (ex.: empenho com correções)
    aceito   -> divergência com decisão registrada em decisoes.json

Regras que motivaram este script (erros reais de conferências anteriores):
  * NUNCA resumir um número de empenho por max()/min() e concluir: a plataforma
    pode ter várias linhas do mesmo empenho (emissão + anulação + reemissão).
    Aqui a data do IPM precisa aparecer em alguma linha de empenho da plataforma,
    e todo empenho com mais de uma linha aparece como 'info' com o histórico
    completo (todas as linhas, na ordem em que foram lançadas).
  * NUNCA concluir pelo que está escrito no CLAUDE.md ou em conferência
    anterior: tudo aqui é lido do banco na hora (ex.: fonte do excesso já
    registrada na conciliação).
  * Ler TODAS as linhas da planilha: o script confere a contagem e o total com
    a aba "Resumo" e para se não baterem.
"""
from __future__ import annotations

import datetime as dt
import json
import pathlib
import re
import sys

import openpyxl

AQUI = pathlib.Path(__file__).resolve().parent


def q(s) -> str:
    if s is None:
        return "null"
    return "'" + str(s).replace("'", "''") + "'"


def num(v) -> str:
    return "null" if v is None else repr(round(float(v), 2))


def data(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, (dt.datetime, dt.date)):
        return "'" + v.strftime("%Y-%m-%d") + "'::date"
    m = re.match(r"(\d{2})/(\d{2})/(\d{4})", str(v))
    if not m:
        raise SystemExit(f"Data ilegível: {v!r}")
    return f"'{m.group(3)}-{m.group(2)}-{m.group(1)}'::date"


def colunas(ws, obrigatorias):
    cab = [c.value for c in next(ws.iter_rows(min_row=1, max_row=1))]
    idx = {}
    for nome in obrigatorias:
        if nome not in cab:
            raise SystemExit(f"Aba {ws.title!r}: coluna {nome!r} não encontrada. Cabeçalho: {cab}")
        idx[nome] = cab.index(nome)
    return idx


def termo_do_texto(t):
    m = re.search(r"(?:Termo de Fomento|Contrato de Programa)\s*n[ºo°]\s*([0-9.]+/\d{4})", t or "", re.I)
    return m.group(1) if m else None


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    ano = int(sys.argv[2]) if len(sys.argv) > 2 else 2026
    wb = openpyxl.load_workbook(sys.argv[1], data_only=True)

    # ---- Empenhos (todas as linhas) ----
    ws = wb["Empenhos e licitações"]
    c = colunas(ws, ["Emenda nº", "Ficha", "Empenho", "Data do empenho", "Credor", "Empenhado (R$)",
                     "Liquidado (R$)", "Pago (R$)", "Contratação", "Nº do processo licitatório",
                     "Instrumento / observação"])
    emp = []
    linha_total = None
    for r in ws.iter_rows(min_row=2, values_only=True):
        if all(v is None for v in r):
            continue
        if r[c["Emenda nº"]] is None:
            if any(isinstance(v, str) and v.lower().startswith("total") for v in r):
                linha_total = r
                continue
            raise SystemExit(f"Linha sem nº da emenda: {r}")
        n = str(r[c["Empenho"]]).split("/")[0].strip()
        emp.append(dict(
            em=int(r[c["Emenda nº"]]), num=n, data=r[c["Data do empenho"]], credor=r[c["Credor"]],
            valor=r[c["Empenhado (R$)"]] or 0, liq=r[c["Liquidado (R$)"]] or 0, pago=r[c["Pago (R$)"]] or 0,
            ficha=r[c["Ficha"]], proc=r[c["Nº do processo licitatório"]],
            instr=termo_do_texto(r[c["Instrumento / observação"]]),
        ))
    nums = [e["num"] for e in emp]
    if len(nums) != len(set(nums)):
        dup = sorted({n for n in nums if nums.count(n) > 1})
        raise SystemExit(f"Empenho repetido na planilha: {dup}")

    # Confere a leitura com a linha de total e com a aba Resumo (não seguir se não bater).
    total = round(sum(e["valor"] for e in emp), 2)
    if linha_total is not None:
        for campo, chave in (("Empenhado (R$)", "valor"), ("Liquidado (R$)", "liq"), ("Pago (R$)", "pago")):
            esperado = linha_total[c[campo]]
            lido = round(sum(e[chave] for e in emp), 2)
            if esperado is not None and abs(float(esperado) - lido) > 0.005:
                raise SystemExit(f"Leitura incompleta: total de {campo} na planilha {esperado}, li {lido}")
        print("-- leitura conferida com a linha de total da aba Empenhos", file=sys.stderr)
    try:
        for r in wb["Resumo"].iter_rows(values_only=True):
            if r and isinstance(r[0], str) and r[0].startswith("Empenhos das emendas impositivas consultados"):
                if int(r[1]) != len(emp) or abs(float(r[2]) - total) > 0.005:
                    raise SystemExit(f"Leitura incompleta: Resumo diz {r[1]} empenhos / {r[2]}, li {len(emp)} / {total}")
                print(f"-- leitura conferida com o Resumo: {len(emp)} empenhos, R$ {total}", file=sys.stderr)
            elif r and r[0] == "Empenhado" and isinstance(r[1], (int, float)):  # formato de 21/12/2026
                if abs(float(r[1]) - total) > 0.005:
                    raise SystemExit(f"Leitura incompleta: Resumo diz {r[1]} empenhado, li {total}")
                print(f"-- leitura conferida com o Resumo: R$ {total}", file=sys.stderr)
    except KeyError:
        print("-- aviso: sem aba Resumo para conferir a contagem", file=sys.stderr)

    # ---- Dotações (uma linha por emenda) ----
    # Até 15/12/2026 a aba chamava-se "Por dotação"; desde 21/12/2026, "Por emenda" (mesmas colunas).
    ws = wb["Por dotação"] if "Por dotação" in wb.sheetnames else wb["Por emenda"]
    c = colunas(ws, ["Emenda nº", "Dotação", "Ficha", "Natureza", "Valor da emenda (R$)"])
    dot = []
    for r in ws.iter_rows(min_row=2, values_only=True):
        if r[c["Emenda nº"]] is None:
            continue
        dot.append(dict(em=int(r[c["Emenda nº"]]), dotacao=r[c["Dotação"]], ficha=r[c["Ficha"]],
                        natureza=r[c["Natureza"]], valor=r[c["Valor da emenda (R$)"]]))
    print(f"-- dotações lidas: {len(dot)}", file=sys.stderr)

    decisoes = json.loads((AQUI / "decisoes.json").read_text(encoding="utf-8"))["decisoes"]

    def lin(*vals):
        out = []
        for v in vals:
            if v is None:
                out.append("")
            elif isinstance(v, (dt.datetime, dt.date)):
                out.append(v.strftime("%Y-%m-%d"))
            elif isinstance(v, float):
                out.append(repr(round(v, 2)))
            else:
                t = str(v)
                if "|" in t or "~" in t:
                    raise SystemExit(f"Separador dentro do dado: {t!r}")
                out.append(t)
        return "|".join(out)

    v_emp = "~".join(lin(e["em"], e["num"], e["data"], float(e["valor"]), float(e["liq"]), float(e["pago"]),
                         e["ficha"], e["proc"], e["instr"]) for e in emp)
    v_dot = "~".join(lin(d["em"], float(d["valor"]), d["ficha"], d["natureza"], d["dotacao"]) for d in dot)
    v_dec = ",\n".join(f"({q(d['chave'])},{q(d['decisao'])})" for d in decisoes) or "(null,null)"

    sql = (AQUI / "conferencia.sql").read_text(encoding="utf-8")
    sql = sql.replace("/*ANO*/2026", str(ano))
    sql = sql.replace("/*IPM_EMPENHOS*/", v_emp).replace("/*IPM_DOTACOES*/", v_dot).replace("/*DECISOES*/", v_dec)
    print(sql)


if __name__ == "__main__":
    main()
