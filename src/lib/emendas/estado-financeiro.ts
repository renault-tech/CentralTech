/**
 * Estado financeiro da emenda numa regra só (09/12/2026): o que falta empenhar e pagar já descontando o que a gestão decidiu
 * (saldo registrado na conciliação, situação de encerramento). Toda tela que diz "falta empenhar", "a pagar", "próximo passo"
 * ou "restos a pagar" lê daqui — nunca recalcula com valor − empenhado por conta própria.
 *
 * Os dados vêm da view v_emendas (situacao_encerramento, saldo_registrado, anulacao_solicitada), então a lista, o painel da emenda,
 * o Resumo, o Financeiro e as caixas de informação enxergam a mesma coisa.
 */
const C = 0.005;
const r2 = (n: number) => Math.round(n * 100) / 100;

export type EntradaEstadoFinanceiro = {
  valor: number;
  empenhado: number;
  pago: number;
  situacao_encerramento?: string | null;
  saldo_registrado?: number | string | null;
  anulacao_solicitada?: boolean | null;
  /** Situação da emenda ("impedida" sai da obrigação: nada mais falta empenhar nela). */
  situacao?: string | null;
};

export type EstadoFinanceiro = {
  valor: number;
  empenhado: number;
  pago: number;
  /** Valor da emenda menos o empenhado (bruto, sem decisões). */
  semEmpenharBruto: number;
  /** Saldo sem empenhar registrado na conciliação (economia; volta ao caixa). Só vale se ainda bate com valor − empenhado. */
  saldoRegistrado: number;
  /** O que ainda falta empenhar de verdade: 0 quando o saldo foi registrado ou a emenda foi encerrada. */
  faltaEmpenhar: number;
  /** Empenhado e não pago. */
  aPagar: number;
  /** O a pagar está inscrito em restos a pagar (situação de encerramento "restos a pagar"). */
  emRestos: boolean;
  /** Anulação do saldo do empenho já solicitada à Contabilidade. */
  anulacaoSolicitada: boolean;
  /** Empenhado acima do valor da emenda. */
  excesso: number;
  /** Situação de encerramento definida (cumprida, cumprida com economia, não cumprida, restos a pagar) ou null. */
  situacao: string | null;
  /** Encerrada de vez (cumprida, cumprida com economia ou não cumprida). Restos a pagar não é encerrada: ainda há pagamento. */
  encerrada: boolean;
};

type ComSituacao = { situacao?: string | null };

export const estaImpedida = (e: ComSituacao): boolean => e.situacao === "impedida";

/** A emenda entra na base de execução? Impedida e cancelada ficam fora; regularizada, a situação volta a "normal" e ela volta sozinha. */
export const estaNaBase = (e: ComSituacao): boolean => e.situacao !== "impedida" && e.situacao !== "cancelada";

export const valorAExecutar = (e: ComSituacao & { valor: number }): number => (estaNaBase(e) ? Number(e.valor) || 0 : 0);

/**
 * VALOR A EXECUTAR (22/12/2026, decisão do dono): indicado menos as emendas impedidas. É a obrigação a cumprir e a REFERÊNCIA de todo
 * percentual, meta e total do módulo. Nenhuma tela divide pelo valor indicado: usa `valor`, `pctPago` e `pctEmpenhado` daqui.
 * O empenhado e o pago são só os das emendas da base, para as partes fecharem com ela.
 */
export type BaseDeExecucao = {
  indicado: number;
  impedido: number;
  /** A executar = indicado − impedido. */
  valor: number;
  quantidade: number;
  impedidas: number;
  empenhado: number;
  pago: number;
  aPagar: number;
  faltaEmpenhar: number;
  pctEmpenhado: number;
  pctPago: number;
};

export function baseDeExecucao(emendas: EntradaEstadoFinanceiro[]): BaseDeExecucao {
  const b: BaseDeExecucao = { indicado: 0, impedido: 0, valor: 0, quantidade: 0, impedidas: 0, empenhado: 0, pago: 0, aPagar: 0, faltaEmpenhar: 0, pctEmpenhado: 0, pctPago: 0 };
  for (const e of emendas) {
    if (e.situacao === "cancelada") continue;
    const f = estadoFinanceiro(e);
    b.indicado += f.valor;
    if (estaImpedida(e)) {
      b.impedido += f.valor;
      b.impedidas += 1;
      continue;
    }
    b.quantidade += 1;
    b.empenhado += f.empenhado;
    b.pago += f.pago;
    b.aPagar += f.aPagar;
    b.faltaEmpenhar += f.faltaEmpenhar;
  }
  for (const k of ["indicado", "impedido", "empenhado", "pago", "aPagar", "faltaEmpenhar"] as const) b[k] = r2(b[k]);
  b.valor = r2(b.indicado - b.impedido);
  b.pctEmpenhado = b.valor > 0 ? b.empenhado / b.valor : 0;
  b.pctPago = b.valor > 0 ? b.pago / b.valor : 0;
  return b;
}

export function estadoFinanceiro(e: EntradaEstadoFinanceiro): EstadoFinanceiro {
  const valor = Number(e.valor) || 0;
  const empenhado = Number(e.empenhado) || 0;
  const pago = Number(e.pago) || 0;
  const semEmpenharBruto = Math.max(0, r2(valor - empenhado));
  const saldoInformado = Number(e.saldo_registrado ?? 0) || 0;
  const saldoRegistrado = saldoInformado > C && Math.abs(saldoInformado - semEmpenharBruto) < C ? saldoInformado : 0;
  const situacao = e.situacao_encerramento ?? null;
  const encerrada = situacao === "cumprida" || situacao === "cumprida_economia" || situacao === "nao_cumprida";
  const faltaEmpenhar = encerrada || estaImpedida(e) ? 0 : Math.max(0, r2(semEmpenharBruto - saldoRegistrado));
  const aPagar = Math.max(0, r2(empenhado - pago));
  return {
    valor,
    empenhado,
    pago,
    semEmpenharBruto,
    saldoRegistrado,
    faltaEmpenhar,
    aPagar,
    emRestos: situacao === "restos_a_pagar" && aPagar > C,
    anulacaoSolicitada: !!e.anulacao_solicitada,
    excesso: Math.max(0, r2(empenhado - valor)),
    situacao,
    encerrada,
  };
}
