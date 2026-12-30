import "server-only";

import { calcularEmendasDoExercicio } from "@/lib/emendas/calculos";
import { familiaDaRegra } from "@/lib/emendas/ciclo/entendimentos";
import { carregarPreparacao } from "@/lib/emendas/ciclo/carregar";
import { listarEmendasEmCache } from "@/lib/emendas/dados";
import { abertas } from "@/lib/emendas/pendencias";
import type { Exercicio } from "@/types/emendas";

/** Quantas emendas do exercício estão em cada cobrança agora (pendências abertas + apontamentos da planilha da Câmara). */
export async function emendasPorRegra(ex: Exercicio): Promise<Record<string, number>> {
  const [emendas, preparacao] = await Promise.all([listarEmendasEmCache(ex.ano), carregarPreparacao(ex).catch(() => null)]);
  const calc = emendas.length ? await calcularEmendasDoExercicio(emendas, ex) : new Map();
  const n: Record<string, number> = {};
  const somar = (regras: string[]) => {
    for (const r of new Set(regras.map(familiaDaRegra))) n[r] = (n[r] ?? 0) + 1;
  };
  for (const c of calc.values()) somar(abertas(c.pendencias).map((p) => p.regra));
  // Depois que as emendas entram no cadastro, valem as pendências: a planilha deixa de contar.
  if (!emendas.length) for (const l of preparacao?.linhas ?? []) somar(l.apontamentos.map((a) => a.regra));
  return n;
}
