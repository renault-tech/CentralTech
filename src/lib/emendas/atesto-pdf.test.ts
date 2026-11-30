import { writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { montarAtesto } from "./atesto";
import { gerarPdfAtesto } from "./atesto-pdf";

describe("PDF do atesto", () => {
  it("gera um PDF com papel timbrado (e uma amostra quando PDF_AMOSTRA está definido)", () => {
    const c = montarAtesto({
      numeroEmenda: 20, ano: 2026, vereador: "Fulano de Tal", secretaria: "Secretaria Municipal de Esporte e Lazer",
      objeto: "Aquisição de materiais esportivos para as escolinhas de futebol do Município de Cataguases",
      valorEmenda: 20000, dotacao: "2.087.0201 - EP02 - AQUISIÇÃO DE EQUIPAMENTOS", empenhos: ["123", "124"], processo: "070/2026",
      notas: [
        { id: "a", numero: "12345", emissao: "2026-08-12", valor: 15000, fornecedor: "COMERCIAL ALFA DE MATERIAIS ESPORTIVOS LTDA", cnpj: "12345678000195" },
        { id: "b", numero: "12346", emissao: "2026-08-20", valor: 3000.5, fornecedor: "BETA SERVIÇOS", cnpj: null },
      ],
      emitidoEm: "2026-11-30",
    });
    const pdf = gerarPdfAtesto(c);
    expect(String.fromCharCode(...pdf.slice(0, 4))).toBe("%PDF");
    if (process.env.PDF_AMOSTRA) writeFileSync(`${process.env.PDF_AMOSTRA}/atesto-amostra.pdf`, pdf);
  });
});
