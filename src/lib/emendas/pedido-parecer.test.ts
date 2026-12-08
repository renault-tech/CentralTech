import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { CONFIG_IMPEDIMENTOS_PADRAO } from "@/lib/emendas/impedimentos";
import { montarPedidoParecer } from "@/lib/emendas/pedido-parecer";
import { gerarPdfOficio } from "@/lib/emendas/oficio-pdf";

const base = {
  data: "2026-12-08",
  config: CONFIG_IMPEDIMENTOS_PADRAO,
  vereador: "Fulano de Tal",
  emenda: { numero: 12, ano: 2026, valor: 50000, objeto: "Aquisição de equipamentos", secretaria: "Saúde", beneficiario: "Associação X" },
  impedimento: { numero: 1, tipo: "legal" as const, data: "2026-11-20", justificativa: "Entidade sem certidão negativa." },
  documento: { nome: "Ofício 12.pdf", dataDocumento: "2026-11-18" },
  diligencias: [{ data: "2026-11-25", descricao: "foi enviado e-mail à entidade." }],
};

describe("pedido de parecer à Procuradoria", () => {
  it("monta o texto com os dados da emenda, o documento e as diligências", () => {
    const c = montarPedidoParecer(base);
    expect(c.titulo).toMatch(/SOLICITAÇÃO DE PARECER/);
    expect(c.destinatario[0]).toMatch(/Procuradoria/);
    expect(c.data).toMatch(/8 de dezembro de 2026/);
    expect(c.dados.find(([r]) => r === "Emenda")?.[1]).toMatch(/12\/2026/);
    const texto = c.paragrafos.join(" ");
    expect(texto).toMatch(/Entidade sem certidão/);
    expect(texto).toMatch(/18\/11\/2026/);
    expect(texto).toMatch(/25\/11\/2026, foi enviado e-mail à entidade/);
    expect(texto).toMatch(/solicitamos a manifestação/);
  });
  it("cada tipo tem a sua pergunta e sem documento/diligências o texto continua válido", () => {
    for (const tipo of ["tecnico", "legal", "recusa"] as const) {
      const c = montarPedidoParecer({ ...base, impedimento: { ...base.impedimento, tipo }, documento: null, diligencias: [] });
      expect(c.paragrafos.length).toBe(2);
    }
  });
  it("gera um PDF", () => {
    const pdf = gerarPdfOficio(montarPedidoParecer(base));
    expect(pdf.length).toBeGreaterThan(1000);
  });
});
