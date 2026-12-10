import { describe, expect, it } from "vitest";
import { datasForaDeOrdem } from "./fases";
import type { FaseCalculada } from "./fases";

const f = (chave: string, data: string, derivacao: string | null = null) =>
  ({ fase: { chave, derivacao }, situacao: "concluida", origem: "manual", data } as unknown as FaseCalculada);

describe("datasForaDeOrdem com documento saneador", () => {
  it("plano/documentação refeitos depois do termo não são pendência", () => {
    expect(datasForaDeOrdem([f("plano", "2026-11-06"), f("termo", "2026-09-21", "termo")])).toHaveLength(0);
    expect(datasForaDeOrdem([f("documentacao", "2026-08-31"), f("termo", "2026-08-28", "termo")])).toHaveLength(0);
  });
  it("outras ordens erradas continuam acusadas", () => {
    expect(datasForaDeOrdem([f("processo", "2026-11-06"), f("termo", "2026-09-21", "termo")])).toHaveLength(1);
  });
});
