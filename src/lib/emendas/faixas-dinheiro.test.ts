import { describe, expect, it } from "vitest";

import { classesDoGrupo, faixasDeDinheiro } from "./painel-lista";

describe("faixas de dinheiro", () => {
  it("paga em parte conta só o que foi pago; o resto vai para empenhado a pagar ou sem empenho", () => {
    expect(faixasDeDinheiro({ valor: 100, empenhado: 80, pago: 30 })).toEqual({ din_pago: 30, din_apagar: 50, din_sem: 20 });
  });
  it("sem empenho e totalmente paga", () => {
    expect(faixasDeDinheiro({ valor: 100, empenhado: 0, pago: 0 })).toEqual({ din_pago: 0, din_apagar: 0, din_sem: 100 });
    expect(faixasDeDinheiro({ valor: 100, empenhado: 100, pago: 100 })).toEqual({ din_pago: 100, din_apagar: 0, din_sem: 0 });
  });
  it("as faixas de um grupo somam o valor indicado", () => {
    const g = classesDoGrupo([
      { valor: 100, empenhado: 80, pago: 30 },
      { valor: 50, empenhado: 0, pago: 0 },
    ]);
    expect(g.reduce((t, c) => t + c.valor, 0)).toBe(150);
    expect(g.find((c) => c.chave === "din_pago")?.valor).toBe(30);
  });
});
