import { describe, expect, it } from "vitest";
import { palavra, qtd } from "./plural";

describe("quantidade com a palavra certa", () => {
  it("singular, plural e plural irregular", () => {
    expect(qtd(1, "emenda")).toBe("1 emenda");
    expect(qtd(0, "emenda")).toBe("0 emendas");
    expect(qtd(1234, "imóvel", "imóveis")).toBe("1.234 imóveis");
    expect(palavra(2, "parceria")).toBe("parcerias");
  });
});
