import { describe, expect, it } from "vitest";

import { acrescentarSugestoes, buscarTexto, chaveDoTexto, sugerirIdenticos, caixaDeDoisPontos, mesclarSugestoes, sobrepoe, caixaUtil, cpfValido, faltaConferir, sugerirTarjas, type LinhaOcr, type Tarja } from "@/lib/documentos/tarja";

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

describe("nome sem rótulo, CPF aproximado e mesclar", () => {
  it("acha nome de pessoa mesmo sem rótulo (primeiro nome comum + sobrenomes)", () => {
    const s = sugerirTarjas(1, [linha("Emitido para Daniel Renault de Castro em 12/11/2026")], 1000, 1400);
    expect(s.find((t) => t.tipo === "nome")?.texto).toBe("Daniel Renault de Castro");
  });
  it("acha nome em MAIÚSCULAS e ignora palavra solta", () => {
    expect(sugerirTarjas(1, [linha("CLIENTE LEANDRA OLIVEIRA DELGADO")], 1000, 1400).some((t) => t.tipo === "nome")).toBe(true);
    expect(sugerirTarjas(1, [linha("Rua Maria s/n centro")], 1000, 1400).some((t) => t.tipo === "nome")).toBe(false);
  });
  it("pega o valor da linha de baixo quando o rótulo está sozinho na linha", () => {
    const s = sugerirTarjas(1, [linha("NOME / RAZÃO SOCIAL", 100), linha("Zenóbio Pimenta Alves", 200)], 1000, 1400);
    expect(s.find((t) => t.tipo === "nome")?.texto).toBe("Zenóbio Pimenta Alves");
  });
  it("sugere CPF formatado mesmo com dígito verificador errado ou letra no lugar do número", () => {
    expect(sugerirTarjas(1, [linha("CPF 529.982.247-26")], 1000, 1400).some((t) => t.tipo === "cpf")).toBe(true);
    expect(sugerirTarjas(1, [linha("CPF 529.982.247-2S")], 1000, 1400).some((t) => t.tipo === "cpf")).toBe(true);
  });
  const t = (id: string, x: number, o: Partial<Tarja> = {}): Tarja => ({ id, pagina: 1, caixa: { x, y: 0.1, w: 0.2, h: 0.02 }, tipo: "cpf", ativa: false, ...o });
  it("sobrepoe reconhece a mesma área", () => {
    expect(sobrepoe(t("a", 0.1).caixa, t("b", 0.12).caixa)).toBe(true);
    expect(sobrepoe(t("a", 0.1).caixa, t("b", 0.6).caixa)).toBe(false);
  });
  it("acrescentar mantém as pendentes e descarta só o que cai em área já marcada", () => {
    const r = acrescentarSugestoes([t("a", 0.1, { revisar: true }), t("b", 0.5, { ativa: true })], [t("n1", 0.1, { revisar: true }), t("n2", 0.8, { revisar: true })]);
    expect(r.map((x) => x.id)).toEqual(["a", "b", "n2"]);
  });
  it("procurar de novo não desfaz o que já foi decidido", () => {
    const atuais = [t("s-1", 0.1, { ativa: true }), t("s-2", 0.5, { revisar: true }), t("m-1", 0.8, { tipo: null, ativa: true })];
    const novas = [t("n-1", 0.1, { revisar: true, ativa: false }), t("n-2", 0.5, { revisar: true }), t("n-3", 0.3, { revisar: true })];
    const r = mesclarSugestoes(atuais, novas);
    expect(r.find((x) => x.id === "s-1")?.ativa).toBe(true); // decidida: continua preta
    expect(r.some((x) => x.id === "n-1")).toBe(false); // em cima de uma decidida: descartada
    expect(r.some((x) => x.id === "s-2")).toBe(false); // pendente antiga: substituída
    expect(r.some((x) => x.id === "n-2")).toBe(true);
    expect(r.some((x) => x.id === "n-3")).toBe(true);
    expect(r.some((x) => x.id === "m-1")).toBe(true);
  });
});

describe("CPF por rótulo e rótulos de formulário", () => {
  it("acha o CPF depois do rótulo, sem pontuação, com espaços ou dígito errado", () => {
    expect(sugerirTarjas(1, [linha("CPF: 52998224725")], 1000, 1400).some((t) => t.tipo === "cpf")).toBe(true);
    expect(sugerirTarjas(1, [linha("CPF/CNPJ 529 982 247 25 emitente")], 1000, 1400).some((t) => t.tipo === "cpf")).toBe(true);
    expect(sugerirTarjas(1, [linha("CPF 529982247-26")], 1000, 1400).some((t) => t.tipo === "cpf")).toBe(true);
  });
  it("não trata CNPJ como CPF", () => {
    expect(sugerirTarjas(1, [linha("CPF/CNPJ: 12.345.678/0001-90")], 1000, 1400).some((t) => t.tipo === "cpf")).toBe(false);
  });
  it("pega o número na linha de baixo quando só o rótulo CPF está na linha de cima", () => {
    const s = sugerirTarjas(1, [linha("CPF", 100), linha("529.982.247-25 Rua das Flores", 200)], 1000, 1400);
    expect(s.some((t) => t.tipo === "cpf")).toBe(true);
  });
  it("rótulo de formulário abaixo de “Nome” não vira nome de pessoa", () => {
    const s = sugerirTarjas(1, [linha("NOME", 100), linha("Número do Documento", 200)], 1000, 1400);
    expect(s.some((t) => t.tipo === "nome")).toBe(false);
  });
});

describe("coisas idênticas valem da mesma forma", () => {
  const leit = (linhas: LinhaOcr[]) => ({ linhas, largura: 1000, altura: 1400 });
  it("o mesmo nome em outras linhas e páginas é encontrado, mesmo com um erro de OCR", () => {
    const p1 = [linha("Destinatário: Daniel Renault de Castro", 100), linha("Serviço prestado a Daniel Renault de Castro hoje", 300)];
    const p2 = [linha("Responsavel Daniel Renaut de Castro", 100)];
    const achadas = sugerirTarjas(1, p1, 1000, 1400);
    const iguais = sugerirIdenticos(achadas, new Map([[1, [leit(p1)]], [2, [leit(p2)]]]));
    expect(iguais.filter((t) => t.pagina === 1).length).toBeGreaterThanOrEqual(2);
    expect(iguais.some((t) => t.pagina === 2)).toBe(true);
  });
  it("nome abreviado (só as duas primeiras palavras) também entra", () => {
    const p1 = [linha("Nome: Daniel Renault de Castro", 100)];
    const p2 = [linha("assinado por Daniel Renault", 100)];
    const iguais = sugerirIdenticos(sugerirTarjas(1, p1, 1000, 1400), new Map([[1, [leit(p1)]], [2, [leit(p2)]]]));
    expect(iguais.some((t) => t.pagina === 2)).toBe(true);
  });
  it("chave ignora acento, caixa e pontuação", () => {
    expect(chaveDoTexto("João  DA Silva,")).toBe(chaveDoTexto("joao da silva"));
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
