import { describe, expect, it } from "vitest";

import { montarDespachoSaneador, montarTermoAditivoConta, saneamentosDaEmenda } from "@/lib/emendas/saneamento";

const base = { emendaId: "e1", docs: [], linhas: ["termo", "plano_trabalho", "extrato"] as const, execucao: null };

describe("saneamento dentro da etapa", () => {
  it("sem irregularidade não aparece nada", () => {
    expect(saneamentosDaEmenda({ ...base, linhas: [...base.linhas], pendencias: [] })).toEqual([]);
  });

  it("conta fora de banco público: o quadro aparece na linha do termo, com o novo termo bloqueado até o aditivo", () => {
    const [q] = saneamentosDaEmenda({ ...base, linhas: [...base.linhas], pendencias: [{ regra: "conta_banco_nao_oficial" }] });
    expect(q.tipoLinha).toBe("termo");
    expect(q.passos.map((p) => p.chave)).toEqual(["aditivo", "novo", "cadastro"]);
    expect(q.passos[0].feito).toBe(false);
    expect(q.passos[1].bloqueio).toBeTruthy();
  });

  it("com o aditivo anexado, o novo termo libera; só conta como feito se for mais novo que o aditivo", () => {
    const aditivo = { tipo: "termo_aditivo" as const, criado_em: "2026-12-02T10:00:00Z" };
    const [antes] = saneamentosDaEmenda({ ...base, linhas: [...base.linhas], pendencias: [{ regra: "conta_banco_nao_oficial" }], docs: [aditivo, { tipo: "termo", criado_em: "2026-03-12T10:00:00Z" }] });
    expect(antes.passos[0].feito).toBe(true);
    expect(antes.passos[1].bloqueio).toBeUndefined();
    expect(antes.passos[1].feito).toBe(false);
    const [depois] = saneamentosDaEmenda({ ...base, linhas: [...base.linhas], pendencias: [{ regra: "conta_banco_nao_oficial" }], docs: [aditivo, { tipo: "termo", criado_em: "2026-12-05T10:00:00Z" }] });
    expect(depois.passos[1].feito).toBe(true);
  });

  it("repasse antes do extrato: despacho saneador na linha do extrato", () => {
    const [q] = saneamentosDaEmenda({ ...base, linhas: [...base.linhas], pendencias: [{ regra: "data_fora_de_ordem:paga", motivos: [{ chave: "data_fora_de_ordem:extrato>paga" }] }] });
    expect(q.tipoLinha).toBe("extrato");
    expect(q.passos.map((p) => p.tipoDoc)).toEqual(["extrato_saneador", undefined]);
  });

  it("pendência justificada não abre o quadro", () => {
    expect(saneamentosDaEmenda({ ...base, linhas: [...base.linhas], pendencias: [{ regra: "conta_banco_nao_oficial", justificada: true }] })).toEqual([]);
  });
});

describe("textos gerados", () => {
  const d = { data: "2026-12-08", emenda: { numero: 43, ano: 2026, valor: 50000, objeto: "Objeto", secretaria: "Saúde", beneficiario: "Entidade X", cnpj: "00.000.000/0001-00" }, termo: "070/2026", vigencia: { inicio: "2026-07-20", fim: "2027-07-20" }, conta: "Itaú ag 1 cc 2", extratoEm: "2026-08-01", setor: "Setor", cargo: "Secretário" };
  it("termo aditivo deixa a conta nova em branco", () => {
    const c = montarTermoAditivoConta(d);
    expect(c.dados.find(([k]) => k.startsWith("Conta nova"))?.[1]).toMatch(/_{5,}/);
    expect(c.titulo).toContain("070/2026");
  });
  it("despacho cita o termo e o extrato", () => {
    const c = montarDespachoSaneador(d);
    expect(c.assunto).toContain("070/2026");
    expect(c.dados.some(([k, v]) => k === "Extrato publicado em" && v.includes("2026"))).toBe(true);
  });
});
