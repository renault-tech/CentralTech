import { arquivosPublicos } from "@/lib/emendas/portal-documentos";
import { situacaoPublica, ultimosLancamentos } from "@/lib/emendas/portal-agregados";
import type { LinhaPortal } from "@/lib/emendas/portal-tipos";

/**
 * O que mudou nas emendas entre duas fotografias do portal (puro). Cada mudança vira uma linha em `emendas.portal_novidades`;
 * o boletim entrega a cada pessoa as que ela ainda não recebeu. Só dado que já está no portal público entra aqui.
 */
export type EstadoBoletim = { ano: number; numero: number; etapa: string; situacao: string; valor: number; empenhado: number; pago: number; documentos: string[] };

export const TIPOS_NOVIDADE = ["pagamento", "empenho", "documento", "impedimento", "impedimento_resolvido", "nova", "valor", "fase", "correcao"] as const;
export type TipoNovidade = (typeof TIPOS_NOVIDADE)[number];

export type Novidade = {
  tipo: TipoNovidade;
  ano: number;
  numero: number;
  vereador: string;
  secretaria: string;
  objeto: string;
  beneficiario: string | null;
  /** Valor da mudança (pago, empenhado, novo valor da emenda…). */
  valor?: number;
  /** Total já pago e valor da emenda no momento da mudança. */
  pagoTotal?: number;
  total?: number;
  /** Nada mais a pagar depois deste pagamento. */
  quitada?: boolean;
  de?: string;
  para?: string;
  documentos?: string[];
};

const TOL = 0.005;
const r2 = (n: number) => Math.round(n * 100) / 100;

export function estadoDe(l: LinhaPortal): EstadoBoletim {
  return { ano: l.ano, numero: l.numero, etapa: l.etapa, situacao: l.situacao, valor: l.valor, empenhado: l.empenhado, pago: l.pago, documentos: arquivosPublicos(l).map((a) => a.id).sort() };
}

export function novidadesEntre(anterior: EstadoBoletim[], atual: LinhaPortal[], nomeEtapa: (c: string) => string): Novidade[] {
  const antes = new Map(anterior.map((e) => [e.numero, e]));
  const out: Novidade[] = [];
  for (const l of atual) {
    const a = antes.get(l.numero);
    const base = { ano: l.ano, numero: l.numero, vereador: l.vereador, secretaria: l.secretaria, objeto: l.objeto, beneficiario: l.beneficiario, pagoTotal: l.pago, total: l.valor };
    if (!a) {
      out.push({ tipo: "nova", ...base, valor: l.valor });
      continue;
    }
    const n = out.length;
    if (Math.abs(l.valor - a.valor) > TOL) out.push({ tipo: "valor", ...base, valor: l.valor, de: String(a.valor), para: String(l.valor) });
    if (l.empenhado > a.empenhado + TOL) out.push({ tipo: "empenho", ...base, valor: r2(l.empenhado - a.empenhado) });
    if (l.pago > a.pago + TOL) out.push({ tipo: "pagamento", ...base, valor: r2(l.pago - a.pago), quitada: situacaoPublica(l) === "paga" });
    if (l.empenhado < a.empenhado - TOL) out.push({ tipo: "correcao", ...base, valor: r2(a.empenhado - l.empenhado), de: "empenhado" });
    if (l.pago < a.pago - TOL) out.push({ tipo: "correcao", ...base, valor: r2(a.pago - l.pago), de: "pago" });
    const impedida = l.situacao === "impedida";
    if (impedida !== (a.situacao === "impedida")) out.push({ tipo: impedida ? "impedimento" : "impedimento_resolvido", ...base });
    const novos = arquivosPublicos(l).filter((d) => !a.documentos.includes(d.id));
    if (novos.length) out.push({ tipo: "documento", ...base, documentos: [...new Set(novos.map((d) => d.nome))] });
    // Mudança de fase só é notícia quando nada mais a explica (empenho e pagamento já dizem a fase).
    if (out.length === n && l.etapa !== a.etapa) out.push({ tipo: "fase", ...base, de: nomeEtapa(a.etapa), para: nomeEtapa(l.etapa) });
  }
  return out;
}

export type Interesse = { vereador?: string | null; secretaria?: string | null; emenda_ano?: number | null; emenda_numero?: number | null };

export function interessa(i: Interesse, x: { ano: number; numero: number; vereador: string; secretaria: string }): boolean {
  if (i.emenda_numero) return x.numero === i.emenda_numero && x.ano === i.emenda_ano;
  return (!i.vereador || x.vereador === i.vereador) && (!i.secretaria || x.secretaria === i.secretaria);
}

/** "nas emendas de Fulano", "nas emendas da secretaria X", "na emenda nº 12/2026" ou "nas emendas impositivas". */
export function nomeDoInteresse(i: Interesse): string {
  if (i.emenda_numero) return `emenda nº ${i.emenda_numero}/${i.emenda_ano}`;
  if (i.vereador && i.secretaria) return `emendas de ${i.vereador} em ${i.secretaria}`;
  if (i.vereador) return `emendas de ${i.vereador}`;
  if (i.secretaria) return `emendas executadas por ${i.secretaria}`;
  return "emendas impositivas";
}

/** Junta mudanças repetidas da mesma emenda (um resumo semanal soma os pagamentos dela numa linha só). */
export function consolidar(ns: Novidade[]): Novidade[] {
  const m = new Map<string, Novidade>();
  for (const n of ns) {
    // Entrou e saiu do impedimento no mesmo período: as duas dividem a chave e fica o último estado.
    const assunto = n.tipo.startsWith("impedimento") ? "impedimento" : n.tipo === "correcao" ? `correcao:${n.de}` : n.tipo;
    const k = `${n.ano}|${n.numero}|${assunto}`;
    const a = m.get(k);
    if (!a) m.set(k, n);
    else if (n.tipo === "pagamento" || n.tipo === "empenho" || n.tipo === "correcao") m.set(k, { ...n, valor: r2((a.valor ?? 0) + (n.valor ?? 0)) });
    else if (n.tipo === "documento") m.set(k, { ...n, documentos: [...new Set([...(a.documentos ?? []), ...(n.documentos ?? [])])] });
    else m.set(k, { ...n, de: a.de ?? n.de });
  }
  return [...m.values()];
}

/** Quando a edição semanal sai: às segundas, ou se já passou uma semana do último envio (segunda perdida não vira duas semanas). */
export function venceHoje(frequencia: string, ultimoEnvio: string | null, agora: Date): boolean {
  if (frequencia !== "semanal") return true;
  const segunda = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/Sao_Paulo" }).format(agora) === "Mon";
  return segunda || (!!ultimoEnvio && agora.getTime() - Date.parse(ultimoEnvio) >= 7 * 86_400_000);
}

/** Novidades de exemplo, tiradas dos lançamentos reais mais recentes (exemplo público e envio de teste). */
export function novidadesDeExemplo(linhas: LinhaPortal[], quantas = 8): Novidade[] {
  const porNumero = new Map(linhas.map((l) => [l.numero, l]));
  return ultimosLancamentos(linhas, quantas).map((x) => {
    const l = porNumero.get(x.numero)!;
    return { tipo: x.tipo, ano: l.ano, numero: l.numero, vereador: l.vereador, secretaria: l.secretaria, objeto: l.objeto, beneficiario: l.beneficiario, valor: x.valor, pagoTotal: l.pago, total: l.valor, quitada: situacaoPublica(l) === "paga" };
  });
}
