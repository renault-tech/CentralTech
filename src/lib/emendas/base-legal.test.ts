import { describe, expect, it } from "vitest";

import { baseCurta } from "./base-legal";

describe("baseCurta", () => {
  it("fica só com a primeira norma até o artigo", () => {
    expect(baseCurta("Lei Orgânica de Cataguases, art. 98, §§ 9º, 11, 12 e 15; CF, art. 166, §§ 9º a 11 (por simetria)")).toBe("LOM, art. 98");
    expect(baseCurta("Lei 13.019, art. 69")).toBe("Lei 13.019, art. 69");
    expect(baseCurta("IN TCE-MG 05/2025, art. 7º e § 2º; Recomendação MPC-MG 01/2025")).toBe("IN TCE-MG 05/2025, art. 7º");
  });
  it("sem artigo, usa a primeira parte, cortada se longa", () => {
    expect(baseCurta("Orientação da CGM").length).toBeLessThanOrEqual(34);
    expect(baseCurta("Uma norma com um nome extremamente comprido sem artigo nenhum").endsWith("…")).toBe(true);
  });
});
