import { estadoFinanceiro, type EntradaEstadoFinanceiro } from "@/lib/emendas/estado-financeiro";

/**
 * Conta em banco não oficial com o repasse JÁ PAGO por inteiro (14/12/2026, decisão do dono).
 *
 * Sem saldo a depositar, abrir conta nova e assinar termo novo não faz sentido. Por orientação do Controle Interno, a entidade
 * presta contas do valor recebido e o acompanhamento recebe a marca "conta irregular": extratos integrais na prestação e glosa
 * do que não tiver nexo comprovado ("Nas parcerias encerradas, exigir extratos integrais na prestação de contas e glosar o que
 * não tiver nexo comprovado"). Puro e testado.
 *
 * Duas saídas para a pendência "conta em banco não oficial":
 *  A. regularizar a conta (termo aditivo + termo novo): quando ainda há valor a repassar;
 *  B. prestação de contas reforçada: quando tudo já foi pago. Esta é a que este arquivo trata.
 */
export type RegistroContaIrregular = {
  em: string;
  motivo: string;
  conta: string | null;
  valor: number | null;
  referencia: string | null;
};

export type GlosaDaPrestacao = {
  /** Valor glosado (sem nexo comprovado). Nulo = ainda não apurado. */
  valor: number | null;
  observacao: string | null;
  devolvidaEm: string | null;
};

/** Linha de `emendas.acompanhamentos` com os campos desta regra (o restante da linha é da prestação). */
export type AcompanhamentoConta = {
  id: string;
  conta_irregular_em: string | null;
  conta_irregular_motivo: string | null;
  conta_irregular_conta: string | null;
  conta_irregular_valor: number | string | null;
  conta_irregular_referencia: string | null;
  valor_glosado: number | string | null;
  glosa_observacao: string | null;
  glosa_devolvida_em: string | null;
  /** Situação da prestação de contas (pendente, entregue, em_analise, aprovada, rejeitada). */
  prestacao_situacao?: string | null;
};

export const MOTIVO_MINIMO = 10;

/** A saída B só vale quando não resta nada a repassar: tudo empenhado (ou saldo já registrado) e tudo pago. */
export function podePrestacaoReforcada(e: EntradaEstadoFinanceiro): { pode: boolean; motivo: string | null } {
  const f = estadoFinanceiro(e);
  if (f.pago <= 0.005) return { pode: false, motivo: "Nada foi pago ainda: a conta pode ser corrigida por termo aditivo antes do repasse." };
  if (f.aPagar > 0.005) return { pode: false, motivo: "Ainda há valor empenhado a pagar: corrija a conta (termo aditivo) antes de repassar o restante." };
  if (f.faltaEmpenhar > 0.005) return { pode: false, motivo: "Ainda há valor a empenhar: corrija a conta (termo aditivo) antes de repassar o restante." };
  return { pode: true, motivo: null };
}

export function registroDaLinha(l: AcompanhamentoConta | null | undefined): RegistroContaIrregular | null {
  if (!l?.conta_irregular_em) return null;
  const valor = l.conta_irregular_valor === null || l.conta_irregular_valor === undefined ? null : Number(l.conta_irregular_valor);
  return { em: l.conta_irregular_em, motivo: l.conta_irregular_motivo ?? "", conta: l.conta_irregular_conta, valor: Number.isFinite(valor as number) ? valor : null, referencia: l.conta_irregular_referencia };
}

export function glosaDaLinha(l: AcompanhamentoConta | null | undefined): GlosaDaPrestacao {
  const valor = l?.valor_glosado === null || l?.valor_glosado === undefined ? null : Number(l.valor_glosado);
  return { valor: valor !== null && Number.isFinite(valor) ? valor : null, observacao: l?.glosa_observacao ?? null, devolvidaEm: l?.glosa_devolvida_em ?? null };
}

/** Validação do registro da saída B (a regra financeira é conferida à parte, em `podePrestacaoReforcada`). */
export function validarRegistroContaIrregular(d: { motivo: string; em: string | null | undefined; hoje: string }): string | null {
  if (d.motivo.trim().length < MOTIVO_MINIMO) return `Explique o caso (mínimo de ${MOTIVO_MINIMO} caracteres): em que banco a conta foi aberta e por que o valor já foi todo usado.`;
  if (!d.em) return "Informe a data do registro.";
  if (d.em > d.hoje) return "A data do registro não pode ser futura.";
  return null;
}

/** Glosa: valor ≥ 0; só pode ser devolvida se houver valor; devolução não anterior à entrega da prestação (quando informada). */
export function validarGlosa(g: GlosaDaPrestacao & { entregueEm?: string | null }): string | null {
  if (g.valor !== null && (!Number.isFinite(g.valor) || g.valor < 0)) return "O valor glosado não pode ser negativo.";
  if (g.devolvidaEm && !(g.valor !== null && g.valor > 0)) return "Informe o valor glosado antes de registrar a devolução.";
  if (g.valor !== null && g.valor > 0 && !(g.observacao ?? "").trim()) return "Explique a glosa: o que não teve nexo comprovado com o objeto.";
  return null;
}

/**
 * Antes de aprovar ou rejeitar a prestação de uma parceria com conta irregular: extratos integrais anexados e glosa apurada
 * (pode ser zero). Devolve a mensagem do impedimento ou null.
 */
export function impedimentoDaDecisaoReforcada(d: { reforcada: boolean; extratosAnexados: boolean; glosa: GlosaDaPrestacao }): string | null {
  if (!d.reforcada) return null;
  if (!d.extratosAnexados) return "Esta parceria teve conta irregular: anexe os extratos bancários integrais (do primeiro crédito até zerar a conta) antes de decidir.";
  if (d.glosa.valor === null) return "Esta parceria teve conta irregular: informe o valor glosado (zero se todo gasto teve nexo comprovado) antes de decidir.";
  return null;
}

/** Glosa com valor e ainda não devolvida ao erário: vira pendência própria. */
export function glosaAguardaDevolucao(g: GlosaDaPrestacao): boolean {
  return g.valor !== null && g.valor > 0.005 && !g.devolvidaEm;
}

/** Texto da nota neutra da ficha pública (sem acusar a entidade). */
export const NOTA_PUBLICA_CONTA = "Parceria com prestação de contas reforçada: o repasse foi integralmente realizado e a conta será examinada por extratos integrais.";

/**
 * Conta de uma parceria com prestação reforçada, mascarada no portal: banco e agência ficam, o número da conta mostra só os 4
 * últimos dígitos ("Sicredi - 0247 - Conta: •••5930"). Texto livre do cadastro: sem número de conta reconhecível, devolve o texto.
 */
export function mascararConta(conta: string | null | undefined): string | null {
  if (!conta) return null;
  const re = /(conta[^0-9]{0,24})([0-9][0-9.\-\s]*[0-9]|[0-9])/i;
  if (!re.test(conta)) return conta;
  return conta.replace(re, (_t, rotulo: string, numero: string) => {
    const digitos = numero.replace(/\D/g, "");
    return `${rotulo}•••${digitos.slice(-4)}`;
  });
}
