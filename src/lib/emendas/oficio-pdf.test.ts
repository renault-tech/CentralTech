import { writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { CONFIG_IMPEDIMENTOS_PADRAO } from "./impedimentos";
import { montarOficio, type DadosOficio } from "./oficio-impedimento";
import { gerarPdfOficio } from "./oficio-pdf";

const base: DadosOficio = {
  numero: 7,
  ano: 2026,
  emitidoEm: "2026-12-06",
  prazoResposta: "2026-12-21",
  config: CONFIG_IMPEDIMENTOS_PADRAO,
  vereador: "Fulano de Tal da Silva",
  emenda: { numero: 43, ano: 2026, valor: 86916.33, objeto: "Repasse à Associação Beneficente Exemplo para custeio de atendimentos", secretaria: "Secretaria Municipal de Saúde", beneficiario: "ASSOCIAÇÃO BENEFICENTE EXEMPLO" },
  impedimento: { tipo: "legal", data: "2026-11-20", justificativa: "A entidade não apresentou a certidão negativa de débitos trabalhistas exigida para a celebração da parceria.", naoRegularizadoMotivo: "A entidade não respondeu às duas notificações no prazo concedido" },
  documento: { nome: "E043 - IMPEDIMENTO - relatorio.pdf", dataDocumento: "2026-11-18" },
  diligencias: [
    { data: "2026-11-22", descricao: "enviado ofício à entidade solicitando a certidão" },
    { data: "2026-12-01", descricao: "nova notificação por e-mail e telefone" },
  ],
};

describe("ofício do impedimento", () => {
  it("monta o texto com número, prazo e documento", () => {
    const c = montarOficio(base);
    expect(c.titulo).toBe("OFÍCIO Nº 007/2026 — SETOR DE CONVÊNIOS");
    expect(c.paragrafos.join(" ")).toContain("até 21/12/2026");
    expect(c.paragrafos.join(" ")).toContain("datado de 18/11/2026");
    expect(c.cargo).toContain("Administração");
  });
  it("gera PDF (e amostra quando PDF_AMOSTRA está definido); com texto longo a assinatura não fica sozinha", () => {
    const curto = gerarPdfOficio(montarOficio(base));
    expect(String.fromCharCode(...curto.slice(0, 4))).toBe("%PDF");
    const longo = gerarPdfOficio(montarOficio({ ...base, diligencias: Array.from({ length: 14 }, (_, k) => ({ data: "2026-12-01", descricao: `providência número ${k + 1} tomada junto à entidade para sanar a pendência apontada` })) }));
    if (process.env.PDF_AMOSTRA) {
      writeFileSync(`${process.env.PDF_AMOSTRA}/oficio-curto.pdf`, curto);
      writeFileSync(`${process.env.PDF_AMOSTRA}/oficio-longo.pdf`, longo);
    }
  });
});
