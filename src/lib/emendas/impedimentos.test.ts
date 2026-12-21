import { describe, expect, it } from "vitest";

import { addDias, cienciaDoVereadorAnexada, CONFIG_IMPEDIMENTOS_PADRAO, diasDeRegularizacao, estadoDoImpedimento, situacaoInicial } from "./impedimentos";

const base = { resolvido_em: null, situacao: "em_regularizacao" as const, prazo_regularizacao: "2026-12-20", oficio_numero: null, oficio_prazo_resposta: null };

describe("impedimentos", () => {
  it("soma dias atravessando mês e ano", () => {
    expect(addDias("2026-12-20", 15)).toBe("2027-01-04");
    expect(addDias("2026-02-20", 10)).toBe("2026-03-02");
  });
  it("prazo de regularização por tipo; recusa sem prazo vai direto ao ofício", () => {
    expect(diasDeRegularizacao("tecnico", CONFIG_IMPEDIMENTOS_PADRAO)).toBe(15);
    expect(diasDeRegularizacao("legal", CONFIG_IMPEDIMENTOS_PADRAO)).toBe(30);
    expect(situacaoInicial("recusa", CONFIG_IMPEDIMENTOS_PADRAO, "2026-12-06")).toEqual({ situacao: "nao_regularizado", prazoRegularizacao: null });
    expect(situacaoInicial("tecnico", CONFIG_IMPEDIMENTOS_PADRAO, "2026-12-06")).toEqual({ situacao: "em_regularizacao", prazoRegularizacao: "2026-12-21" });
    expect(situacaoInicial("recusa", { ...CONFIG_IMPEDIMENTOS_PADRAO, prazoRecusa: 10 }, "2026-12-06").situacao).toBe("em_regularizacao");
  });
  it("estados", () => {
    expect(estadoDoImpedimento(base, "2026-12-10")).toBe("regularizacao_no_prazo");
    expect(estadoDoImpedimento(base, "2026-12-21")).toBe("regularizacao_vencida");
    expect(estadoDoImpedimento({ ...base, situacao: "regularizado", resolvido_em: "2026-12-12" }, "2026-12-30")).toBe("regularizado");
    const nr = { ...base, situacao: "nao_regularizado" as const, prazo_regularizacao: null };
    expect(estadoDoImpedimento(nr, "2026-12-30")).toBe("aguardando_oficio");
    expect(estadoDoImpedimento({ ...nr, oficio_numero: 3, oficio_prazo_resposta: "2027-01-10" }, "2026-12-30")).toBe("oficio_no_prazo");
    expect(estadoDoImpedimento({ ...nr, oficio_numero: 3, oficio_prazo_resposta: "2027-01-10" }, "2027-01-11")).toBe("oficio_vencido");
    expect(estadoDoImpedimento({ ...nr, oficio_numero: 3, oficio_prazo_resposta: "2027-01-10", resolvido_em: "2027-01-05" }, "2027-01-11")).toBe("encerrado");
  });
});

describe("cienciaDoVereadorAnexada", () => {
  const id = "07dca7c5-75a0-4ed1-b122-e0d32f2396d5";
  it("só vale com o ofício assinado (passo 5) ligado ao próprio impedimento", () => {
    expect(cienciaDoVereadorAnexada(id, [{ tipo: "impedimento", item_chave: "imp_07dca7c575a04ed1b122e0d32f2396d5_p5" }])).toBe(true);
    expect(cienciaDoVereadorAnexada(id, [{ tipo: "impedimento", item_chave: "imp_07dca7c575a04ed1b122e0d32f2396d5_p3" }])).toBe(false);
    expect(cienciaDoVereadorAnexada(id, [{ tipo: "impedimento", item_chave: "imp_00000000000000000000000000000000_p5" }])).toBe(false);
  });
});
