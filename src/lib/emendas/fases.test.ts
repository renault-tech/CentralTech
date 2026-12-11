import { describe, expect, it } from "vitest";

import { type FaseCalculada, datasForaDeOrdem, faseAtual, motivoBloqueioConclusao, progresso, situacaoFases, tipoDaEmenda, type EntradaFases } from "@/lib/emendas/fases";
import type { FaseEmenda, FaseFluxo } from "@/types/emendas";

const f = (chave: string, etapa: string, ordem: number, derivacao: FaseFluxo["derivacao"] = null): FaseFluxo => ({
  tipo: "osc", chave, nome: chave, etapa, referencia: null, derivacao, ordem, ativa: true,
});
const FASES: FaseFluxo[] = [
  f("indicada", "indicada", 10, "loa"),
  f("analise", "analise", 20, "parecer"),
  f("plano", "plano_trabalho", 30),
  f("termo", "plano_trabalho", 40, "termo"),
  f("empenho", "empenhada", 50, "empenho"),
  f("repasse", "paga", 60, "pagamento"),
  f("prestacao", "prestacao_contas", 70),
];
const base = (o: Partial<EntradaFases> = {}): EntradaFases => ({
  emenda: { tipo_execucao: "osc", modalidade: "repasse", etapa: "indicada", impedimentos_abertos: 0 },
  fases: FASES,
  manuais: new Map(),
  movimentos: [],
  execucao: null,
  exercicio: { data_aprovacao_loa: "2025-12-20" },
  parecer: null,
  ...o,
});
const por = (r: ReturnType<typeof situacaoFases>, k: string) => r.find((x) => x.fase.chave === k)!;
const manual = (chave: string, situacao: FaseEmenda["situacao"], data: string | null = null): FaseEmenda => ({
  emenda_id: "e", chave, situacao, data, documento: null, observacao: null, origem: null, atualizado_por: null, atualizado_em: "",
});

describe("situacaoFases", () => {
  it("indicada vem da LOA do exercício; o resto fica pendente", () => {
    const r = situacaoFases(base());
    expect(por(r, "indicada")).toMatchObject({ situacao: "concluida", origem: "derivada", data: "2025-12-20" });
    expect(por(r, "plano").situacao).toBe("pendente");
    expect(faseAtual(r)?.fase.chave).toBe("analise");
  });

  it("parecer da secretaria conclui a análise; impedimento aberto deixa em andamento", () => {
    expect(por(situacaoFases(base({ parecer: { data: "2026-02-01" } })), "analise")).toMatchObject({ situacao: "concluida", data: "2026-02-01" });
    expect(por(situacaoFases(base({ emenda: { ...base().emenda, impedimentos_abertos: 1 } })), "analise").situacao).toBe("em_andamento");
  });

  it("empenho e pagamento vêm dos movimentos; termo vem da execução", () => {
    const r = situacaoFases(
      base({
        movimentos: [{ tipo: "empenho", data: "2026-03-10" }, { tipo: "empenho", data: "2026-03-01" }, { tipo: "pagamento", data: null }],
        execucao: { numero_termo: "12/2026", vigencia_inicio: "2026-03-05", data_publicacao_extrato: null },
      })
    );
    expect(por(r, "empenho")).toMatchObject({ situacao: "concluida", origem: "derivada", data: "2026-03-01" });
    expect(por(r, "repasse")).toMatchObject({ situacao: "concluida", data: null });
    expect(por(r, "termo")).toMatchObject({ situacao: "concluida", data: "2026-03-05" });
  });

  it("sem movimentos, a etapa atual 'paga' presume empenho e repasse (sem regredir a emenda)", () => {
    const r = situacaoFases(base({ emenda: { ...base().emenda, etapa: "paga" } }));
    expect(por(r, "empenho")).toMatchObject({ situacao: "concluida", origem: "presumida" });
    expect(por(r, "repasse")).toMatchObject({ situacao: "concluida", origem: "presumida" });
    expect(por(r, "plano")).toMatchObject({ situacao: "concluida", origem: "presumida" });
    expect(por(r, "prestacao").situacao).toBe("pendente");
  });

  it("fase manual vale; fase manual da mesma etapa atual não é presumida", () => {
    const emenda = { ...base().emenda, etapa: "plano_trabalho" };
    const r = situacaoFases(base({ emenda, manuais: new Map([["plano", manual("plano", "concluida", "2026-04-01")]]) }));
    expect(por(r, "plano")).toMatchObject({ situacao: "concluida", origem: "manual", data: "2026-04-01" });
    expect(por(r, "termo").situacao).toBe("pendente");
  });

  it("não se aplica sai do total do progresso", () => {
    const r = situacaoFases(base({ manuais: new Map([["prestacao", manual("prestacao", "nao_se_aplica")]]) }));
    expect(progresso(r)).toEqual({ concluidas: 1, total: 6 });
  });
});

describe("habilitação não impede a conclusão", () => {
  it("fases documentacao e pareceres pendentes não travam", () => {
    const f = (chave: string, etapa: string, situacao: string) => ({ fase: { chave, nome: chave, etapa }, situacao, origem: "nenhuma", data: null, documento: null, observacao: null, alertas: [], resumo: "" }) as unknown as FaseCalculada;
    const fases = [f("documentacao", "plano_trabalho", "pendente"), f("pareceres", "plano_trabalho", "pendente"), f("conclusao", "concluida", "pendente")];
    expect(motivoBloqueioConclusao(fases)).toBeNull();
    expect(motivoBloqueioConclusao([...fases, f("empenho", "empenhada", "pendente")])).toMatch(/empenho/);
  });
});

describe("plano de trabalho anexado", () => {
  it("fecha a fase do plano sozinho", () => {
    expect(por(situacaoFases(base({ planoTrabalho: true })), "plano")).toMatchObject({ situacao: "concluida", origem: "derivada" });
    expect(por(situacaoFases(base()), "plano").situacao).toBe("pendente");
  });
});

describe("convênio (contrato de rateio)", () => {
  const execucao = (instrumento: "termo_fomento" | "convenio") => ({ numero_termo: "9/2026", vigencia_inicio: "2026-05-01", data_publicacao_extrato: null, instrumento });
  it("a fase do plano de trabalho não se aplica e o instrumento ganha o nome certo", () => {
    const r = situacaoFases(base({ execucao: execucao("convenio") }));
    expect(por(r, "plano").situacao).toBe("nao_se_aplica");
    expect(por(r, "termo").fase.nome).toMatch(/Convênio/);
    expect(por(r, "termo").situacao).toBe("concluida");
    expect(progresso(r).total).toBe(FASES.length - 1);
  });
  it("termo de fomento continua com plano de trabalho", () => {
    const r = situacaoFases(base({ execucao: execucao("termo_fomento") }));
    expect(por(r, "plano").situacao).toBe("pendente");
    expect(por(r, "termo").fase.nome).toBe("termo");
  });
});

describe("datasForaDeOrdem", () => {
  it("aponta a fase cuja data é anterior à da fase que a precede", () => {
    const r = situacaoFases(
      base({
        exercicio: { data_aprovacao_loa: "2025-12-20" },
        manuais: new Map([["plano", manual("plano", "concluida", "2026-05-10")]]),
        movimentos: [{ tipo: "empenho", data: "2026-04-01" }],
      })
    );
    const fora = datasForaDeOrdem(r);
    expect(fora).toHaveLength(1);
    expect(fora[0][1].fase.chave).toBe("empenho");
  });

  it("ignora a data de fase aproveitada de processo anterior", () => {
    const r = situacaoFases(
      base({
        exercicio: { data_aprovacao_loa: "2025-12-20" },
        manuais: new Map([["plano", manual("plano", "concluida", "2026-05-10")]]),
        movimentos: [{ tipo: "empenho", data: "2026-04-01" }],
      })
    );
    const marcada = r.map((f) => (f.fase.chave === "empenho" ? { ...f, aproveitado: true } : f));
    expect(datasForaDeOrdem(marcada)).toHaveLength(0);
  });
});

describe("termo e extrato: o dado e o PDF contam a mesma história", () => {
  const FS: FaseFluxo[] = [...FASES, f("extrato", "plano_trabalho", 45, "extrato")];
  const ex = (ext: string | null) => ({ numero_termo: "12/2026", vigencia_inicio: "2026-03-05", data_publicacao_extrato: ext });
  it("data informada e PDF anexado: concluída, sem alerta", () => {
    const r = situacaoFases(base({ fases: FS, execucao: ex("2026-03-10"), docsLigados: ["termo", "extrato"] }));
    expect(por(r, "extrato")).toMatchObject({ situacao: "concluida", alertas: [] });
  });
  it("data informada sem PDF: concluída, mas com alerta (a aba Documentos também diz que falta)", () => {
    const r = situacaoFases(base({ fases: FS, execucao: ex("2026-03-10"), docsLigados: ["termo"] }));
    expect(por(r, "extrato").situacao).toBe("concluida");
    expect(por(r, "extrato").alertas[0]).toMatch(/PDF do extrato/);
  });
  it("PDF anexado sem data: em andamento, não concluída", () => {
    const r = situacaoFases(base({ fases: FS, execucao: ex(null), docsLigados: ["termo", "extrato"] }));
    expect(por(r, "extrato").situacao).toBe("em_andamento");
  });
  it("termo cadastrado sem PDF também avisa", () => {
    const r = situacaoFases(base({ fases: FS, execucao: ex("2026-03-10"), docsLigados: ["extrato"] }));
    expect(por(r, "termo").alertas[0]).toMatch(/PDF do termo/);
  });
});

describe("datasForaDeOrdem e o extrato", () => {
  const fase = (chave: string, derivacao: string | null, data: string) =>
    ({ fase: { chave, nome: chave, derivacao }, situacao: "concluida", data, origem: "dado" }) as unknown as FaseCalculada;
  it("empenho antes do extrato é normal", () => {
    const f = [fase("termo", "termo", "2026-03-20"), fase("extrato", "extrato", "2026-03-29"), fase("empenho", "empenho", "2026-03-20")];
    expect(datasForaDeOrdem(f)).toHaveLength(0);
  });
  it("repasse antes do extrato é apontado, uma vez só", () => {
    const f = [fase("extrato", "extrato", "2026-03-29"), fase("empenho", "empenho", "2026-03-20"), fase("repasse", "pagamento", "2026-03-26")];
    const fora = datasForaDeOrdem(f);
    expect(fora).toHaveLength(1);
    expect(fora[0][1].fase.chave).toBe("repasse");
  });
});

describe("despacho saneador", () => {
  const fase = (chave: string, derivacao: string | null, data: string) =>
    ({ fase: { chave, nome: chave, derivacao }, situacao: "concluida", data, origem: "dado" }) as unknown as FaseCalculada;
  const f = [fase("extrato", "extrato", "2026-03-29"), fase("repasse", "pagamento", "2026-03-26")];
  it("com a publicação do despacho saneador registrada, o repasse antes do extrato deixa de ser apontado", () => {
    expect(datasForaDeOrdem(f)).toHaveLength(1);
    expect(datasForaDeOrdem(f, "2026-11-30")).toHaveLength(0);
    expect(datasForaDeOrdem(f, null)).toHaveLength(1);
  });
  it("não esconde outras datas fora de ordem", () => {
    const g = [fase("extrato", "extrato", "2026-03-29"), fase("empenho", "empenho", "2026-05-01"), fase("liquidacao", "liquidacao", "2026-04-01")];
    expect(datasForaDeOrdem(g, "2026-11-30")).toHaveLength(1);
  });
});

describe("repasse parcial antes do extrato", () => {
  it("conta mesmo com o repasse ainda parcial", () => {
    const f = [
      { fase: { chave: "extrato", nome: "extrato", derivacao: "extrato" }, situacao: "concluida", data: "2026-03-29", origem: "derivada" },
      { fase: { chave: "repasse", nome: "repasse", derivacao: "pagamento" }, situacao: "em_andamento", data: null, primeiraData: "2026-03-26", parcial: true, origem: "derivada" },
    ] as unknown as FaseCalculada[];
    const fora = datasForaDeOrdem(f);
    expect(fora).toHaveLength(1);
    expect(fora[0][1].fase.chave).toBe("repasse");
  });
});

describe("tipoDaEmenda", () => {
  it("usa o tipo gravado; sem tipo, deduz pela modalidade", () => {
    expect(tipoDaEmenda({ tipo_execucao: "ente", modalidade: "direta" })).toBe("ente");
    expect(tipoDaEmenda({ tipo_execucao: null, modalidade: "direta" })).toBe("direta");
    expect(tipoDaEmenda({ tipo_execucao: null, modalidade: "repasse" })).toBe("osc");
  });
});

describe("fases financeiras só fecham com o total", () => {
  const com = (movimentos: EntradaFases["movimentos"]) => situacaoFases(base({ valorEmenda: 1000, movimentos }));
  it("empenho parcial fica em andamento; o total conclui", () => {
    expect(por(com([{ tipo: "empenho", data: "2026-03-01", valor: 400 }]), "empenho")).toMatchObject({ situacao: "em_andamento", origem: "derivada" });
    expect(por(com([{ tipo: "empenho", data: "2026-03-01", valor: 400 }, { tipo: "empenho", data: "2026-03-05", valor: 600 }]), "empenho").situacao).toBe("concluida");
  });
  it("anulação desconta do empenhado", () => {
    const r = com([{ tipo: "empenho", data: "2026-03-01", valor: 1000 }, { tipo: "anulacao", data: "2026-04-01", valor: 1000 }]);
    expect(por(r, "empenho").situacao).toBe("pendente");
  });
  it("pagamento só conclui quando cobre o valor disponível da emenda", () => {
    const e = { tipo: "empenho", data: "2026-03-01", valor: 1000 };
    const parcial = por(com([e, { tipo: "pagamento", data: "2026-05-01", valor: 300 }]), "repasse");
    expect(parcial).toMatchObject({ situacao: "em_andamento", parcial: true });
    expect(parcial.resumo).toContain("Saldo a pagar");
    expect(por(com([e, { tipo: "pagamento", data: "2026-05-01", valor: 1000 }]), "repasse").situacao).toBe("concluida");
  });
  it("empenho parcial e pagamento parcial (menos que o empenhado): as duas fases ficam parciais", () => {
    const r = com([{ tipo: "empenho", data: "2026-03-01", valor: 400 }, { tipo: "pagamento", data: "2026-05-01", valor: 200 }]);
    expect(por(r, "empenho")).toMatchObject({ situacao: "em_andamento", parcial: true });
    expect(por(r, "repasse")).toMatchObject({ situacao: "em_andamento", parcial: true });
  });
  it("tudo o que foi empenhado e pago: pagamento completo, empenho segue parcial", () => {
    const r = com([{ tipo: "empenho", data: "2026-03-01", valor: 400 }, { tipo: "pagamento", data: "2026-05-01", valor: 400 }]);
    expect(por(r, "empenho")).toMatchObject({ situacao: "em_andamento", parcial: true });
    expect(por(r, "repasse").situacao).toBe("concluida");
    expect(por(r, "repasse").parcial).toBeFalsy();
  });
  it("excluir o lançamento devolve a fase", () => {
    expect(por(com([]), "empenho").situacao).toBe("pendente");
  });
});

describe("fase única do processo de compra segue o Compras", () => {
  const fases: FaseFluxo[] = [{ tipo: "direta", chave: "processo", nome: "processo", etapa: "processo_compra", referencia: null, derivacao: null, ordem: 30, ativa: true }];
  const calc = (compras: EntradaFases["compras"]) =>
    situacaoFases(base({ emenda: { tipo_execucao: "direta", modalidade: "direta", etapa: "indicada", impedimentos_abertos: 0 }, fases, compras }));
  const proc = { numero: "2026/0062", numero_licitacao: null, status: "em_andamento", criado_em: "2026-03-02T10:00:00Z", contratos: 0, contrato_numero: null };
  it("vincular o processo marca como iniciado", () => {
    expect(por(calc(proc), "processo")).toMatchObject({ situacao: "em_andamento", origem: "derivada" });
    expect(por(calc({ ...proc, numero_licitacao: "136/2026" }), "processo").observacao).toContain("136/2026");
  });
  it("homologado ou com contrato marca como concluído", () => {
    expect(por(calc({ ...proc, status: "concluido" }), "processo")).toMatchObject({ situacao: "concluida", documento: "2026/0062" });
    expect(por(calc({ ...proc, contratos: 1, contrato_numero: "55/2026" }), "processo").situacao).toBe("concluida");
  });
  it("sem vínculo nada é derivado", () => {
    expect(por(calc(null), "processo").situacao).toBe("pendente");
  });
});

describe("conclusão só com todas as outras fases completas", () => {
  const fase = (chave: string, etapa: string): FaseFluxo => ({ tipo: "osc", chave, nome: chave, etapa, referencia: null, derivacao: null, ordem: 10, ativa: true });
  const calc = (manuais: Map<string, FaseEmenda>) =>
    situacaoFases(base({ fases: [fase("plano", "plano_trabalho"), fase("conclusao", "concluida")], manuais }));
  it("bloqueia enquanto houver fase pendente, parcial ou em andamento", () => {
    expect(motivoBloqueioConclusao(calc(new Map()))).toContain("Faltam: plano");
    expect(motivoBloqueioConclusao(calc(new Map([["plano", manual("plano", "em_andamento")]])))).not.toBeNull();
  });
  it("libera com tudo concluído ou não aplicável", () => {
    expect(motivoBloqueioConclusao(calc(new Map([["plano", manual("plano", "concluida", "2026-03-01")]])))).toBeNull();
    expect(motivoBloqueioConclusao(calc(new Map([["plano", manual("plano", "nao_se_aplica")]])))).toBeNull();
  });
});

describe("arredondamento de centavos", () => {
  it("soma o arredondamento só para considerar a fase completa, sem mexer no valor real", async () => {
    const { totaisFinanceiros } = await import("@/lib/emendas/fases");
    const t = totaisFinanceiros([
      { tipo: "empenho", valor: 43999.96 },
      { tipo: "pagamento", valor: 43999.93 },
      { tipo: "arredondamento_empenho", valor: 0.04 },
      { tipo: "arredondamento_pagamento", valor: 0.07 },
    ]);
    expect(t.empenhado).toBeCloseTo(43999.96, 2);
    expect(t.pago).toBeCloseTo(43999.93, 2);
    expect(t.empenhado + t.arredEmpenho).toBeCloseTo(44000, 2);
    expect(t.pago + t.arredPago).toBeCloseTo(44000, 2);
  });
});

describe("pagamento mede-se contra o empenhado", () => {
  it("tudo o que foi empenhado e pago fecha a fase de pagamento, mesmo com empenho parcial", async () => {
    const { totaisFinanceiros } = await import("@/lib/emendas/fases");
    const t = totaisFinanceiros([{ tipo: "empenho", valor: 86903.96 }, { tipo: "pagamento", valor: 86903.96 }]);
    expect(t.pago + 0.005 >= t.empenhado).toBe(true);
    expect(t.empenhado + 0.005 >= 86916.33).toBe(false); // o empenho segue parcial
  });
});

describe("parecer jurídico único do exercício", () => {
  it("fecha a fase Pareceres de qualquer emenda com a data do parecer do ano", () => {
    const fases = [...FASES, f("pareceres", "analise", 25)];
    const sem = situacaoFases(base({ fases }));
    expect(por(sem, "pareceres").situacao).toBe("pendente");
    const com = situacaoFases(base({ fases, exercicio: { data_aprovacao_loa: "2025-12-20", parecer_juridico_data: "2026-04-10" } }));
    expect(por(com, "pareceres")).toMatchObject({ situacao: "concluida", data: "2026-04-10" });
  });

  it("a data do parecer único não vira pendência de datas fora de ordem (emenda 6)", () => {
    const fases = [...FASES, f("documentacao", "analise", 15), f("pareceres", "analise", 25)];
    const r = situacaoFases(
      base({
        fases,
        exercicio: { data_aprovacao_loa: "2025-12-20", parecer_juridico_data: "2026-05-14" },
        manuais: new Map([["documentacao", manual("documentacao", "concluida", "2026-10-28")]]),
      })
    );
    expect(datasForaDeOrdem(r).filter(([, d]) => d.fase.chave === "pareceres")).toHaveLength(0);
  });
});

