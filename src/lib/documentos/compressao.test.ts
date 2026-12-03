import { describe, expect, it } from "vitest";

import { ALVO_HABILITACAO_BYTES, escolherResultado, formatarMB, pdfTemTexto, precisaComprimir } from "@/lib/documentos/compressao";

describe("compressão de habilitação", () => {
  it("só comprime o que passa de 5 MB", () => {
    expect(precisaComprimir(ALVO_HABILITACAO_BYTES)).toBe(false);
    expect(precisaComprimir(ALVO_HABILITACAO_BYTES + 1)).toBe(true);
  });
  it("só usa o comprimido se for menor", () => {
    expect(escolherResultado(10, 4)).toEqual({ usar: "comprimido", economia: 6 });
    expect(escolherResultado(10, 12).usar).toBe("original");
    expect(escolherResultado(10, null).usar).toBe("original");
  });
  it("formata megabytes com vírgula", () => {
    expect(formatarMB(5 * 1024 * 1024)).toBe("5,0 MB");
    expect(formatarMB(1.5 * 1024 * 1024)).toBe("1,5 MB");
  });
  it("distingue PDF digital de escaneado pelo texto das páginas", () => {
    expect(pdfTemTexto([120, 95, 3])).toBe(true);
    expect(pdfTemTexto([0, 2, 1])).toBe(false);
    expect(pdfTemTexto([])).toBe(false);
  });
});
