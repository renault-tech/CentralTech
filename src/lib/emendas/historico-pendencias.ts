import { areaDaLinha } from "@/lib/emendas/painel-pendencias";

/** Retrato das pendências de um exercício num dia. `chaves` = "nº da emenda|regra" de cada pendência em aberto. */
export type Retrato = {
  data: string;
  total: number;
  alta: number;
  media: number;
  baixa: number;
  emendas_afetadas: number;
  emendas_total: number;
  por_area: Record<string, number>;
  chaves: string[];
};

type EntradaEmenda = { numero: number; situacao: string; pendencias: { regra: string; gravidade: "alta" | "media" | "baixa"; justificativa?: string }[] };

/** Conta o que está em aberto (as justificadas não entram: foram decididas). Emendas canceladas ficam de fora. */
export function montarRetrato(data: string, emendas: EntradaEmenda[]): Retrato {
  const r: Retrato = { data, total: 0, alta: 0, media: 0, baixa: 0, emendas_afetadas: 0, emendas_total: 0, por_area: {}, chaves: [] };
  for (const e of emendas) {
    if (e.situacao === "cancelada") continue;
    r.emendas_total++;
    const abertas = e.pendencias.filter((p) => !p.justificativa);
    if (abertas.length) r.emendas_afetadas++;
    for (const p of abertas) {
      r.total++;
      r[p.gravidade]++;
      const area = areaDaLinha({ regra: p.regra });
      r.por_area[area] = (r.por_area[area] ?? 0) + 1;
      r.chaves.push(`${e.numero}|${p.regra}`);
    }
  }
  return r;
}

export type PontoSerie = {
  data: string;
  total: number;
  alta: number;
  media: number;
  baixa: number;
  /** Surgiram / foram sanadas desde o retrato anterior (nulo no primeiro). */
  surgiram: number | null;
  sanadas: number | null;
  /** Variação por dia desde o retrato anterior (negativa = diminuindo). */
  ritmoDia: number | null;
};

const dias = (a: string, b: string) => Math.max(1, Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000));

/** Série ordenada por data, com o fluxo (surgiram × sanadas) calculado entre retratos consecutivos. */
export function montarSerie(retratos: Retrato[]): PontoSerie[] {
  const ord = [...retratos].sort((a, b) => a.data.localeCompare(b.data));
  return ord.map((r, i) => {
    const ant = ord[i - 1];
    let surgiram: number | null = null;
    let sanadas: number | null = null;
    let ritmoDia: number | null = null;
    if (ant) {
      const antes = new Set(ant.chaves);
      const agora = new Set(r.chaves);
      surgiram = r.chaves.filter((c) => !antes.has(c)).length;
      sanadas = ant.chaves.filter((c) => !agora.has(c)).length;
      ritmoDia = (r.total - ant.total) / dias(ant.data, r.data);
    }
    return { data: r.data, total: r.total, alta: r.alta, media: r.media, baixa: r.baixa, surgiram, sanadas, ritmoDia };
  });
}

/** Resumo de uma frase: tendência no período e ritmo médio por semana. */
export function tendencia(serie: PontoSerie[]): { sentido: "diminuindo" | "aumentando" | "estavel" | "sem_dados"; porSemana: number; variacao: number } {
  if (serie.length < 2) return { sentido: "sem_dados", porSemana: 0, variacao: 0 };
  const a = serie[0];
  const b = serie[serie.length - 1];
  const variacao = b.total - a.total;
  const porSemana = (variacao / dias(a.data, b.data)) * 7;
  return { sentido: variacao === 0 ? "estavel" : variacao < 0 ? "diminuindo" : "aumentando", porSemana, variacao };
}
