import { describe, expect, it } from "vitest";
import { TIPOS_COMPRA_PADRAO as C, agruparPorGrupo, exigeNumeroDocumento, exigeTipoCompra, opcoesDeCompra, resumoPorCompra, situacaoDaCompra } from "@/lib/emendas/tipos-compra";

describe("tipo de compra", () => {
  it("só o empenho de execução direta exige o tipo", () => {
    expect(exigeTipoCompra("direta", "empenho")).toBe(true);
    expect(exigeTipoCompra("direta", "pagamento")).toBe(false);
    expect(exigeTipoCompra("direta", "anulacao")).toBe(false);
    expect(exigeTipoCompra("osc", "empenho")).toBe(false);
    expect(exigeTipoCompra("ente", "empenho")).toBe(false);
  });

  it("número do documento é obrigatório, menos no pagamento", () => {
    expect(exigeNumeroDocumento("empenho")).toBe(true);
    expect(exigeNumeroDocumento("anulacao")).toBe(true);
    expect(exigeNumeroDocumento("pagamento")).toBe(false);
  });

  it("lista só os ativos, em ordem, mantendo o já gravado", () => {
    const cat = C.map((t) => (t.chave === "dispensa" ? { ...t, ativo: false } : t));
    expect(opcoesDeCompra(cat).map((t) => t.chave)).not.toContain("dispensa");
    expect(opcoesDeCompra(cat, "dispensa").map((t) => t.chave)).toContain("dispensa");
    expect(opcoesDeCompra(cat)[0].chave).toBe("pregao_eletronico");
  });

  it("agrupa em licitação, contratação direta, a confirmar e outro", () => {
    expect(agruparPorGrupo(C).map((g) => g.grupo)).toEqual(["licitacao", "direta", "pendente", "outro"]);
  });

  it("soma o empenhado por grupo e abate a anulação do empenho de mesmo número", () => {
    const r = resumoPorCompra(
      [
        { tipo: "empenho", numero: "10/2026", valor: 1000, tipo_compra: "pregao_eletronico" },
        { tipo: "empenho", numero: "11/2026", valor: 500, tipo_compra: "dispensa" },
        { tipo: "empenho", numero: "12/2026", valor: 250, tipo_compra: null },
        { tipo: "anulacao", numero: "11/2026", valor: 100 },
        { tipo: "pagamento", numero: "10/2026", valor: 1000 },
      ],
      C,
    );
    expect(r.map((f) => [f.grupo, f.valor])).toEqual([["licitacao", 1000], ["direta", 400], ["sem", 250]]);
    expect(r.reduce((s, f) => s + f.percentual, 0)).toBeCloseTo(100, 0);
  });

  it("conta empenho sem tipo e a confirmar", () => {
    const s = situacaoDaCompra(
      [
        { tipo: "empenho", tipo_compra: null },
        { tipo: "empenho", tipo_compra: "compra_direta_a_confirmar" },
        { tipo: "empenho", tipo_compra: "pregao_eletronico" },
        { tipo: "pagamento", tipo_compra: null },
      ],
      C,
    );
    expect(s).toEqual({ semTipo: 1, aConfirmar: 1 });
  });
});
