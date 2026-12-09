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

export function estadoFinanceiro(e: EntradaEstadoFinanceiro): EstadoFinanceiro {
  const valor = Number(e.valor) || 0;
  const empenhado = Number(e.empenhado) || 0;
  const pago = Number(e.pago) || 0;
  const semEmpenharBruto = Math.max(0, r2(valor - empenhado));
  const saldoInformado = Number(e.saldo_registrado ?? 0) || 0;
  const saldoRegistrado = saldoInformado > C && Math.abs(saldoInformado - semEmpenharBruto) < C ? saldoInformado : 0;
  const situacao = e.situacao_encerramento ?? null;
  const encerrada = situacao === "cumprida" || situacao === "cumprida_economia" || situacao === "nao_cumprida";
  const faltaEmpenhar = encerrada ? 0 : Math.max(0, r2(semEmpenharBruto - saldoRegistrado));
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
