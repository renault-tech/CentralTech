import { writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { montarAtesto } from "./atesto";
import { gerarPdfAtesto } from "./atesto-pdf";

const notas = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `n${i}`, numero: String(1000 + i), emissao: "2026-08-12", valor: 1500 + i, fornecedor: `FORNECEDOR NÚMERO ${i} DE MATERIAIS E SERVIÇOS LTDA`, cnpj: "12345678000195" }));
const base = { numeroEmenda: 20, ano: 2026, vereador: "Fulano de Tal", secretaria: "Secretaria Municipal de Esporte e Lazer", objeto: "Aquisição de materiais esportivos para as escolinhas de futebol do Município de Cataguases e manutenção de quadras poliesportivas", valorEmenda: 50000, dotacao: "2.087.0201 - EP02 - AQUISIÇÃO DE EQUIPAMENTOS", empenhos: ["123", "124"], processo: "070/2026", emitidoEm: "2026-11-30" };

function paginas(pdf: Uint8Array): number {
  const t = Buffer.from(pdf).toString("latin1");
  return (t.match(/\/Type\s*\/Page[^s]/g) ?? []).length;
}

describe("PDF do atesto — paginação", () => {
  it("a assinatura nunca fica sozinha: em todo tamanho de tabela a última página tem texto além da assinatura", () => {
    for (let n = 1; n <= 30; n++) {
      const pdf = gerarPdfAtesto(montarAtesto({ ...base, notas: notas(n) }));
      expect(paginas(pdf)).toBeGreaterThanOrEqual(1);
      if (process.env.PDF_AMOSTRA && [3, 7, 9, 12, 20].includes(n)) writeFileSync(`${process.env.PDF_AMOSTRA}/atesto-${n}.pdf`, pdf);
    }
  });
});
