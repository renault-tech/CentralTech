import { describe, expect, it } from "vitest";

import { diasEntre, montarPainel, quandoFoi, type EntradaPainel } from "./painel-abertura";

const em = (id: string, numero: number, valor: number, empenhado: number, pago: number, extra: Record<string, unknown> = {}) =>
  ({ id, numero, valor, empenhado, pago, saude: false, situacao: "normal", remanejada: false, modalidade: "repasse", tipo_execucao: "osc", vereador_id: "v1", secretaria_nome: "Saúde", etapa: "indicada", ...extra }) as never;

const base = (over: Partial<EntradaPainel> = {}): EntradaPainel => ({
  ano: 2026,
  hoje: "2026-11-22",
  emendas: [],
  resumos: {},
  movimentos: [],
  vereadores: [{ id: "v1", numero: 1, nome: "Fulana" }],
  cotaPorVereador: 100,
  saudeMinimoPct: 50,
  prazoExequibilidade: null,
  execucoes: [],
  contagens: { propostasPendentes: 0, executadasIncompletas: 0, relatoriosGestao: 0, semSituacao: 0, paradas: 0 },
  portalPublicado: null,
  gestor: true,
  ...over,
});

describe("painel de abertura", () => {
  it("parte o total em pago, empenhado a pagar e sem empenhar, e ignora canceladas", () => {
    const p = montarPainel(base({ emendas: [em("a", 1, 100, 80, 50), em("b", 2, 200, 0, 0), em("c", 3, 999, 0, 0, { situacao: "cancelada" })] }));
    expect(p.quantidade).toBe(2);
    expect(p.total).toBe(300);
    expect(p.pago).toBe(50);
    expect(p.aPagar).toBe(30);
    expect(p.semEmpenhar).toBe(20 + 200);
    expect(p.pago + p.aPagar + p.semEmpenhar).toBe(p.total);
  });

  it("meta legal: pago + restos a pagar contam; só o sem empenho deixa a meta fora da lei", () => {
    const risco = montarPainel(base({ emendas: [em("a", 1, 100, 80, 50), em("b", 2, 200, 0, 0)] }));
    expect(risco.meta.aprovado).toBe(300);
    expect(risco.meta.restosAPagar).toBe(30);
    expect(risco.meta.semEmpenho).toBe(220);
    expect(risco.meta.faltaPagar).toBe(250);
    expect(risco.meta.dentroDaLei).toBe(80);
    expect(risco.meta.atingida).toBe(false);
    expect(risco.meta.pendentes.map((v) => v.nome)).toEqual(["Fulana"]);

    const ok = montarPainel(base({ emendas: [em("a", 1, 100, 100, 40), em("b", 2, 200, 200, 200), em("c", 3, 50, 0, 0, { situacao: "cancelada" })] }));
    expect(ok.meta.atingida).toBe(true);
    expect(ok.meta.restosAPagar).toBe(60);
    expect(ok.meta.faltaPagar).toBe(60);
    expect(ok.meta.semEmpenho).toBe(0);
    expect(ok.meta.vereadoresOk).toBe(1);
  });

  it("valor a executar: aprovado menos todas as impedidas, sem mexer na meta legal", () => {
    const emendas = [em("a", 1, 100, 80, 50), em("b", 2, 200, 0, 0, { situacao: "impedida" }), em("c", 3, 60, 10, 10, { situacao: "impedida" }), em("d", 4, 999, 0, 0, { situacao: "cancelada" })];
    const p = montarPainel(base({ emendas, resumos: { b: { impedimentoConcluido: true } } as never }));
    expect(p.aExecutar).toEqual({ valor: 100, quantidade: 1, impedido: 260, pct: 0.5 });
    expect(p.impedimentos.concluidos.valor + p.impedimentos.emAndamento.valor).toBe(p.aExecutar.impedido);
    expect(p.meta.aprovado).toBe(360);
    expect(montarPainel(base({ emendas, aprovadoInformado: 400 })).aExecutar.valor).toBe(140);
    expect(montarPainel(base({ emendas: [emendas[1]] })).aExecutar.pct).toBeNull();
    const sem = montarPainel(base({ emendas: [emendas[0]] }));
    expect(sem.aExecutar).toEqual({ valor: 100, quantidade: 1, impedido: 0, pct: 0.5 });
  });

  it("mínimo a pagar para o teto de restos: falta pagar menos o teto; vazio sem teto", () => {
    const emendas = [em("a", 1, 100, 80, 50), em("b", 2, 200, 0, 0)];
    expect(montarPainel(base({ emendas })).meta.minimoAPagar).toBeNull();
    const m = montarPainel(base({ emendas, tetoRestos: 100 })).meta;
    expect(m.minimoAPagar).toBe(150);
    expect(montarPainel(base({ emendas, tetoRestos: 1000 })).meta.minimoAPagar).toBe(0);
  });

  it("o valor aprovado informado é a base da meta e pode passar do teto legal", () => {
    const emendas = [em("a", 1, 100, 80, 50), em("b", 2, 200, 0, 0)];
    const m = montarPainel(base({ emendas, aprovadoInformado: 400, tetoValor: 350, tetoRestos: 100 })).meta;
    expect(m.aprovado).toBe(400);
    expect(m.aprovadoOrigem).toBe("informado");
    expect(m.semEmendaCadastrada).toBe(100);
    expect(m.aprovadoAcimaDoTeto).toBe(50);
    expect(m.diferencaParaObrigacao).toBe(50);
    expect(m.faltaPagar).toBe(350);
    expect(m.minimoAPagar).toBe(250);
    expect(m.semEmpenho).toBe(320);
  });

  it("classifica a situação financeira como o filtro da lista", () => {
    const p = montarPainel(base({ emendas: [em("a", 1, 100, 100, 100), em("b", 2, 100, 100, 40), em("c", 3, 100, 60, 0), em("d", 4, 100, 0, 0)] }));
    expect(p.situacoes.map((s) => s.quantidade)).toEqual([1, 1, 1, 1]);
  });

  it("monta a lista de atenção só com o que tem quantidade, mais grave primeiro", () => {
    const p = montarPainel(
      base({ emendas: [em("a", 1, 100, 0, 0)], resumos: { a: { gravidade: "alta", abertas: 2 } as never }, contagens: { propostasPendentes: 3, executadasIncompletas: 0, relatoriosGestao: 0, semSituacao: 0, paradas: 0 } })
    );
    expect(p.atencao.map((a) => a.chave)).toEqual(["altas", "propostas"]);
    expect(p.atencao[0].href).toContain("g=alta");
  });

  it("só mostra o portal quando ele não está publicado", () => {
    expect(montarPainel(base({ portalPublicado: false })).atencao.map((a) => a.chave)).toContain("portal");
    expect(montarPainel(base({ portalPublicado: true })).atencao.map((a) => a.chave)).not.toContain("portal");
    expect(montarPainel(base({ portalPublicado: null })).atencao.map((a) => a.chave)).not.toContain("portal");
  });

  it("calcula o ritmo necessário para fechar o ano", () => {
    const p = montarPainel(
      base({
        emendas: [em("a", 1, 1000, 1000, 300)],
        movimentos: [{ emenda_id: "a", tipo: "pagamento", data: "2026-11-10", valor: 80 }, { emenda_id: "a", tipo: "pagamento", data: "2026-03-10", valor: 220 }],
      })
    );
    expect(p.curva.fracaoHoje).toBeCloseTo(0.3);
    expect(p.curva.semanasRestantes).toBeCloseTo(39 / 7, 5);
    expect(p.curva.necessarioSemanal).toBeCloseTo(700 / (39 / 7), 5);
    expect(p.curva.mediaSemanal).toBeCloseTo(80 / 8);
    expect(p.curva.pontos).toHaveLength(11);
    expect(p.curva.pontos[10].fracao).toBeCloseTo(0.3);
    expect(p.curva.projecaoFim).toBeCloseTo((300 + 10 * (39 / 7)) / 1000);
  });

  it("ritmo mira a meta legal e, sem o limite de restos, o valor a executar (sem impedidas)", () => {
    const emendas = [em("a", 1, 1000, 1000, 300), em("b", 2, 200, 0, 0, { situacao: "impedida" })];
    const sem = montarPainel(base({ emendas })).curva;
    expect(sem.alvo).toMatchObject({ valor: 1000, legal: false });
    expect(sem.necessarioSemanal).toBeCloseTo(700 / (39 / 7), 5);
    const com = montarPainel(base({ emendas, tetoRestos: 400 })).curva;
    expect(com.alvo).toMatchObject({ valor: 600, legal: true });
    expect(com.necessarioSemanal).toBeCloseTo(300 / (39 / 7), 5);
    // na última semana o ritmo é o próprio valor que falta, não um múltiplo dele
    expect(montarPainel(base({ emendas, tetoRestos: 400, hoje: "2026-12-29" })).curva.necessarioSemanal).toBeCloseTo(300);
    expect(montarPainel(base({ emendas, tetoRestos: 5000 })).curva.necessarioSemanal).toBe(0);
  });

  it("pagamento sem data entra no ponto de hoje e é informado à parte", () => {
    const c = montarPainel(base({ emendas: [em("a", 1, 1000, 1000, 300)], movimentos: [{ emenda_id: "a", tipo: "pagamento", data: "2026-03-10", valor: 200 }, { emenda_id: "a", tipo: "pagamento", data: null, valor: 100 }] })).curva;
    expect(c.semData).toEqual({ valor: 100, quantidade: 1 });
    expect(c.pontos[9].fracao).toBeCloseTo(0.2);
    expect(c.pontos[10].fracao).toBeCloseTo(c.fracaoHoje);
  });

  it("impedidas ficam fora das situações, da meta e de todos os percentuais: a referência é o valor a executar", () => {
    const p = montarPainel(
      base({
        emendas: [em("a", 1, 600, 600, 400), em("b", 2, 200, 0, 0), em("c", 3, 200, 50, 0, { situacao: "impedida" })],
        tetoRestos: 100,
        aprovadoInformado: 1000,
      })
    );
    expect(p.aExecutar).toMatchObject({ valor: 800, quantidade: 2, impedido: 200, pct: 0.5 });
    expect(p.situacoes.map((s) => s.quantidade)).toEqual([0, 1, 0, 1]);
    expect(p.situacoes.reduce((s, x) => s + x.valor, 0)).toBe(p.aExecutar.valor);
    expect(p.meta).toMatchObject({ aprovado: 1000, base: 800, pago: 400, restosAPagar: 200, semEmpenho: 200, economia: 0, metaDePagamento: 700, minimoAPagar: 300, faltaPagar: 400 });
    expect(p.meta.pago + p.meta.restosAPagar + p.meta.semEmpenho + p.meta.economia).toBe(p.meta.base);
    expect(p.curva.fracaoHoje).toBeCloseTo(0.5);
    expect(p.tipos.reduce((s, t) => s + t.valor, 0)).toBe(800);
    expect(p.secretarias.reduce((s, x) => s + x.total, 0)).toBe(800);
  });

  it("não projeta o ano que já acabou", () => {
    const p = montarPainel(base({ ano: 2025, emendas: [em("a", 1, 100, 100, 100)] }));
    expect(p.curva.necessarioSemanal).toBeNull();
    expect(p.curva.projecaoFim).toBeNull();
    expect(p.curva.pontos).toHaveLength(12);
  });

  it("conta a emenda na primeira macro-etapa ainda não concluída e aponta o gargalo", () => {
    const fases = (...estados: ("feita" | "pendente")[]) => ({ fases: estados.map((estado, i) => ({ nome: ["Análise técnica", "Termo de parceria", "Empenho", "Pagamento"][i], estado, alerta: false })) });
    const p = montarPainel(
      base({
        emendas: [em("a", 1, 10, 0, 0), em("b", 2, 10, 0, 0), em("c", 3, 10, 0, 0)],
        resumos: { a: fases("feita", "pendente", "pendente", "pendente") as never, b: fases("feita", "pendente", "pendente", "pendente") as never, c: fases("feita", "feita", "feita", "pendente") as never },
      })
    );
    expect(p.funil.find((f) => f.chave === "formalizacao")!.quantidade).toBe(2);
    expect(p.funil.find((f) => f.chave === "pagamento")!.quantidade).toBe(1);
    expect(p.gargalo).toEqual({ nome: "Formalização", quantidade: 2 });
  });

  it("marca o vereador abaixo do mínimo de Saúde", () => {
    const p = montarPainel(base({ emendas: [em("a", 1, 100, 0, 0, { saude: true }), em("b", 2, 100, 0, 0, { vereador_id: "v2" })], vereadores: [{ id: "v1", numero: 1, nome: "A" }, { id: "v2", numero: 2, nome: "B" }], cotaPorVereador: 100 }));
    expect(p.vereadores.find((v) => v.id === "v1")!.saudeOk).toBe(true);
    expect(p.vereadores.find((v) => v.id === "v2")!.saudeOk).toBe(false);
    expect(p.saude.fracao).toBeCloseTo(0.5);
    expect(p.saude.ok).toBe(true);
  });

  it("lista a atividade mais recente primeiro e os prazos em ordem, com o fim do exercício", () => {
    const p = montarPainel(
      base({
        emendas: [em("a", 7, 100, 100, 100)],
        movimentos: [
          { emenda_id: "a", tipo: "empenho", data: "2026-11-01", valor: 100 },
          { emenda_id: "a", tipo: "pagamento", data: "2026-11-21", valor: 100 },
          { emenda_id: "a", tipo: "pagamento", data: "2026-12-30", valor: 5 },
        ],
        execucoes: [{ emenda_id: "a", vigencia_fim: "2026-11-26" }, { emenda_id: "a", vigencia_fim: "2027-05-01" }],
      })
    );
    expect(p.atividade.map((x) => x.tipo)).toEqual(["pagamento", "empenho"]);
    expect(p.atividade[0].quando).toBe("ontem");
    expect(p.prazos.map((x) => x.dias)).toEqual([4, 39]);
    expect(p.prazos[0].titulo).toBe("Vigência do termo termina");
  });

  it("dias entre datas e rótulo de quando", () => {
    expect(diasEntre("2026-11-22", "2026-12-31")).toBe(39);
    expect(diasEntre("2026-11-22", "2026-11-18")).toBe(-4);
    expect(quandoFoi("2026-11-22", "2026-11-22")).toBe("hoje");
    expect(quandoFoi("2026-11-22", "2026-11-15")).toBe("há 7 dias");
    expect(quandoFoi("2026-11-22", "2026-09-01")).toBe("há 2 meses");
  });

  it("quem acompanha só algumas secretarias não é comparado com a conta do município", () => {
    const p = montarPainel(
      base({
        emendas: [em("a", 1, 100, 100, 100), em("b", 2, 100, 60, 0)],
        resumos: { b: { gravidade: "media", abertas: 1 } as never },
        escopo: "Educação",
        municipioEmTodas: false,
        tetoRestos: null,
        aprovadoInformado: null,
        contagens: { pendencias: 1, propostasPendentes: 0, executadasIncompletas: 0, relatoriosGestao: 0, semSituacao: 0, paradas: 0 },
      })
    );
    expect(p.meta.aprovado).toBe(200);
    expect(p.meta.semEmpenho).toBe(40);
    expect(p.meta.metaDePagamento).toBeNull();
    expect(p.meta.municipioEmTodas).toBe(false);
    expect(p.atencao.map((a) => a.chave)).toEqual(["pendencias"]);
  });
});
