import { describe, expect, it } from "vitest";

import { glosaAguardaDevolucao, glosaDaLinha, impedimentoDaDecisaoReforcada, podePrestacaoReforcada, registroDaLinha, validarGlosa, validarRegistroContaIrregular } from "./conta-irregular";
import { pendencias } from "./pendencias";

describe("quando a prestação reforçada vale (saída B)", () => {
  it("tudo empenhado e tudo pago: vale", () => {
    expect(podePrestacaoReforcada({ valor: 20000, empenhado: 20000, pago: 20000 }).pode).toBe(true);
  });
  it("nada pago: corrige a conta por aditivo", () => {
    const r = podePrestacaoReforcada({ valor: 10000, empenhado: 0, pago: 0 });
    expect(r.pode).toBe(false);
    expect(r.motivo).toMatch(/Nada foi pago/);
  });
  it("empenhado e não pago, ou parcialmente pago: aditivo (decisão do dono)", () => {
    expect(podePrestacaoReforcada({ valor: 10000, empenhado: 10000, pago: 0 }).pode).toBe(false);
    expect(podePrestacaoReforcada({ valor: 10000, empenhado: 10000, pago: 4000 }).pode).toBe(false);
  });
  it("falta empenhar: não vale; saldo registrado ou emenda encerrada com economia: vale", () => {
    expect(podePrestacaoReforcada({ valor: 10000, empenhado: 6000, pago: 6000 }).pode).toBe(false);
    expect(podePrestacaoReforcada({ valor: 10000, empenhado: 6000, pago: 6000, situacao_encerramento: "cumprida_economia" }).pode).toBe(true);
    expect(podePrestacaoReforcada({ valor: 10000, empenhado: 6000, pago: 6000, saldo_registrado: 4000 }).pode).toBe(true);
  });
});

describe("registro e glosa", () => {
  it("o motivo precisa de explicação e a data não pode ser futura", () => {
    expect(validarRegistroContaIrregular({ motivo: "curto", em: "2026-12-14", hoje: "2026-12-14" })).toMatch(/Explique/);
    expect(validarRegistroContaIrregular({ motivo: "Conta aberta no Sicredi; valor integralmente gasto.", em: "2026-12-15", hoje: "2026-12-14" })).toMatch(/futura/);
    expect(validarRegistroContaIrregular({ motivo: "Conta aberta no Sicredi; valor integralmente gasto.", em: "2026-12-14", hoje: "2026-12-14" })).toBeNull();
  });
  it("lê as linhas do banco (numeric chega como texto)", () => {
    const linha = { id: "x", conta_irregular_em: "2026-12-14", conta_irregular_motivo: "m", conta_irregular_conta: "Sicredi", conta_irregular_valor: "20000.00", conta_irregular_referencia: null, valor_glosado: "150.50", glosa_observacao: "sem nota", glosa_devolvida_em: null };
    expect(registroDaLinha(linha)?.valor).toBe(20000);
    expect(glosaDaLinha(linha).valor).toBe(150.5);
    expect(registroDaLinha({ ...linha, conta_irregular_em: null })).toBeNull();
    expect(glosaDaLinha(null).valor).toBeNull();
  });
  it("glosa: valor ≥ 0, explicação obrigatória e devolução só com valor", () => {
    expect(validarGlosa({ valor: -1, observacao: null, devolvidaEm: null })).toMatch(/negativo/);
    expect(validarGlosa({ valor: 100, observacao: "", devolvidaEm: null })).toMatch(/Explique/);
    expect(validarGlosa({ valor: 0, observacao: null, devolvidaEm: "2026-12-14" })).toMatch(/Informe o valor/);
    expect(validarGlosa({ valor: 100, observacao: "despesa sem nexo", devolvidaEm: null })).toBeNull();
    expect(validarGlosa({ valor: 0, observacao: null, devolvidaEm: null })).toBeNull();
  });
  it("glosa sem devolução gera pendência; devolvida, não", () => {
    expect(glosaAguardaDevolucao({ valor: 100, observacao: "x", devolvidaEm: null })).toBe(true);
    expect(glosaAguardaDevolucao({ valor: 100, observacao: "x", devolvidaEm: "2026-12-20" })).toBe(false);
    expect(glosaAguardaDevolucao({ valor: 0, observacao: null, devolvidaEm: null })).toBe(false);
    expect(glosaAguardaDevolucao({ valor: null, observacao: null, devolvidaEm: null })).toBe(false);
  });
  it("decidir a prestação reforçada exige extratos integrais e glosa apurada (pode ser zero)", () => {
    const g = { valor: null, observacao: null, devolvidaEm: null };
    expect(impedimentoDaDecisaoReforcada({ reforcada: false, extratosAnexados: false, glosa: g })).toBeNull();
    expect(impedimentoDaDecisaoReforcada({ reforcada: true, extratosAnexados: false, glosa: g })).toMatch(/extratos/);
    expect(impedimentoDaDecisaoReforcada({ reforcada: true, extratosAnexados: true, glosa: g })).toMatch(/valor glosado/);
    expect(impedimentoDaDecisaoReforcada({ reforcada: true, extratosAnexados: true, glosa: { ...g, valor: 0 } })).toBeNull();
  });
});

describe("pendências da conta irregular", () => {
  const emenda = { ano: 2026, numero: 19, valor: 20000, empenhado: 20000, pago: 20000, situacao: "normal", etapa: "paga", impedimentos_abertos: 0, tipo_execucao: "osc", modalidade: "repasse", objeto: "Repasse de recursos ao clube para custeio", vereador_id: "v", beneficiario_categoria: "osc" };
  const execucao = { numero_termo: "069/2026", vigencia_fim: "2027-05-20", data_publicacao_extrato: "2026-06-01", conta_bancaria: "SICREDI - 0247 - Conta: 89593-0" };
  const conformidade = { itens: [], relatorios: [], contaRepetida: false };
  const base = { emenda: emenda as never, fases: [], execucao, exercicio: null, temParecer: false, conformidade, hoje: "2026-12-14" };
  const regras = (extra: object) => pendencias({ ...base, ...extra }).map((p) => p.regra);

  it("sem registro, a conta em banco não oficial continua pendente", () => {
    expect(regras({})).toContain("conta_banco_nao_oficial");
  });
  const reg = { em: "2026-12-14", motivo: "m", conta: null, valor: 20000, referencia: null };
  it("com registro, some a pendência da conta; os extratos só são pendência no período da prestação", () => {
    // vigência até 20/05/2027: em 14/12/2026 ainda é execução, a prestação não abriu
    const r = regras({ contaIrregular: reg, docsLigados: [] });
    expect(r).not.toContain("conta_banco_nao_oficial");
    expect(r).not.toContain("conta_irregular_extratos");
    // depois do fim da vigência (prestação a entregar)
    expect(regras({ contaIrregular: reg, docsLigados: [], hoje: "2027-06-01" })).toContain("conta_irregular_extratos");
    // prazo (fim + 90 dias) vencido: atrasada, continua pendência
    expect(regras({ contaIrregular: reg, docsLigados: [], hoje: "2027-09-30" })).toContain("conta_irregular_extratos");
    // prestação entregue ou em análise sem os extratos: ainda falta a prova
    expect(regras({ contaIrregular: reg, docsLigados: [], hoje: "2027-06-01", prestacaoSituacao: "entregue" })).toContain("conta_irregular_extratos");
    expect(regras({ contaIrregular: reg, docsLigados: [], hoje: "2027-06-01", prestacaoSituacao: "em_analise" })).toContain("conta_irregular_extratos");
    // decidida: não há mais o que cobrar
    expect(regras({ contaIrregular: reg, docsLigados: [], hoje: "2027-06-01", prestacaoSituacao: "aprovada" })).not.toContain("conta_irregular_extratos");
    expect(regras({ contaIrregular: reg, docsLigados: [], hoje: "2027-06-01", prestacaoSituacao: "rejeitada" })).not.toContain("conta_irregular_extratos");
  });
  it("sem datas do cronograma não há período de prestação para cobrar", () => {
    expect(regras({ contaIrregular: reg, docsLigados: [], hoje: "2027-06-01", execucao: { ...execucao, vigencia_fim: null } })).not.toContain("conta_irregular_extratos");
  });
  it("com extratos anexados, não sobra pendência da conta", () => {
    const r = regras({ contaIrregular: { em: "2026-12-14", motivo: "m", conta: null, valor: 20000, referencia: null }, docsLigados: ["extratos_integrais"], hoje: "2027-06-01" });
    expect(r).not.toContain("conta_banco_nao_oficial");
    expect(r).not.toContain("conta_irregular_extratos");
  });
  it("glosa não devolvida gera pendência alta; devolvida, não", () => {
    const aberta = pendencias({ ...base, glosa: { valor: 300, observacao: "sem nexo", devolvidaEm: null } }).find((p) => p.regra === "glosa_a_devolver");
    expect(aberta?.gravidade).toBe("alta");
    expect(regras({ glosa: { valor: 300, observacao: "sem nexo", devolvidaEm: "2026-12-20" } })).not.toContain("glosa_a_devolver");
  });
});

import { mascararConta } from "./conta-irregular";

describe("conta mascarada no portal", () => {
  it("mostra só os 4 últimos dígitos do número da conta e preserva banco e agência", () => {
    expect(mascararConta("SICREDI - 0247 - Conta: 89593-0")).toBe("SICREDI - 0247 - Conta: •••5930");
    expect(mascararConta("SICOOB 4149 CONTA 71902-1")).toBe("SICOOB 4149 CONTA •••9021");
    expect(mascararConta("Banco Sicredi – Agência 0247 – Conta 376734")).toBe("Banco Sicredi – Agência 0247 – Conta •••6734");
  });
  it("sem número de conta reconhecível devolve o texto; vazio devolve nulo", () => {
    expect(mascararConta("conta a abrir")).toBe("conta a abrir");
    expect(mascararConta(null)).toBeNull();
  });
});
