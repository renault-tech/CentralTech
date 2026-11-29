import { describe, expect, it } from "vitest";

import { pastaExiste, pastasPrevistas } from "@/lib/documentos/modulos";

describe("pastas previstas por módulo", () => {
  it("cria a pasta do módulo antes das categorias", () => {
    const p = pastasPrevistas();
    const iEmendas = p.findIndex((x) => x.modulo === "emendas" && x.categoria === "");
    const iOriginais = p.findIndex((x) => x.modulo === "emendas" && x.categoria === "originais");
    expect(iEmendas).toBeGreaterThanOrEqual(0);
    expect(iEmendas).toBeLessThan(iOriginais);
  });
  it("Frotas e Imóveis têm só a pasta do módulo por enquanto", () => {
    const p = pastasPrevistas();
    expect(p.filter((x) => x.modulo === "frotas")).toHaveLength(1);
    expect(p.filter((x) => x.modulo === "imoveis")).toHaveLength(1);
  });
  it("recusa módulo ou categoria inventados", () => {
    expect(pastaExiste("emendas", "publicada")).toBe(true);
    expect(pastaExiste("emendas", "")).toBe(true);
    expect(pastaExiste("frotas", "publicada")).toBe(false);
    expect(pastaExiste("compras", "")).toBe(false);
    expect(pastaExiste("__proto__", "")).toBe(false);
  });
});
