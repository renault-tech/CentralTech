import { describe, expect, it } from "vitest";
import { objetoResumido } from "./objeto-resumido";

describe("objetoResumido", () => {
  it("vazio e nulo", () => {
    expect(objetoResumido(null)).toBe("");
    expect(objetoResumido("   ")).toBe("");
  });
  it("corta antes do CNPJ e tira o prefixo de reforço", () => {
    expect(objetoResumido("Reforço da dotação orçamentária para repasse ao Hospital de Cataguases, CNPJ 12.345.678/0001-90, para custeio")).toBe("Repasse ao Hospital de Cataguases");
  });
  it("corta no primeiro ponto final", () => {
    expect(objetoResumido("Aquisição de uniformes escolares. Serão distribuídos nas escolas municipais da zona rural.")).toBe("Aquisição de uniformes escolares");
  });
  it("limita o tamanho em palavra inteira com reticências", () => {
    const r = objetoResumido("Aquisição de equipamentos de informática e mobiliário para as unidades administrativas e escolares do município inteiro", 60);
    expect(r.length).toBeLessThanOrEqual(60);
    expect(r.endsWith("…")).toBe(true);
    expect(r).not.toMatch(/\s…$/);
  });
  it("texto curto fica como está", () => {
    expect(objetoResumido("Reforma da praça central")).toBe("Reforma da praça central");
  });
});
