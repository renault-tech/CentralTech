import { describe, expect, it } from "vitest";

import { colunasDoArquivo, COLUNAS_LISTA } from "@/lib/emendas/colunas-lista";
import { comOpcoesExecutivo, GRAFICOS_EXECUTIVO, limparPreferencia } from "@/lib/emendas/opcoes-exportacao";

describe("preferência de exportação", () => {
  it("descarta chaves desconhecidas e lixo", () => {
    const p = limparPreferencia({ colunas: ["numero", "xx", 3], graficos: ["etapa", "nada"], tabela: false });
    expect(p).toEqual({ colunas: ["numero"], graficos: ["etapa"], tabela: false });
    expect(limparPreferencia(null)).toEqual({ colunas: null, graficos: null, tabela: true });
    expect(limparPreferencia({ colunas: [], graficos: "a" }).colunas).toBeNull();
  });
  it("URL do PDF com gráficos só leva o subconjunto", () => {
    expect(comOpcoesExecutivo("/x?a=1", { graficos: null }, true)).toBe("/x?a=1");
    expect(comOpcoesExecutivo("/x?a=1", { graficos: GRAFICOS_EXECUTIVO.map((g) => g.chave) }, true)).toBe("/x?a=1");
    expect(comOpcoesExecutivo("/x?a=1", { graficos: ["etapa", "tipo"] }, false)).toBe("/x?a=1&graficos=etapa%2Ctipo&tabela=0");
  });
  it("catálogo: chaves únicas e colunas de cálculo fora do padrão do PDF", () => {
    const chaves = COLUNAS_LISTA.map((c) => c.chave);
    expect(new Set(chaves).size).toBe(chaves.length);
    expect(COLUNAS_LISTA.filter((c) => c.calculo).every((c) => !c.pdf)).toBe(true);
    expect(colunasDoArquivo("pendenciasTexto,numero", "pdf").map((c) => c.chave)).toEqual(["numero", "pendenciasTexto"]);
  });
});
