import { describe, expect, it } from "vitest";

import { montarAtesto } from "@/lib/emendas/atesto";
import { exigeNotasNoAtesto, podeGerarAtesto } from "@/lib/emendas/nota-fiscal";
import { documentosComprobatorios } from "@/lib/emendas/encerramento";

const base = { numeroEmenda: 5, ano: 2026, vereador: "X", secretaria: "Secretaria Municipal de Obras", objeto: "Objeto da emenda", valorEmenda: 10000, dotacao: null, empenhos: ["1"], processo: null, notas: [], emitidoEm: "2026-12-04" };

describe("atesto sem notas (exercício de 2026)", () => {
  it("2026 não exige nota; 2027 exige", () => {
    expect(exigeNotasNoAtesto(2026)).toBe(false);
    expect(exigeNotasNoAtesto(2027)).toBe(true);
    expect(podeGerarAtesto(0, 0, { totalNotas: 0, pago: 0, empenhado: 0 }, 2026).pode).toBe(true);
    expect(podeGerarAtesto(0, 0, undefined, 2027).pode).toBe(false);
    expect(documentosComprobatorios("direta", 2026).map((d) => d.tipo)).toEqual(["atesto"]);
    expect(documentosComprobatorios("direta", 2027).map((d) => d.tipo)).toEqual(["nota_fiscal", "atesto"]);
  });
  it("o termo traz os valores registrados e os saldos", () => {
    const c = montarAtesto({ ...base, movimentos: [{ tipo: "empenho", numero: "1", data: "2026-05-01", valor: 8000 }, { tipo: "pagamento", numero: "9", data: "2026-06-01", valor: 5000 }] });
    expect(c.tabela.linhas).toHaveLength(2);
    expect(c.total.replace(/\u00a0/g, " ")).toContain("Empenhado: R$ 8.000,00");
    expect(c.total.replace(/\u00a0/g, " ")).toContain("Pago: R$ 5.000,00");
    const texto = c.complementos.join(" ").replace(/\u00a0/g, " ");
    expect(texto).toContain("não empenhado: R$ 2.000,00");
    expect(texto).toContain("ainda não pago: R$ 3.000,00");
    expect(texto).not.toContain("notas fiscais correspondem");
  });
});

import { motivoDatasForaDeOrdem } from "@/lib/emendas/travas-documentos";
describe("datas fora de ordem impedem concluir", () => {
  const p = { regra: "data_fora_de_ordem:paga", titulo: "Datas fora de ordem", detalhe: "Pagamento (01/02/2026) é anterior a Empenho (05/02/2026). Outra frase." };
  it("bloqueia com pendência aberta e libera quando justificada", () => {
    expect(motivoDatasForaDeOrdem([p])).toContain("datas fora de ordem");
    expect(motivoDatasForaDeOrdem([{ ...p, justificativa: "ok" }])).toBeNull();
    expect(motivoDatasForaDeOrdem([])).toBeNull();
  });
});
