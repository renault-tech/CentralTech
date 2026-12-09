import { describe, expect, it } from "vitest";
import { FILTRO_VAZIO, casaBusca, mostraSituacao, mostraTipo, temFiltro } from "./aprovacoes-filtro";

const item = { emenda_numero: 195, emenda_objeto: "Aquisição de materiais para a Educação", autor_nome: "Raphael", textos: ["Correção de lançamento", "4991/2026"] };

describe("filtro de aprovações", () => {
  it("sem filtro passa tudo", () => {
    expect(casaBusca(item, FILTRO_VAZIO)).toBe(true);
    expect(temFiltro(FILTRO_VAZIO)).toBe(false);
  });
  it("busca exige todas as palavras, sem acento e caixa", () => {
    expect(casaBusca(item, { ...FILTRO_VAZIO, q: "educacao correcao" })).toBe(true);
    expect(casaBusca(item, { ...FILTRO_VAZIO, q: "195" })).toBe(true);
    expect(casaBusca(item, { ...FILTRO_VAZIO, q: "4991" })).toBe(true);
    expect(casaBusca(item, { ...FILTRO_VAZIO, q: "saude" })).toBe(false);
  });
  it("autor exato", () => {
    expect(casaBusca(item, { ...FILTRO_VAZIO, autor: "Raphael" })).toBe(true);
    expect(casaBusca(item, { ...FILTRO_VAZIO, autor: "Outra" })).toBe(false);
  });
  it("tipo e situação", () => {
    expect(mostraTipo({ ...FILTRO_VAZIO, tipo: "documentos" }, "propostas")).toBe(false);
    expect(mostraTipo(FILTRO_VAZIO, "propostas")).toBe(true);
    expect(mostraSituacao({ ...FILTRO_VAZIO, situacao: "aguardando" }, "decididos")).toBe(false);
  });
});
