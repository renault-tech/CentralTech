import { describe, expect, it } from "vitest";

import { buscarTexto, caixaDeDoisPontos, caixaUtil, cpfValido, faltaConferir, sugerirTarjas, type LinhaOcr } from "@/lib/documentos/tarja";

const linha = (texto: string, y0 = 100): LinhaOcr => ({
  palavras: texto.split(" ").map((t, i) => ({ texto: t, x0: 50 + i * 100, y0, x1: 140 + i * 100, y1: y0 + 20 })),
});

describe("cpfValido", () => {
  it("confere os dígitos verificadores", () => {
    expect(cpfValido("529.982.247-25")).toBe(true);
    expect(cpfValido("52998224725")).toBe(true);
    expect(cpfValido("529.982.247-26")).toBe(false);
    expect(cpfValido("111.111.111-11")).toBe(false);
  });
});

describe("sugerirTarjas", () => {
  it("acha CPF formatado e ignora número de 11 dígitos que não é CPF", () => {
    const s = sugerirTarjas(1, [linha("portador do CPF 529.982.247-25 residente"), linha("processo 12345678901 aberto", 300)], 1000, 1400);
    expect(s.filter((t) => t.tipo === "cpf")).toHaveLength(1);
    expect(s[0].caixa.y).toBeCloseTo(100 / 1400, 1);
  });
  it("acha RG pelo rótulo e pelo formato MG", () => {
    const s = sugerirTarjas(1, [linha("RG 12.345.678 SSP/MG", 200), linha("identidade MG-12.345.678", 400)], 1000, 1400);
    expect(s.filter((t) => t.tipo === "rg").length).toBeGreaterThanOrEqual(2);
  });
  it("acha RG com prefixo MG depois do rótulo e com o último caractere mal lido pelo OCR", () => {
    const s = sugerirTarjas(1, [linha("CPF 529.982.247-25, RG MG-12.345.67é", 200)], 1000, 1400);
    const rgs = s.filter((t) => t.tipo === "rg");
    expect(rgs.length).toBeGreaterThan(0);
    expect(rgs.some((t) => /12\.345\.67/.test(t.texto ?? ""))).toBe(true);
  });
  it("acha telefone e e-mail, e desmarca os do rodapé", () => {
    const s = sugerirTarjas(2, [linha("telefone (32) 99999-1234 e-mail fulano@exemplo.com", 200), linha("contato (32) 3421-0000 saude@cataguases.mg.gov.br", 1360)], 1000, 1400);
    const corpo = s.filter((t) => t.caixa.y < 0.5);
    const rodape = s.filter((t) => t.caixa.y > 0.9);
    expect(corpo.every((t) => t.ativa)).toBe(true);
    expect(corpo.map((t) => t.tipo).sort()).toEqual(["email", "telefone"]);
    expect(rodape.length).toBeGreaterThan(0);
    expect(rodape.every((t) => !t.ativa)).toBe(true);
  });
  it("não tarja CNPJ, datas nem número de termo", () => {
    const s = sugerirTarjas(1, [linha("CNPJ 17.702.499/0001-81 termo 070-2026 em 10/11/2026 valor R$ 1.234,56")], 1000, 1400);
    expect(s).toHaveLength(0);
  });
  it("mantém as caixas dentro da página", () => {
    const s = sugerirTarjas(1, [{ palavras: [{ texto: "a@b.com", x0: 900, y0: 1380, x1: 1000, y1: 1400 }] }], 1000, 1400);
    for (const t of s) {
      expect(t.caixa.x + t.caixa.w).toBeLessThanOrEqual(1.0000001);
      expect(t.caixa.y + t.caixa.h).toBeLessThanOrEqual(1.0000001);
    }
  });
});

describe("CPF parcial, nome e busca de texto", () => {
  it("acha CPF mascarado com asterisco, mas não um número comum", () => {
    const s = sugerirTarjas(1, [linha("CPF ***.456.789-** do tomador"), linha("123.456.***-** outro", 300), linha("processo 123.456.789-00 aberto", 500)], 1000, 1400);
    expect(s.filter((t) => t.tipo === "cpf_parcial")).toHaveLength(2);
  });
  it("acha o nome depois do rótulo e corta no CPF", () => {
    const s = sugerirTarjas(1, [linha("Destinatário: Daniel Renault de Castro CPF ***.456.789-**")], 1000, 1400);
    const n = s.find((t) => t.tipo === "nome");
    expect(n?.texto).toBe("Daniel Renault de Castro");
  });
  it("não trata como nome uma palavra solta depois do rótulo", () => {
    expect(sugerirTarjas(1, [linha("Nome: Cataguases")], 1000, 1400).some((t) => t.tipo === "nome")).toBe(false);
  });
  it("procura o texto digitado sem diferenciar acento, caixa e pontuação", () => {
    const l = [linha("Emitido para DANIEL, Renault e família")];
    expect(buscarTexto(1, l, 1000, 1400, "daniel renault")).toHaveLength(1);
    expect(buscarTexto(1, l, 1000, 1400, "Renault")).toHaveLength(1);
    expect(buscarTexto(1, l, 1000, 1400, "joão")).toHaveLength(0);
    expect(buscarTexto(1, l, 1000, 1400, "  ")).toHaveLength(0);
    expect(buscarTexto(1, l, 1000, 1400, "Renault")[0].revisar).toBeUndefined();
  });
});

describe("caixas e conferência", () => {
  it("caixa de dois pontos aceita qualquer ordem e fica dentro da página", () => {
    const c = caixaDeDoisPontos(0.6, 0.5, 0.2, 0.3);
    expect(c).toEqual({ x: 0.2, y: 0.3, w: expect.closeTo(0.4, 5), h: expect.closeTo(0.2, 5) });
    expect(caixaDeDoisPontos(-1, -1, 2, 2)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });
  it("clique sem arrastar não vira tarja", () => {
    expect(caixaUtil(caixaDeDoisPontos(0.5, 0.5, 0.5, 0.5))).toBe(false);
    expect(caixaUtil({ x: 0.1, y: 0.1, w: 0.3, h: 0.03 })).toBe(true);
  });
  it("lista as páginas ainda não vistas", () => {
    expect(faltaConferir(4, new Set([1, 3]))).toEqual([2, 4]);
    expect(faltaConferir(2, new Set([1, 2]))).toEqual([]);
  });
});
