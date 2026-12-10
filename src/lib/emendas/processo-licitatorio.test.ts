import { describe, expect, it } from "vitest";
import { mascararProcessos, normalizarProcessos } from "./processo-licitatorio";

describe("processo licitatório", () => {
  it("aceita um ou vários números e padroniza", () => {
    expect(normalizarProcessos("53")).toEqual({ ok: true, valor: "53" });
    expect(normalizarProcessos(" 053 , 180;180 ")).toEqual({ ok: true, valor: "53; 180" });
    expect(normalizarProcessos("")).toEqual({ ok: true, valor: null });
    expect(normalizarProcessos(null)).toEqual({ ok: true, valor: null });
  });
  it("recusa texto, ano e barra", () => {
    expect(normalizarProcessos("122/2026").ok).toBe(false);
    expect(normalizarProcessos("Pregão 55").ok).toBe(false);
    expect(normalizarProcessos("1234567").ok).toBe(false);
  });
  it("a máscara deixa só dígitos e separador", () => {
    expect(mascararProcessos("53 180")).toBe("53; 180");
    expect(mascararProcessos("Pregão 53,180")).toBe("53; 180");
  });
});
