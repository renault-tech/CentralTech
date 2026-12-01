import { describe, expect, it } from "vitest";

import { itensHabilitacao, progressoHabilitacao } from "@/lib/emendas/habilitacao";
import type { ItemChecklist } from "@/types/emendas";

const item = (tipo: "osc" | "ente", chave: string, ordem: number, condicao: ItemChecklist["condicao"] = null): ItemChecklist => ({ tipo, chave, nome: chave, referencia_legal: null, condicao, ordem, ativo: true });
const CATALOGO = [item("osc", "estatuto", 10), item("osc", "plano", 20), item("osc", "par_tec", 30), item("osc", "par_jur", 40), item("osc", "termo", 50), item("ente", "cnes", 10, "saude"), item("ente", "rateio", 20, "consorcio"), item("ente", "oficio", 5)];

describe("habilitação", () => {
  it("tira os itens que têm linha própria e separa os pareceres", () => {
    const r = itensHabilitacao("osc", CATALOGO, { saude: false, consorcio: false });
    expect(r.map((i) => i.chave)).toEqual(["estatuto", "par_tec", "par_jur"]);
    expect(r.map((i) => i.grupo)).toEqual(["documentacao", "pareceres", "pareceres"]);
  });
  it("itens condicionais só entram quando se aplicam", () => {
    expect(itensHabilitacao("ente", CATALOGO, { saude: false, consorcio: false }).map((i) => i.chave)).toEqual(["oficio"]);
    expect(itensHabilitacao("ente", CATALOGO, { saude: true, consorcio: false }).map((i) => i.chave)).toEqual(["oficio", "cnes"]);
  });
  it("execução direta não tem habilitação", () => {
    expect(itensHabilitacao("direta", CATALOGO, { saude: false, consorcio: false })).toEqual([]);
  });
  it("conta só o que tem documento ligado", () => {
    const itens = itensHabilitacao("osc", CATALOGO, { saude: false, consorcio: false });
    const p = progressoHabilitacao(itens, [{ tipo: "habilitacao", item_chave: "estatuto" }, { tipo: "habilitacao", item_chave: "par_tec" }, { tipo: "termo", item_chave: null }]);
    expect(p).toEqual({ documentacao: { feitos: 1, total: 1 }, pareceres: { feitos: 1, total: 2 } });
  });
});
