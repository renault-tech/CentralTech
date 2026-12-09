import { describe, expect, it } from "vitest";
import { estadoFinanceiro } from "./estado-financeiro";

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
