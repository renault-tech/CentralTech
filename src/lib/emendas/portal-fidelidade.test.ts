import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { baseDeExecucao, type EntradaEstadoFinanceiro } from "@/lib/emendas/estado-financeiro";
import { situacaoPublica, totais } from "@/lib/emendas/portal-agregados";
import { documentosDaEmenda } from "@/lib/emendas/portal-documentos";
import { montarLinhas, type BrutosPortal, type EmendaBruta } from "@/lib/emendas/portal-montagem";

const emenda = (o: EmendaBruta): EmendaBruta => ({
  id: `id-${o.numero}`, ano: 2026, numero: 1, objeto: "Compra de material", descricao: "Compra de material para a escola", valor: 1000, saude: false, modalidade: "direta", tipo_execucao: "direta",
  etapa: "paga", situacao: "normal", vereador_nome: "Ana", secretaria_nome: "Obras", unidade_codigo: "02.01", unidade_nome: "Obras", natureza_despesa: "3.3.90.30", empenhado: 1000, liquidado: 0, pago: 1000,
  situacao_encerramento: null, saldo_registrado: null, anulacao_solicitada: false, ...o,
});
const montar = (emendas: EmendaBruta[], o: Partial<BrutosPortal> = {}) =>
  montarLinhas({ emendas, ex: null, partidos: new Map(), execucao: new Map(), impedimentos: new Map(), movimentos: new Map(), documentos: new Map(), docsDrive: new Map(), contaReforcada: new Set(), compras: new Map(), ...o });

const conferir = (emendas: EmendaBruta[]) => {
  const t = totais(montar(emendas));
  const b = baseDeExecucao(emendas as unknown as EntradaEstadoFinanceiro[]);
  expect({ indicado: t.indicado, impedido: t.impedido, total: t.total, pago: t.pago, aPagar: t.aPagar, aEmpenhar: t.aEmpenhar }).toEqual({ indicado: b.indicado, impedido: b.impedido, total: b.valor, pago: b.pago, aPagar: b.aPagar, aEmpenhar: b.faltaEmpenhar });
  return t;
};

describe("o portal repete os números do módulo Emendas", () => {
  it("mesma base, pago, a pagar e a empenhar, com impedida, saldo registrado, encerrada e empenho acima do valor", () => {
    const t = conferir([
      emenda({ numero: 1 }),
      emenda({ numero: 2, empenhado: 900, pago: 900, situacao_encerramento: "cumprida_economia" }),
      emenda({ numero: 3, empenhado: 999, pago: 100, saldo_registrado: 1 }),
      emenda({ numero: 4, empenhado: 0, pago: 0, situacao: "impedida" }),
      emenda({ numero: 5, empenhado: 1300, pago: 1300 }),
      emenda({ numero: 6, empenhado: 400, pago: 100 }),
    ]);
    expect(t.naoUtilizado).toBe(101);
  });
  it("concluída por menos que o indicado é Paga, não pagamento parcial", () => {
    const [a, b] = montar([emenda({ numero: 1, empenhado: 900, pago: 900, situacao_encerramento: "cumprida_economia" }), emenda({ numero: 2, empenhado: 900, pago: 900 })]);
    expect([situacaoPublica(a), a.naoUtilizado, a.aEmpenhar]).toEqual(["paga", 100, 0]);
    expect([situacaoPublica(b), b.naoUtilizado, b.aEmpenhar]).toEqual(["parcial", 0, 100]);
  });
  it("não publica a situação interna de encerramento", () => {
    expect(JSON.stringify(montar([emenda({ numero: 1, situacao_encerramento: "cumprida" })]))).not.toMatch(/encerramento|cumprida|saldo_registrado/);
  });
  it("plano publicado pela cópia nova conta como publicado (não aparece como falta)", () => {
    const [l] = montar([emenda({ numero: 1, tipo_execucao: "osc", modalidade: "repasse" })], {
      docsDrive: new Map([["id-1", [{ id: "p", tipo: "plano_trabalho", titulo: "p.pdf", fileId: "x".repeat(30), versao: null, noApp: true }]]]),
      documentos: new Map([["id-1", [{ id: "velho", tipo: "plano_trabalho", rotulo: "Plano", competencia: null, nome: "v.pdf" }]]]),
    });
    const plano = documentosDaEmenda(l).find((d) => d.tipo === "plano_trabalho")!;
    expect(plano.arquivos.map((a) => a.url)).toEqual(["/transparencia/emendas/arquivo/p"]);
  });
});

/** Conferência com um retrato real do banco, fora do repositório: PORTAL_RETRATO=/caminho/real.json npx vitest run portal-fidelidade */
const retrato = process.env.PORTAL_RETRATO;
describe.skipIf(!retrato || !existsSync(retrato))("retrato real", () => {
  it("totais do portal = totais do módulo", () => {
    const { emendas } = JSON.parse(readFileSync(retrato!, "utf8")) as { emendas: EmendaBruta[] };
    const t = conferir(emendas);
    console.log(t);
  });
});
