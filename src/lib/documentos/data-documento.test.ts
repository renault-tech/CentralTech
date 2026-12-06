import { describe, expect, it } from "vitest";

import { extrairDataDocumento } from "./data-documento";

const HOJE = "2026-12-06";

describe("data do documento", () => {
  it("lê data numérica e por extenso", () => {
    expect(extrairDataDocumento("Ofício emitido em 18/11/2026.", HOJE).data).toBe("2026-11-18");
    expect(extrairDataDocumento("Cataguases, 6 de dezembro de 2026.", HOJE).data).toBe("2026-12-06");
    expect(extrairDataDocumento("Cataguases, 06 de MARÇO de 2026", HOJE).data).toBe("2026-03-06");
    expect(extrairDataDocumento("Data: 05.10.2026", HOJE).data).toBe("2026-10-05");
  });
  it("prefere a data da assinatura (Cataguases, …) às de prazo e vencimento", () => {
    const t = "Certidão válida até 30/12/2026. Prazo para resposta: 15/12/2026. Texto longo ".padEnd(300, "x") + " Cataguases, 18 de novembro de 2026.";
    const r = extrairDataDocumento(t, HOJE);
    expect(r.data).toBe("2026-11-18");
    expect(r.confianca).toBe("alta");
  });
  it("ignora datas inválidas ou futuras e devolve vazio quando não há data", () => {
    expect(extrairDataDocumento("em 31/02/2026", HOJE).data).toBeNull();
    expect(extrairDataDocumento("em 10/01/2027", HOJE).data).toBeNull();
    expect(extrairDataDocumento("documento sem nenhuma data", HOJE)).toEqual({ data: null, confianca: "nenhuma", candidatas: [] });
  });
  it("confiança baixa quando há várias datas sem pista", () => {
    const r = extrairDataDocumento("Reunião de 10/05/2026 e outra de 12/06/2026 sem mais nada", HOJE);
    expect(r.confianca).toBe("baixa");
    expect(r.candidatas.length).toBe(2);
  });
});
