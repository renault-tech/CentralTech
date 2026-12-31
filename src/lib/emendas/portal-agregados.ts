import type { LinhaPortal } from "@/lib/emendas/portal-tipos";
import type { TipoExecucao } from "@/types/emendas";

/**
 * Cálculos do painel público (puros, rodam no navegador sobre as emendas já recebidas).
 * Tudo que o painel mostra sai daqui, para os números de todos os gráficos baterem entre si.
 */

export type SituacaoPublica = "paga" | "parcial" | "empenhada" | "aguardando" | "impedida";

export const SITUACOES_PUBLICAS: { chave: SituacaoPublica; nome: string; explicacao: string }[] = [
  { chave: "paga", nome: "Paga", explicacao: "Tudo o que foi contratado ou repassado já foi pago." },
  { chave: "parcial", nome: "Pagamento parcial", explicacao: "Parte do valor já foi paga; o restante está em execução." },
  { chave: "empenhada", nome: "Empenhada", explicacao: "O valor foi reservado (empenhado) e aguarda a entrega ou o pagamento." },
  { chave: "aguardando", nome: "Aguardando empenho", explicacao: "Ainda em preparação: plano de trabalho, documentação ou processo de compra." },
  { chave: "impedida", nome: "Com impedimento", explicacao: "Execução suspensa por impedimento técnico, legal ou de documentação." },
];

const TOL = 0.005;

/** Paga = nada mais a pagar nem a empenhar. Vale também quando custou menos que o indicado: o saldo aparece em "Não utilizado". */
export function situacaoPublica(l: Pick<LinhaPortal, "valor" | "pago" | "empenhado" | "situacao" | "aPagar" | "aEmpenhar">): SituacaoPublica {
  if (l.situacao === "impedida") return "impedida";
  if (l.pago > TOL && l.aPagar <= TOL && l.aEmpenhar <= TOL) return "paga";
  if (l.pago > TOL) return "parcial";
  if (l.empenhado > TOL) return "empenhada";
  return "aguardando";
}

/**
 * Partes do VALOR A EXECUTAR (`total` = indicado − emendas com impedimento): pago, empenhado a pagar, a empenhar e não utilizado.
 * Os números já chegam prontos em cada linha, calculados por `estadoFinanceiro` (a regra do módulo Emendas): aqui só se soma.
 */
export type Partes = { pago: number; aPagar: number; aEmpenhar: number; naoUtilizado: number; total: number; indicado: number; impedido: number };

export function partes(l: Pick<LinhaPortal, "valor" | "pago" | "situacao" | "aPagar" | "aEmpenhar" | "naoUtilizado">): Partes {
  if (l.situacao === "impedida") return { ...ZERO, indicado: l.valor, impedido: l.valor };
  return { pago: l.pago, aPagar: l.aPagar, aEmpenhar: l.aEmpenhar, naoUtilizado: l.naoUtilizado, total: l.valor, indicado: l.valor, impedido: 0 };
}

const r2 = (n: number) => Math.round(n * 100) / 100;
function somar(a: Partes, b: Partes): Partes {
  return {
    pago: r2(a.pago + b.pago), aPagar: r2(a.aPagar + b.aPagar), aEmpenhar: r2(a.aEmpenhar + b.aEmpenhar), naoUtilizado: r2(a.naoUtilizado + b.naoUtilizado),
    total: r2(a.total + b.total), indicado: r2(a.indicado + b.indicado), impedido: r2(a.impedido + b.impedido),
  };
}
const ZERO: Partes = { pago: 0, aPagar: 0, aEmpenhar: 0, naoUtilizado: 0, total: 0, indicado: 0, impedido: 0 };

export type Totais = Partes & { quantidade: number; saude: number; porSituacao: Record<SituacaoPublica, { quantidade: number; valor: number }> };

export function totais(linhas: LinhaPortal[]): Totais {
  const porSituacao = Object.fromEntries(SITUACOES_PUBLICAS.map((s) => [s.chave, { quantidade: 0, valor: 0 }])) as Totais["porSituacao"];
  let p = ZERO;
  let saude = 0;
  for (const l of linhas) {
    p = somar(p, partes(l));
    if (l.saude) saude += l.valor;
    const s = porSituacao[situacaoPublica(l)];
    s.quantidade += 1;
    s.valor += l.valor;
  }
  return { ...p, quantidade: linhas.length, saude, porSituacao };
}

export type Grupo = Partes & { chave: string; nome: string; quantidade: number; detalhe?: string | null };

/** Agrupa por uma chave (vereador, secretaria, tipo…), do maior valor para o menor. */
export function agrupar(linhas: LinhaPortal[], chave: (l: LinhaPortal) => string, detalhe?: (l: LinhaPortal) => string | null): Grupo[] {
  const m = new Map<string, Grupo>();
  for (const l of linhas) {
    const k = chave(l);
    const g = m.get(k) ?? { ...ZERO, chave: k, nome: k, quantidade: 0, detalhe: detalhe?.(l) ?? null };
    m.set(k, { ...g, ...somar(g, partes(l)), quantidade: g.quantidade + 1 });
  }
  return [...m.values()].sort((a, b) => b.total - a.total || b.indicado - a.indicado || a.nome.localeCompare(b.nome, "pt-BR"));
}

export function porTipo(linhas: LinhaPortal[]): Record<TipoExecucao, Grupo> {
  const base = (t: TipoExecucao): Grupo => ({ ...ZERO, chave: t, nome: t, quantidade: 0 });
  const r = { direta: base("direta"), osc: base("osc"), ente: base("ente") };
  for (const g of agrupar(linhas, (l) => l.tipo)) r[g.chave as TipoExecucao] = g;
  return r;
}

/** Pagamentos por mês (líquidos de anulação de pagamento não existem: anulação abate empenho). Acumulado para a curva. */
export type PontoMes = { mes: number; pago: number; acumulado: number; quantidade: number };

export function pagamentosPorMes(linhas: LinhaPortal[], ano: number): { pontos: PontoMes[]; semData: number } {
  const porMes = Array.from({ length: 12 }, () => ({ pago: 0, quantidade: 0 }));
  let semData = 0;
  let foraDoAno = 0;
  for (const l of linhas) {
    for (const m of l.movimentos) {
      if (m.tipo !== "pagamento") continue;
      if (!m.data) {
        semData += m.valor;
        continue;
      }
      const [a, mes] = m.data.split("-").map(Number);
      if (a !== ano) {
        foraDoAno += m.valor;
        continue;
      }
      porMes[mes - 1].pago += m.valor;
      porMes[mes - 1].quantidade += 1;
    }
  }
  let acc = 0;
  const pontos = porMes.map((p, i) => {
    acc += p.pago;
    return { mes: i + 1, pago: p.pago, acumulado: acc, quantidade: p.quantidade };
  });
  return { pontos, semData: semData + foraDoAno };
}

export type Lancamento = { numero: number; objeto: string; vereador: string; tipo: "empenho" | "pagamento"; data: string; valor: number };

/** Últimos empenhos e pagamentos com data (datas de disponibilização do recurso: IN TCE-MG 05/2025, art. 7º, XIII). */
export function ultimosLancamentos(linhas: LinhaPortal[], quantos = 12): Lancamento[] {
  // Vários lançamentos da mesma emenda no mesmo dia viram um só (uma compra pode ter dezenas de empenhos).
  const m = new Map<string, Lancamento>();
  for (const l of linhas)
    for (const x of l.movimentos) {
      if ((x.tipo !== "empenho" && x.tipo !== "pagamento") || !x.data) continue;
      const k = `${x.data}|${x.tipo}|${l.numero}`;
      const a = m.get(k);
      m.set(k, a ? { ...a, valor: r2(a.valor + x.valor) } : { numero: l.numero, objeto: l.objeto, vereador: l.vereador, tipo: x.tipo, data: x.data, valor: x.valor });
    }
  return [...m.values()].sort((a, b) => b.data.localeCompare(a.data) || b.valor - a.valor || a.numero - b.numero).slice(0, quantos);
}

export const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export type Filtros = {
  busca: string;
  vereador: string;
  secretaria: string;
  tipo: string;
  situacao: string;
  area: string; // "" | "saude" | "demais"
  /** Emendas que têm valor nesta parte do dinheiro (clique no caminho do dinheiro). */
  parte: string; // "" | ParteDoDinheiro
};

export type ParteDoDinheiro = "pago" | "aPagar" | "aEmpenhar" | "naoUtilizado" | "impedido";
export const NOME_PARTE: Record<ParteDoDinheiro, string> = { pago: "Pago", aPagar: "Empenhado, a pagar", aEmpenhar: "Ainda não empenhado", naoUtilizado: "Não utilizado", impedido: "Com impedimento" };

export const FILTROS_VAZIOS: Filtros = { busca: "", vereador: "", secretaria: "", tipo: "", situacao: "", area: "", parte: "" };

export function filtrar(linhas: LinhaPortal[], f: Filtros): LinhaPortal[] {
  const termos = norm(f.busca.trim()).split(/\s+/).filter(Boolean);
  return linhas.filter(
    (l) =>
      (!f.vereador || l.vereador === f.vereador) &&
      (!f.secretaria || l.secretaria === f.secretaria) &&
      (!f.tipo || l.tipo === f.tipo) &&
      (!f.situacao || situacaoPublica(l) === f.situacao) &&
      (!f.parte || (partes(l)[f.parte as ParteDoDinheiro] ?? 0) > TOL) &&
      (!f.area || (f.area === "saude" ? l.saude : !l.saude)) &&
      (termos.length === 0 ||
        termos.every((t) => norm([l.numero, l.objeto, l.descricao, l.beneficiario ?? "", l.vereador, l.secretaria, l.localidade ?? ""].join(" ")).includes(t)))
  );
}

export type Ordem = "valor_desc" | "valor_asc" | "pago_desc" | "pendente_desc" | "numero" | "vereador";

export const ORDENS: { chave: Ordem; nome: string }[] = [
  { chave: "valor_desc", nome: "Maior valor" },
  { chave: "valor_asc", nome: "Menor valor" },
  { chave: "pendente_desc", nome: "Mais falta pagar" },
  { chave: "pago_desc", nome: "Mais pago (%)" },
  { chave: "numero", nome: "Número da emenda" },
  { chave: "vereador", nome: "Vereador (A–Z)" },
];

export function ordenar(linhas: LinhaPortal[], ordem: Ordem): LinhaPortal[] {
  const r = [...linhas];
  const pctPago = (l: LinhaPortal) => (l.valor > 0 ? l.pago / l.valor : 0);
  const cmp: Record<Ordem, (a: LinhaPortal, b: LinhaPortal) => number> = {
    valor_desc: (a, b) => b.valor - a.valor || a.numero - b.numero,
    valor_asc: (a, b) => a.valor - b.valor || a.numero - b.numero,
    pago_desc: (a, b) => pctPago(b) - pctPago(a) || b.valor - a.valor,
    pendente_desc: (a, b) => b.aPagar + b.aEmpenhar - (a.aPagar + a.aEmpenhar) || a.numero - b.numero,
    numero: (a, b) => a.numero - b.numero,
    vereador: (a, b) => a.vereador.localeCompare(b.vereador, "pt-BR") || a.numero - b.numero,
  };
  return r.sort(cmp[ordem]);
}
