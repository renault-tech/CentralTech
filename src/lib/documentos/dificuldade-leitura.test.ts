import { describe, expect, it } from "vitest";

import { mensagemDificuldade } from "./dificuldade-leitura";

describe("mensagemDificuldade", () => {
  it("cita o que não foi lido e o arquivo", () => {
    const m = mensagemDificuldade("nao_achou", "a data do parecer", "parecer.pdf");
    expect(m).toContain("a data do parecer");
    expect(m).toContain("parecer.pdf");
  });
  it("tem texto para cada motivo", () => {
    for (const k of ["sem_texto", "ocr_falhou", "nao_achou", "erro"] as const) expect(mensagemDificuldade(k, "x").length).toBeGreaterThan(20);
  });
});
