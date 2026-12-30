import { describe, expect, it } from "vitest";
import { verificarCoerencia } from "./coerencia";
import type { CalculoEmenda } from "./resumo";

const base = (c: Partial<CalculoEmenda>): CalculoEmenda =>
  ({ fases: [], pendencias: [], conformidade: [], suspensa: false, aguardandoInicio: false, conformidadeEmFalta: [], documentosFaltando: [], cumprida: null, impedimentoTipos: [], ...c }) as CalculoEmenda;
const item = (codigo: string) => ({ codigo, nome: codigo, exigencia: "", aplica: true, ok: false });

describe("verificarCoerencia", () => {
  it("aceita conformidade e pendência de publicidade iguais", () => {
    const c = base({
      conformidade: [item("IX")] as CalculoEmenda["conformidade"],
      conformidadeEmFalta: ["IX"],
      pendencias: [{ regra: "publicidade_incompleta", motivos: [{ chave: "publicidade_incompleta:IX", rotulo: "" }] }] as CalculoEmenda["pendencias"],
    });
    expect(verificarCoerencia({ numero: 1, situacao: "normal" }, c)).toEqual([]);
  });
  it("acusa item na Conformidade sem pendência", () => {
    const c = base({ conformidade: [item("XIV")] as CalculoEmenda["conformidade"], conformidadeEmFalta: ["XIV"] });
    expect(verificarCoerencia({ numero: 2, situacao: "normal" }, c)).toHaveLength(1);
  });
  it("emenda impedida não pode ser cobrada em nenhuma tela", () => {
    const c = base({ suspensa: true, conformidadeEmFalta: ["IX"], documentosFaltando: [{ tipo: "termo", rotulo: "" }] });
    expect(verificarCoerencia({ numero: 3, situacao: "impedida" }, c).length).toBeGreaterThanOrEqual(2);
  });
});
