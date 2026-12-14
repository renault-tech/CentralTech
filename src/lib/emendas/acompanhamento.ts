/**
 * Acompanhamento pós-repasse. A emenda de repasse (OSC ou ente) encerra na aba Financeiro quando o valor é repassado,
 * mas a execução, o monitoramento e a prestação de contas seguem abertas e podem passar para o ano seguinte.
 * Esta regra (pura e testada) diz quais emendas continuam em acompanhamento e em que ponto cada uma está.
 *
 * Prazo legal da prestação: 90 dias depois do fim da vigência, prorrogável por até 30 (Lei 13.019, art. 69). Citação de
 * memória: o Jurídico precisa conferir. A decisão é só aprovada ou rejeitada (com devolução e providências).
 */

export const SITUACOES_PRESTACAO = ["pendente", "entregue", "em_analise", "aprovada", "rejeitada"] as const;
export type SituacaoPrestacao = (typeof SITUACOES_PRESTACAO)[number];

export const ROTULO_PRESTACAO: Record<SituacaoPrestacao, string> = {
  pendente: "Prestação a entregar",
  entregue: "Prestação entregue",
  em_analise: "Em análise pela Prefeitura",
  aprovada: "Aprovada",
  rejeitada: "Rejeitada",
};

export const PRAZO_PRESTACAO_DIAS = 90;
export const PRORROGACAO_PRESTACAO_DIAS = 30;

export type FaseAcompanhamento =
  | "sem_datas"
  | "aguardando_inicio"
  | "execucao"
  | "prestacao_a_entregar"
  | "prestacao_atrasada"
  | "prestacao_entregue"
  | "em_analise";

export const ROTULO_FASE: Record<FaseAcompanhamento, string> = {
  sem_datas: "Sem datas do cronograma",
  aguardando_inicio: "Aguardando o início da execução",
  execucao: "Execução e monitoramento",
  prestacao_a_entregar: "Prestação de contas a entregar",
  prestacao_atrasada: "Prestação de contas atrasada",
  prestacao_entregue: "Prestação entregue, aguardando análise",
  em_analise: "Prestação em análise",
};

export const ORDEM_FASES: FaseAcompanhamento[] = [
  "prestacao_atrasada",
  "prestacao_a_entregar",
  "execucao",
  "aguardando_inicio",
  "prestacao_entregue",
  "em_analise",
  "sem_datas",
];

const DIA = 86_400_000;

/** Soma dias a uma data AAAA-MM-DD (em UTC, sem surpresa de fuso). */
export function somarDias(data: string, dias: number): string {
  return new Date(Date.parse(`${data.slice(0, 10)}T00:00:00Z`) + dias * DIA).toISOString().slice(0, 10);
}

/** Dias de `hoje` até `data` (negativo = já passou). */
export function diasAte(data: string, hoje: string): number {
  return Math.round((Date.parse(`${data.slice(0, 10)}T00:00:00Z`) - Date.parse(`${hoje.slice(0, 10)}T00:00:00Z`)) / DIA);
}

/** Último dia para a entidade apresentar a prestação final (fim da vigência + 90 dias). */
export function prazoDaPrestacao(fimVigencia: string | null): string | null {
  return fimVigencia ? somarDias(fimVigencia, PRAZO_PRESTACAO_DIAS) : null;
}

/** Continua em acompanhamento: repasse já encerrado cuja prestação ainda não foi aprovada nem rejeitada. */
export function emAcompanhamento(e: { tipo: "direta" | "osc" | "ente"; encerrada: boolean; prestacao: SituacaoPrestacao; contaIrregular?: boolean }): boolean {
  // Conta irregular (repasse já pago): a prestação reforçada fica aberta desde o registro, mesmo sem o encerramento no financeiro.
  return e.tipo !== "direta" && (e.encerrada || !!e.contaIrregular) && e.prestacao !== "aprovada" && e.prestacao !== "rejeitada";
}

export function faseDeAcompanhamento(e: { hoje: string; inicio: string | null; fim: string | null; prestacao: SituacaoPrestacao }): FaseAcompanhamento {
  if (e.prestacao === "em_analise") return "em_analise";
  if (e.prestacao === "entregue") return "prestacao_entregue";
  if (!e.inicio && !e.fim) return "sem_datas";
  if (e.inicio && e.hoje < e.inicio) return "aguardando_inicio";
  if (!e.fim || e.hoje <= e.fim) return "execucao";
  const prazo = prazoDaPrestacao(e.fim) as string;
  return e.hoje <= prazo ? "prestacao_a_entregar" : "prestacao_atrasada";
}

export type ProximoPrazo = { rotulo: string; data: string; dias: number };

/** O próximo marco do cronograma, para a lista e para o aviso antecipado. */
export function proximoPrazo(e: { hoje: string; inicio: string | null; fim: string | null; prestacao: SituacaoPrestacao }): ProximoPrazo | null {
  const f = faseDeAcompanhamento(e);
  let alvo: { rotulo: string; data: string } | null = null;
  if (f === "aguardando_inicio" && e.inicio) alvo = { rotulo: "Início da execução", data: e.inicio };
  else if (f === "execucao" && e.fim) alvo = { rotulo: "Fim da vigência", data: e.fim };
  else if ((f === "prestacao_a_entregar" || f === "prestacao_atrasada") && e.fim) alvo = { rotulo: "Prazo da prestação de contas", data: prazoDaPrestacao(e.fim) as string };
  return alvo ? { ...alvo, dias: diasAte(alvo.data, e.hoje) } : null;
}

export type EntradaAcompanhamento = {
  id: string;
  ano: number;
  numero: number;
  objeto: string;
  beneficiario_nome: string | null;
  secretaria_id: string;
  secretaria_nome: string;
  vereador_nome: string;
  tipo_execucao: "direta" | "osc" | "ente";
  valor: number;
  pago: number;
  encerrada: boolean;
  encerradaEm: string | null;
  situacaoEncerramento: string | null;
  inicio: string | null;
  fim: string | null;
  prestacao: SituacaoPrestacao | null;
  prestacaoEntregueEm: string | null;
  relatorioGestao: boolean;
  /** Conta em banco não oficial com o repasse já pago: prestação de contas reforçada (atenção especial). */
  contaIrregular: boolean;
  /** Extratos bancários integrais já anexados. */
  extratosIntegrais: boolean;
  /** Glosa apurada e ainda não devolvida ao erário. */
  glosaPendente: boolean;
};

export type LinhaAcompanhamento = EntradaAcompanhamento & {
  prestacao: SituacaoPrestacao;
  fase: FaseAcompanhamento;
  proximo: ProximoPrazo | null;
  prazoPrestacao: string | null;
};

/** Monta as linhas da aba: só o que continua em acompanhamento, com a fase e o próximo prazo, do mais urgente ao menos. */
export function montarLinhasAcompanhamento(entradas: EntradaAcompanhamento[], hoje: string): LinhaAcompanhamento[] {
  const linhas: LinhaAcompanhamento[] = [];
  for (const e of entradas) {
    const prestacao = e.prestacao ?? "pendente";
    if (!emAcompanhamento({ tipo: e.tipo_execucao, encerrada: e.encerrada, prestacao, contaIrregular: e.contaIrregular })) continue;
    const base = { hoje, inicio: e.inicio, fim: e.fim, prestacao };
    linhas.push({ ...e, prestacao, fase: faseDeAcompanhamento(base), proximo: proximoPrazo(base), prazoPrestacao: prazoDaPrestacao(e.fim) });
  }
  return linhas.sort((a, b) => {
    const f = ORDEM_FASES.indexOf(a.fase) - ORDEM_FASES.indexOf(b.fase);
    if (f !== 0) return f;
    const da = a.proximo?.dias ?? Number.MAX_SAFE_INTEGER;
    const db = b.proximo?.dias ?? Number.MAX_SAFE_INTEGER;
    return da - db || a.ano - b.ano || a.numero - b.numero;
  });
}

/** Quantas parcerias do recorte têm a marca de conta irregular (atenção especial na prestação de contas). */
export function contarContaIrregular(linhas: LinhaAcompanhamento[]): number {
  return linhas.filter((l) => l.contaIrregular).length;
}

export function contarPorFase(linhas: LinhaAcompanhamento[]): Record<FaseAcompanhamento, number> {
  const base = Object.fromEntries(ORDEM_FASES.map((f) => [f, 0])) as Record<FaseAcompanhamento, number>;
  for (const l of linhas) base[l.fase] += 1;
  return base;
}

/** Valida a decisão da prestação antes de gravar. Devolve a mensagem do impedimento ou null. */
export function validarPrestacao(e: { situacao: SituacaoPrestacao; entregueEm?: string | null; decisaoEm?: string | null; observacao?: string | null }): string | null {
  if ((e.situacao === "entregue" || e.situacao === "em_analise" || e.situacao === "aprovada" || e.situacao === "rejeitada") && !e.entregueEm) return "Informe a data em que a prestação de contas foi entregue.";
  if ((e.situacao === "aprovada" || e.situacao === "rejeitada") && !e.decisaoEm) return "Informe a data da decisão.";
  if (e.situacao === "rejeitada" && !(e.observacao ?? "").trim()) return "Na rejeição, registre a devolução e as providências em observação.";
  if (e.entregueEm && e.decisaoEm && e.decisaoEm < e.entregueEm) return "A decisão não pode ser anterior à entrega.";
  return null;
}

/** Dias em que uma emenda recém-encerrada aparece como "nova" na aba de acompanhamento. */
export const DIAS_COMO_NOVA = 14;

/** Entrou no acompanhamento há pouco: encerrada nos últimos DIAS_COMO_NOVA dias (data AAAA-MM-DD, ou ISO completa). */
export function ehNovaNoAcompanhamento(encerradaEm: string | null | undefined, hoje: string): boolean {
  if (!encerradaEm) return false;
  const a = Date.parse(encerradaEm.slice(0, 10));
  const b = Date.parse(hoje.slice(0, 10));
  if (Number.isNaN(a) || Number.isNaN(b)) return false;
  const dias = Math.floor((b - a) / 86_400_000);
  return dias >= 0 && dias <= DIAS_COMO_NOVA;
}
