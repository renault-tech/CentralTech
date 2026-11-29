import { describe, expect, it } from "vitest";

import type { FaseCalculada } from "@/lib/emendas/fases";
import { documentosDeComprovacao } from "@/lib/emendas/encerramento";
import { documentosEmFalta, motivoDocumentacaoIncompleta, motivoPrestacaoAntecipada } from "@/lib/emendas/travas-documentos";

const fase = (nome: string, etapa: string, situacao: string, parcial = false) => ({ fase: { nome, etapa }, situacao, parcial }) as unknown as FaseCalculada;

describe("motivoPrestacaoAntecipada", () => {
  it("libera quando todas as fases anteriores estão cumpridas (a prestação e o encerramento ficam de fora)", () => {
    const f = [fase("Termo", "plano_trabalho", "concluida"), fase("Repasse", "paga", "concluida"), fase("Execução", "paga", "concluida"), fase("Prestação de contas", "prestacao_contas", "pendente"), fase("Encerramento", "concluida", "pendente")];
    expect(motivoPrestacaoAntecipada(f)).toBeNull();
  });
  it("bloqueia e cita as fases que faltam", () => {
    const f = [fase("Termo", "plano_trabalho", "concluida"), fase("Repasse", "paga", "pendente"), fase("Execução e monitoramento", "paga", "em_andamento"), fase("Prestação de contas", "prestacao_contas", "pendente")];
    expect(motivoPrestacaoAntecipada(f)).toMatch(/Faltam: Repasse, Execução e monitoramento/);
  });
  it("fase concluída só em parte ainda bloqueia; fase que não se aplica não", () => {
    expect(motivoPrestacaoAntecipada([fase("Empenho", "empenhada", "concluida", true)])).toMatch(/Empenho/);
    expect(motivoPrestacaoAntecipada([fase("Extrato", "plano_trabalho", "nao_se_aplica")])).toBeNull();
  });
  it("sem fases calculadas não bloqueia por engano", () => {
    expect(motivoPrestacaoAntecipada(null)).toBeNull();
  });
});

describe("documentação em ordem", () => {
  it("execução direta exige nota fiscal e atesto; repasse exige a prestação de contas", () => {
    expect(documentosEmFalta({ exigidosFaltando: [], tipo: "direta", ligados: ["nota_fiscal"] })).toEqual(["Atesto de recebimento"]);
    expect(documentosEmFalta({ exigidosFaltando: [], tipo: "ente", ligados: ["nota_fiscal", "atesto"] })).toEqual(["Prestação de contas aprovada"]);
  });
  it("soma o que a lei exige e ainda falta", () => {
    expect(documentosEmFalta({ exigidosFaltando: [{ tipo: "termo", rotulo: "Termo de fomento" }], tipo: "osc", ligados: ["prestacao_contas"] })).toEqual(["Termo de fomento"]);
  });
  it("mensagem cita a ação e limita a lista", () => {
    expect(motivoDocumentacaoIncompleta([], "concluir")).toBeNull();
    expect(motivoDocumentacaoIncompleta(["A", "B"], "conciliar")).toBe("Para conciliar os valores, a documentação precisa estar em ordem. Faltam: A, B.");
    expect(motivoDocumentacaoIncompleta(["1", "2", "3", "4", "5", "6"], "concluir")).toMatch(/e mais 2\.$/);
  });
});

describe("documentosDeComprovacao", () => {
  it("nota fiscal e atesto aparecem em todos; prestação só no repasse; obrigatório conforme o tipo", () => {
    expect(documentosDeComprovacao("direta").map((d) => [d.tipo, d.obrigatorio])).toEqual([["nota_fiscal", true], ["atesto", true]]);
    expect(documentosDeComprovacao("osc").map((d) => [d.tipo, d.obrigatorio])).toEqual([["nota_fiscal", false], ["atesto", false], ["prestacao_contas", true]]);
  });
});
