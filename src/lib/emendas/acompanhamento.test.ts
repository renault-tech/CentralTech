import { describe, expect, it } from "vitest";

import { contarPorFase, diasAte, emAcompanhamento, faseDeAcompanhamento, montarLinhasAcompanhamento, prazoDaPrestacao, proximoPrazo, somarDias, validarPrestacao, type EntradaAcompanhamento } from "./acompanhamento";

const base: EntradaAcompanhamento = {
  id: "a", ano: 2026, numero: 1, objeto: "x", beneficiario_nome: "Ent", secretaria_id: "s", secretaria_nome: "Saúde", vereador_nome: "V",
  tipo_execucao: "osc", valor: 100, pago: 100, encerrada: true, encerradaEm: "2026-03-26", situacaoEncerramento: "cumprida",
  inicio: "2026-04-01", fim: "2027-03-31", prestacao: null, prestacaoEntregueEm: null, relatorioGestao: false,
  contaIrregular: false, extratosIntegrais: false, glosaPendente: false,
};

describe("datas", () => {
  it("soma dias e conta a diferença", () => {
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(prazoDaPrestacao("2027-03-31")).toBe("2027-06-29");
    expect(prazoDaPrestacao(null)).toBeNull();
    expect(diasAte("2026-12-20", "2026-11-30")).toBe(20);
    expect(diasAte("2026-11-01", "2026-11-30")).toBe(-29);
  });
});

describe("quem continua em acompanhamento", () => {
  it("repasse encerrado com prestação em aberto entra; direta, não encerrada ou decidida, não", () => {
    expect(emAcompanhamento({ tipo: "osc", encerrada: true, prestacao: "pendente" })).toBe(true);
    expect(emAcompanhamento({ tipo: "ente", encerrada: true, prestacao: "em_analise" })).toBe(true);
    expect(emAcompanhamento({ tipo: "direta", encerrada: true, prestacao: "pendente" })).toBe(false);
    expect(emAcompanhamento({ tipo: "osc", encerrada: false, prestacao: "pendente" })).toBe(false);
    expect(emAcompanhamento({ tipo: "osc", encerrada: true, prestacao: "aprovada" })).toBe(false);
    expect(emAcompanhamento({ tipo: "osc", encerrada: true, prestacao: "rejeitada" })).toBe(false);
  });
  it("conta irregular entra mesmo sem encerramento no financeiro (a prestação fica aberta desde o registro)", () => {
    expect(emAcompanhamento({ tipo: "osc", encerrada: false, prestacao: "pendente", contaIrregular: true })).toBe(true);
    expect(emAcompanhamento({ tipo: "osc", encerrada: false, prestacao: "aprovada", contaIrregular: true })).toBe(false);
    expect(emAcompanhamento({ tipo: "direta", encerrada: false, prestacao: "pendente", contaIrregular: true })).toBe(false);
    const l = montarLinhasAcompanhamento([{ ...base, encerrada: false, encerradaEm: null, situacaoEncerramento: null, contaIrregular: true }], "2026-12-14");
    expect(l).toHaveLength(1);
    expect(l[0].contaIrregular).toBe(true);
  });
});

describe("fase do acompanhamento", () => {
  const f = (hoje: string, inicio: string | null, fim: string | null, prestacao: "pendente" | "entregue" | "em_analise" = "pendente") => faseDeAcompanhamento({ hoje, inicio, fim, prestacao });
  it("segue o cronograma", () => {
    expect(f("2026-11-30", null, null)).toBe("sem_datas");
    expect(f("2026-11-30", "2027-02-01", "2027-12-31")).toBe("aguardando_inicio");
    expect(f("2027-05-10", "2027-02-01", "2027-12-31")).toBe("execucao");
    expect(f("2027-12-31", "2027-02-01", "2027-12-31")).toBe("execucao");
    expect(f("2028-01-15", "2027-02-01", "2027-12-31")).toBe("prestacao_a_entregar");
    expect(f("2028-03-30", "2027-02-01", "2027-12-31")).toBe("prestacao_a_entregar"); // último dia (ano bissexto)
    expect(f("2028-03-31", "2027-02-01", "2027-12-31")).toBe("prestacao_atrasada");
  });
  it("entrega e análise mandam sobre o calendário", () => {
    expect(f("2030-01-01", "2027-02-01", "2027-12-31", "entregue")).toBe("prestacao_entregue");
    expect(f("2030-01-01", null, null, "em_analise")).toBe("em_analise");
  });
  it("só o início conhecido conta como execução", () => {
    expect(f("2027-05-10", "2027-02-01", null)).toBe("execucao");
  });
});

describe("próximo prazo", () => {
  it("escolhe o marco certo para cada fase", () => {
    const p = (hoje: string, inicio: string | null, fim: string | null) => proximoPrazo({ hoje, inicio, fim, prestacao: "pendente" });
    expect(p("2026-11-30", "2027-01-01", "2027-12-31")).toEqual({ rotulo: "Início da execução", data: "2027-01-01", dias: 32 });
    expect(p("2027-05-10", "2027-01-01", "2027-12-31")?.rotulo).toBe("Fim da vigência");
    expect(p("2028-01-10", "2027-01-01", "2027-12-31")).toEqual({ rotulo: "Prazo da prestação de contas", data: "2028-03-30", dias: 80 });
    expect(p("2026-11-30", null, null)).toBeNull();
  });
});

describe("linhas da aba", () => {
  it("filtra, ordena por urgência e conta por fase", () => {
    const linhas = montarLinhasAcompanhamento(
      [
        { ...base, id: "ok", numero: 1 },
        { ...base, id: "atrasada", numero: 2, fim: "2027-01-31" },
        { ...base, id: "direta", numero: 3, tipo_execucao: "direta" },
        { ...base, id: "aprovada", numero: 4, prestacao: "aprovada" },
        { ...base, id: "semdatas", numero: 5, inicio: null, fim: null },
        { ...base, id: "aentregar2", numero: 6, fim: "2027-04-30" },
        { ...base, id: "execucao", numero: 7, fim: "2027-12-31" },
      ],
      "2027-06-01"
    );
    expect(linhas.map((l) => l.id)).toEqual(["atrasada", "ok", "aentregar2", "execucao", "semdatas"]);
    const c = contarPorFase(linhas);
    expect(c.prestacao_atrasada).toBe(1);
    expect(c.prestacao_a_entregar).toBe(2);
    expect(c.execucao).toBe(1);
    expect(c.sem_datas).toBe(1);
  });
});

describe("decisão da prestação", () => {
  it("exige datas e, na rejeição, as providências", () => {
    expect(validarPrestacao({ situacao: "pendente" })).toBeNull();
    expect(validarPrestacao({ situacao: "entregue" })).toMatch(/entregue/);
    expect(validarPrestacao({ situacao: "aprovada", entregueEm: "2028-01-02" })).toMatch(/decisão/);
    expect(validarPrestacao({ situacao: "rejeitada", entregueEm: "2028-01-02", decisaoEm: "2028-03-01" })).toMatch(/providências/);
    expect(validarPrestacao({ situacao: "rejeitada", entregueEm: "2028-01-02", decisaoEm: "2028-03-01", observacao: "Devolver R$ 1" })).toBeNull();
    expect(validarPrestacao({ situacao: "aprovada", entregueEm: "2028-03-02", decisaoEm: "2028-03-01" })).toMatch(/anterior/);
  });
});

describe("ehNovaNoAcompanhamento", () => {
  it("só vale para encerramento recente", async () => {
    const { ehNovaNoAcompanhamento } = await import("./acompanhamento");
    expect(ehNovaNoAcompanhamento("2026-12-02", "2026-12-02")).toBe(true);
    expect(ehNovaNoAcompanhamento("2026-11-20T10:00:00Z", "2026-12-02")).toBe(true);
    expect(ehNovaNoAcompanhamento("2026-11-10", "2026-12-02")).toBe(false);
    expect(ehNovaNoAcompanhamento(null, "2026-12-02")).toBe(false);
  });
});
