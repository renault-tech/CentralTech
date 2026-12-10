import { describe, expect, it } from "vitest";

import { montarRetrato, montarSerie, tendencia } from "@/lib/emendas/historico-pendencias";

const p = (regra: string, gravidade: "alta" | "media" | "baixa" = "media", justificativa?: string) => ({ regra, gravidade, justificativa });

describe("histórico de pendências", () => {
  it("conta só o que está em aberto e ignora canceladas e justificadas", () => {
    const r = montarRetrato("2026-12-10", [
      { numero: 1, situacao: "ativa", pendencias: [p("a", "alta"), p("b", "baixa", "ok")] },
      { numero: 2, situacao: "cancelada", pendencias: [p("a")] },
      { numero: 3, situacao: "ativa", pendencias: [] },
    ]);
    expect(r).toMatchObject({ total: 1, alta: 1, emendas_afetadas: 1, emendas_total: 2, chaves: ["1|a"] });
  });
  it("calcula surgiram, sanadas e ritmo entre retratos", () => {
    const mk = (data: string, chaves: string[]) => ({ data, total: chaves.length, alta: 0, media: chaves.length, baixa: 0, emendas_afetadas: 0, emendas_total: 0, por_area: {}, chaves });
    const s = montarSerie([mk("2026-12-10", ["1|a", "2|a", "3|b"]), mk("2026-12-08", ["1|a", "2|a", "4|c", "5|c"])]);
    expect(s[0].surgiram).toBeNull();
    expect(s[1]).toMatchObject({ surgiram: 1, sanadas: 2, ritmoDia: -0.5 });
    expect(tendencia(s)).toMatchObject({ sentido: "diminuindo", variacao: -1 });
  });
  it("sem dois retratos não há tendência", () => {
    expect(tendencia([]).sentido).toBe("sem_dados");
  });
});

import { abaDaRegra } from "@/lib/emendas/painel-pendencias";

describe("aba da pendência", () => {
  it("leva cada pendência à aba onde ela se resolve", () => {
    expect(abaDaRegra("relatorio_gestao:2026")).toBe("documentacao");
    expect(abaDaRegra("pago_maior")).toBe("financeiro");
    expect(abaDaRegra("data_fora_de_ordem:extrato>paga")).toBe("fases");
    expect(abaDaRegra("sem_conta")).toBe("parceria");
    expect(abaDaRegra("regra_nova")).toBe("pendencias");
  });
});
