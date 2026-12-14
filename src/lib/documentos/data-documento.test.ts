import { describe, expect, it } from "vitest";

import { extrairDataDocumento } from "./data-documento";

const HOJE = "2026-12-06";

describe("data do documento: fecho do termo × datas citadas de passagem", () => {
  it("emenda 80: vale o fecho (30/07), não o início do cronograma (01/08)", () => {
    const t = "Cronograma de Trabalho Programação Valor Duração Início Término Material Esportivo R$ 3.000,00 01/08/2026 21/12/2026 Total " + "texto ".repeat(800) + "Município de Cataguases-MG, 30 de Julho de 2026. José Henriques Prefeito";
    const r = extrairDataDocumento(t, "2026-12-14");
    expect(r.data).toBe("2026-07-30");
    expect(r.confianca).toBe("alta");
  });
  it("emenda 209: vale o fecho (30/06), não a portaria publicada em 01 de março", () => {
    const t = "gestora conforme Portaria n.º 125/2026, publicada no Jornal Cataguases de 01 de março de 2026, p.5. " + "texto ".repeat(800) + "Município de Cataguases-MG, 30 de junho de 2026. José Henriques";
    expect(extrairDataDocumento(t, "2026-12-14").data).toBe("2026-06-30");
  });
});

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
