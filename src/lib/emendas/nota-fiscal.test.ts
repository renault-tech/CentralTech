import { describe, expect, it } from "vitest";

import { montarAtesto, valorPorExtenso } from "./atesto";
import { lerNotaFiscalDoTexto, podeGerarAtesto, validarNota } from "./nota-fiscal";

const DANFE = `RECEBEMOS DE COMERCIAL ALFA LTDA OS PRODUTOS E/OU SERVIÇOS CONSTANTES DA NOTA FISCAL ELETRÔNICA INDICADA AO LADO
NF-e Nº 000.012.345 SÉRIE 1
DESTINATÁRIO MUNICÍPIO DE CATAGUASES CNPJ 17.702.499/0001-81
EMITENTE COMERCIAL ALFA LTDA CNPJ 12.345.678/0001-95
DATA DE EMISSÃO 12/08/2026
VALOR TOTAL DA NOTA R$ 12.345,67`;

describe("leitura da nota fiscal", () => {
  it("propõe os campos de uma DANFE e ignora o CNPJ da Prefeitura", () => {
    expect(lerNotaFiscalDoTexto(DANFE)).toEqual({ numero: "12345", emissao: "2026-08-12", valor: 12345.67, fornecedor: "COMERCIAL ALFA LTDA", cnpj: "12345678000195" });
  });
  it("não inventa o que não achou", () => {
    expect(lerNotaFiscalDoTexto("texto qualquer")).toEqual({ numero: null, emissao: null, valor: null, fornecedor: null, cnpj: null });
  });
});

describe("regras do atesto", () => {
  it("só libera com notas anexadas e todas conferidas", () => {
    expect(podeGerarAtesto(0, 0).pode).toBe(false);
    expect(podeGerarAtesto(2, 1).motivo).toMatch(/1 nota/);
    expect(podeGerarAtesto(2, 2)).toEqual({ pode: true, motivo: null });
  });
  it("valida a nota conferida", () => {
    expect(validarNota({ numero: "", emissao: "2026-01-01", valor: 1, fornecedor: "x" })).toMatch(/número/);
    expect(validarNota({ numero: "1", emissao: "2026-01-01", valor: 0, fornecedor: "x" })).toMatch(/valor/);
    expect(validarNota({ numero: "1", emissao: "2026-01-01", valor: 1, fornecedor: "x" })).toBeNull();
  });
});

describe("valor por extenso", () => {
  it.each([
    [1, "um real"],
    [12.5, "doze reais e cinquenta centavos"],
    [100, "cem reais"],
    [1500, "mil e quinhentos reais"],
    [2_583_661.43, "dois milhões, quinhentos e oitenta e três mil, seiscentos e sessenta e um reais e quarenta e três centavos"],
    [0.01, "um centavo"],
  ])("%s", (v, esperado) => expect(valorPorExtenso(v)).toBe(esperado));
});

describe("texto do atesto", () => {
  const base = { numeroEmenda: 20, ano: 2026, vereador: "Fulano", secretaria: "Secretaria Municipal de Esporte", objeto: "Aquisição de materiais", valorEmenda: 20000, dotacao: null, empenhos: ["123"], processo: "070/2026", emitidoEm: "2026-11-30" };
  const nota = { id: "n", numero: "12345", emissao: "2026-08-12", valor: 15000, fornecedor: "ALFA", cnpj: "12345678000195" };
  it("relaciona as notas, soma e registra a economia, sem nome de secretário", () => {
    const c = montarAtesto({ ...base, notas: [nota, { ...nota, id: "m", numero: "12346", valor: 3000 }] });
    expect(c.abertura).toContain("Emenda Impositiva nº 20/2026");
    expect(c.abertura).toContain("as notas fiscais abaixo relacionadas");
    expect(c.tabela.linhas).toHaveLength(2);
    expect(c.total.replace(/\u00a0/g, " ")).toBe("Total das notas fiscais: R$ 18.000,00");
    expect(c.complementos.join(" ")).toContain("constitui economia");
    expect(c.local).toBe("Cataguases, 30 de novembro de 2026.");
    expect(c.cargo).toBe("Secretário(a) Municipal de Esporte");
  });
  it("sem economia quando as notas somam o valor da emenda", () => {
    const c = montarAtesto({ ...base, notas: [{ ...nota, valor: 20000 }] });
    expect(c.abertura).toContain("a nota fiscal abaixo relacionada");
    expect(c.complementos.join(" ")).not.toContain("economia");
  });
});
