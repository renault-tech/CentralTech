import { describe, expect, it } from "vitest";

import { diasParaPrazoEmpenho, nivelDoPrazo, resumoDoPrazoEmpenho } from "@/lib/emendas/prazo-empenho";
import type { EmendaResumo } from "@/types/emendas";

const e = (o: Partial<EmendaResumo>) => ({ ano: 2026, valor: 1000, empenhado: 0, pago: 0, situacao: "normal", ...o }) as unknown as EmendaResumo;

describe("prazo de empenho", () => {
  it("conta os dias até 31/12", () => {
    expect(diasParaPrazoEmpenho("2026-12-21", 2026)).toBe(10);
    expect(diasParaPrazoEmpenho("2026-12-31", 2026)).toBe(0);
    expect(diasParaPrazoEmpenho("2027-01-02", 2026)).toBe(-2);
  });
  it("só mostra na reta final: atenção até 31 dias fora, urgente com 10 ou menos", () => {
    expect(nivelDoPrazo(120)).toBeNull();
    expect(nivelDoPrazo(60)).toBe("atencao");
    expect(nivelDoPrazo(11)).toBe("atencao");
    expect(nivelDoPrazo(10)).toBe("urgente");
    expect(nivelDoPrazo(0)).toBe("urgente");
    expect(nivelDoPrazo(-1)).toBeNull();
  });
  it("separa sem empenho de parcial e ignora canceladas, impedidas, encerradas e completas", () => {
    const lista = [
      e({}),
      e({ empenhado: 400 }),
      e({ empenhado: 1000 }),
      e({ situacao: "cancelada" }),
      e({ situacao: "impedida" }),
      e({ empenhado: 300, situacao_encerramento: "cumprida_economia" } as Partial<EmendaResumo>),
    ];
    const r = resumoDoPrazoEmpenho("2026-12-21", 2026, lista)!;
    expect(r).toMatchObject({ dias: 10, nivel: "urgente", semEmpenho: 1, parcial: 1 });
    expect(r.valorFalta).toBe(1600);
  });
  it("sem faixa fora da janela ou quando nada falta", () => {
    expect(resumoDoPrazoEmpenho("2026-06-01", 2026, [e({})])).toBeNull();
    expect(resumoDoPrazoEmpenho("2026-12-21", 2026, [e({ empenhado: 1000 })])).toBeNull();
  });
});
