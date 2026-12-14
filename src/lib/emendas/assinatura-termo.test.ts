import { describe, expect, it } from "vitest";
import { assinaturaDoTexto } from "./leitor-cadastro";

describe("assinaturaDoTexto", () => {
  it("usa a data das assinaturas digitais, não a escrita no fecho", () => {
    const t = "Cataguases, 20 de março de 2026. Assinado de forma digital Dados: 2026.03.24 13:49:50 Data: 24/03/2026 12:14:18-0300 Data: 24/03/2026 12:37:33-0300";
    expect(assinaturaDoTexto(t, "2026-12-14")).toEqual({ data: "2026-03-24", origem: "assinatura_digital" });
  });
  it("com várias assinaturas vale a última e ignora ano lido errado pelo OCR", () => {
    const t = "Dados: 2006.03.24 13:48 Data: 24/03/2026 12:14:18 Data: 25/03/2026 09:00:00";
    expect(assinaturaDoTexto(t, "2026-12-14")?.data).toBe("2026-03-25");
  });
  it("sem assinatura digital cai para a data escrita", () => {
    expect(assinaturaDoTexto("Cataguases, 20 de março de 2026.", "2026-12-14")).toEqual({ data: "2026-03-20", origem: "data_escrita" });
  });
  it("sem data nenhuma não inventa", () => {
    expect(assinaturaDoTexto("Termo sem data.", "2026-12-14")).toBeNull();
  });
});
