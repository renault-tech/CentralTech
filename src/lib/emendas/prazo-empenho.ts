/**
 * Prazo de empenho (31/12 do exercício): é ALERTA, não pendência. A faixa do cabeçalho do módulo mostra os dias que faltam
 * só na reta final do ano. Regra pura e testada em `prazo-empenho.test.ts`.
 */
import { estadoFinanceiro } from "@/lib/emendas/estado-financeiro";
import type { EmendaResumo } from "@/types/emendas";

/** A faixa aparece quando faltam, no máximo, estes dias para o prazo. */
export const DIAS_DA_FAIXA = 60;
const DIA = 86_400_000;

/** Dias de `hoje` (AAAA-MM-DD) até 31/12 do exercício; negativo se o prazo já passou. */
export function diasParaPrazoEmpenho(hoje: string, ano: number): number {
  return Math.round((Date.UTC(ano, 11, 31) - Date.parse(`${hoje.slice(0, 10)}T00:00:00Z`)) / DIA);
}

export type NivelPrazo = "atencao" | "urgente";

/** Nível visual: atenção até 31 dias; urgente a partir de 10 dias. Fora da janela (ou prazo já vencido) não há faixa. */
export function nivelDoPrazo(dias: number): NivelPrazo | null {
  if (dias < 0 || dias > DIAS_DA_FAIXA) return null;
  return dias <= 10 ? "urgente" : "atencao";
}

export type ResumoPrazoEmpenho = { dias: number; nivel: NivelPrazo; semEmpenho: number; parcial: number; valorFalta: number };

/** Emendas que ainda precisam de empenho (já descontados saldo registrado e encerradas), separadas em "sem empenho" e "parcial". */
export function resumoDoPrazoEmpenho(hoje: string, ano: number, emendas: EmendaResumo[]): ResumoPrazoEmpenho | null {
  const dias = diasParaPrazoEmpenho(hoje, ano);
  const nivel = nivelDoPrazo(dias);
  if (!nivel) return null;
  let semEmpenho = 0;
  let parcial = 0;
  let valorFalta = 0;
  for (const e of emendas) {
    if (e.situacao === "cancelada" || e.situacao === "impedida") continue;
    const falta = estadoFinanceiro(e).faltaEmpenhar;
    if (falta <= 0.005) continue;
    valorFalta += falta;
    if (e.empenhado <= 0.005) semEmpenho++;
    else parcial++;
  }
  if (semEmpenho + parcial === 0) return null;
  return { dias, nivel, semEmpenho, parcial, valorFalta };
}
