import { describe, expect, it } from "vitest";
import { baseDeExecucao, estadoFinanceiro } from "./estado-financeiro";

describe("estadoFinanceiro", () => {
  it("emenda 81: restos a pagar com saldo registrado não manda fechar empenho", () => {
    const e = estadoFinanceiro({ valor: 30000, empenhado: 29974.25, pago: 12817.81, situacao_encerramento: "restos_a_pagar", saldo_registrado: 25.75 });
    expect(e.faltaEmpenhar).toBe(0);
    expect(e.saldoRegistrado).toBe(25.75);
    expect(e.aPagar).toBe(17156.44);
    expect(e.emRestos).toBe(true);
    expect(e.encerrada).toBe(false);
  });
  it("saldo registrado que não bate mais (empenho mudou) volta a cobrar", () => {
    const e = estadoFinanceiro({ valor: 100, empenhado: 80, pago: 0, saldo_registrado: 10 });
    expect(e.saldoRegistrado).toBe(0);
    expect(e.faltaEmpenhar).toBe(20);
  });
  it("cumprida com economia zera o que falta empenhar", () => {
    expect(estadoFinanceiro({ valor: 100, empenhado: 80, pago: 80, situacao_encerramento: "cumprida_economia" }).faltaEmpenhar).toBe(0);
  });
  it("sem decisão, falta empenhar = valor − empenhado", () => {
    const e = estadoFinanceiro({ valor: 100, empenhado: 60, pago: 50 });
    expect(e.faltaEmpenhar).toBe(40);
    expect(e.aPagar).toBe(10);
    expect(e.emRestos).toBe(false);
  });
});

describe("baseDeExecucao (valor a executar = indicado − impedidas)", () => {
  const es = [
    { valor: 100, empenhado: 100, pago: 60, situacao: "normal" },
    { valor: 50, empenhado: 0, pago: 0, situacao: "normal" },
    { valor: 30, empenhado: 10, pago: 0, situacao: "impedida" },
    { valor: 99, empenhado: 0, pago: 0, situacao: "cancelada" },
  ];
  it("tira impedidas da base, do empenhado e do que falta empenhar; canceladas nem contam", () => {
    expect(baseDeExecucao(es)).toEqual({ indicado: 180, impedido: 30, valor: 150, quantidade: 2, impedidas: 1, empenhado: 100, pago: 60, aPagar: 40, faltaEmpenhar: 50, pctEmpenhado: 100 / 150, pctPago: 0.4 });
  });
  it("impedimento resolvido devolve a emenda à conta; tudo impedido não divide por zero", () => {
    expect(baseDeExecucao(es.map((e) => (e.situacao === "impedida" ? { ...e, situacao: "normal" } : e))).valor).toBe(180);
    expect(baseDeExecucao([es[2]])).toMatchObject({ valor: 0, pctPago: 0, pctEmpenhado: 0 });
  });
});
