import { describe, expect, it } from "vitest";
import { chaveDoPasso, impedimentoConcluido, lerChaveDoPasso, motivoPassoBloqueado, passosDoImpedimento, type PassoImpedimento } from "@/lib/emendas/impedimentos";

const base = { situacao: "nao_regularizado" as const, resolvido_em: null, oficio_numero: null };
const s = (...n: PassoImpedimento[]) => new Set<PassoImpedimento>(n);
const ID = "11111111-2222-3333-4444-555555555555";

describe("passos do impedimento", () => {
  it("chaves cabem em 40 caracteres e voltam do texto", () => {
    for (const n of [1, 2, 3, 5] as PassoImpedimento[]) {
      const c = chaveDoPasso(ID, n);
      expect(c.length).toBeLessThanOrEqual(40);
      expect(lerChaveDoPasso(c)).toEqual({ idSemHifen: ID.replace(/-/g, ""), n });
    }
    expect(lerChaveDoPasso("habilitacao_x")).toBeNull();
  });
  it("o primeiro passo pendente é o atual e os seguintes ficam bloqueados", () => {
    const p = passosDoImpedimento(base, s(1, 2));
    expect(p.map((x) => x.situacao)).toEqual(["feito", "feito", "atual", "bloqueado", "bloqueado"]);
  });
  it("o ofício (passo 4) conta como feito pelo número emitido", () => {
    const p = passosDoImpedimento({ ...base, oficio_numero: 7 }, s(1, 2, 3));
    expect(p.map((x) => x.situacao)).toEqual(["feito", "feito", "feito", "feito", "atual"]);
  });
  it("ofício já emitido antes do fluxo: passos 2 e 3 contam como cumpridos", () => {
    const p = passosDoImpedimento({ ...base, oficio_numero: 3 }, s(1));
    expect(p.map((x) => x.situacao)).toEqual(["feito", "feito", "feito", "feito", "atual"]);
  });
  it("em regularização, o pedido de parecer já libera e o ofício aos vereadores espera o prazo", () => {
    const p = passosDoImpedimento({ ...base, situacao: "em_regularizacao" }, s(1));
    expect(p[1].situacao).toBe("atual");
    const q = passosDoImpedimento({ ...base, situacao: "em_regularizacao" }, s(1, 2, 3));
    expect(q[3].situacao).toBe("bloqueado");
    expect(q[3].motivo).toMatch(/regulariza/i);
  });
  it("barra o documento de um passo ainda bloqueado e libera o atual", () => {
    expect(motivoPassoBloqueado(base, 3, s(1))).toMatch(/passo 2/i);
    expect(motivoPassoBloqueado(base, 2, s(1))).toBeNull();
    expect(motivoPassoBloqueado({ ...base, resolvido_em: "2026-12-01" }, 2, s(1))).toMatch(/encerrado/i);
  });
  it("conclui com o ofício assinado", () => {
    expect(impedimentoConcluido(s(1, 2, 3, 5))).toBe(true);
    expect(impedimentoConcluido(s(1, 2))).toBe(false);
  });
});
