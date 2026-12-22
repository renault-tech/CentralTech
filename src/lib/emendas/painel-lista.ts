/**
 * Cálculos do dashboard da lista de Emendas (puro, testado em `painel-lista.test.ts`). A tabela e o painel usam
 * o MESMO filtro (`filtrarEmendasLista`), então o que o gráfico mostra é exatamente o que a lista exibe.
 */

import { estadoFinanceiro, estaImpedida, estaNaBase, valorAExecutar } from "@/lib/emendas/estado-financeiro";
import { tipoDaEmenda } from "@/lib/emendas/fases";
import { combinaSituacaoFinanceira } from "@/lib/emendas/regras";
import type { EmendaResumo } from "@/types/emendas";

/** O que a lista precisa saber de cada emenda sobre pendências (vem de `resumoDaLinha`). */
export type PendenciasDaLinha = { abertas?: number; regras?: string[]; busca?: string };

export type FiltrosLista = {
  v: string;
  s: string;
  etapa: string;
  t: string;
  p: string;
  situacao: string;
  fin: string;
  sd: string;
  cat: string;
  rem: string;
  pe: string;
  numeros: number[];
  /** Texto da busca já normalizado (sem acento, minúsculo). */
  q: string;
};
export type ChaveLista = "v" | "s" | "etapa" | "t" | "situacao" | "fin" | "sd" | "cat" | "rem" | "pe" | "p";

export function normalizarTexto(t: string): string {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function lerFiltrosLista(get: (k: string) => string | null | undefined, busca = ""): FiltrosLista {
  const v = (k: string) => get(k) ?? "";
  return {
    v: v("v"), s: v("s"), etapa: v("etapa"), t: v("t"), p: v("p"), situacao: v("situacao"), fin: v("fin"),
    sd: v("sd"), cat: v("cat"), rem: v("rem"), pe: v("pe"),
    numeros: v("numeros").split(",").filter(Boolean).map(Number),
    q: normalizarTexto(busca.trim()),
  };
}

/**
 * Quanto uma emenda "combina" com o texto buscado (maior = mais perto). Número igual ao digitado vale mais que número que
 * começa com ele, que vale mais que número que o contém; depois vêm as palavras do objeto, do beneficiário e do vereador
 * (começo de palavra antes de meio de palavra). Com várias palavras, somam-se os pontos de cada uma.
 * `q` já vem normalizado (sem acento, minúsculo); sem texto, tudo vale 0 e a ordem original se mantém.
 */
export function pontuarBusca(campos: { numero: number; objeto: string; outros: string[] }, q: string): number {
  const partes = q.split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 0;
  const numero = String(campos.numero);
  const objeto = normalizarTexto(campos.objeto);
  const outros = normalizarTexto(campos.outros.join(" "));
  const comecoDePalavra = (texto: string, parte: string) => texto.startsWith(parte) || texto.includes(` ${parte}`);
  let total = 0;
  for (const parte of partes) {
    if (numero === parte) total += 1000;
    else if (numero.startsWith(parte)) total += 700;
    else if (numero.includes(parte)) total += 450;
    else if (comecoDePalavra(objeto, parte)) total += 300;
    else if (comecoDePalavra(outros, parte)) total += 200;
    else if (objeto.includes(parte)) total += 100;
    else if (outros.includes(parte)) total += 50;
  }
  return total;
}

/** Valores escolhidos num filtro: vários valores (separados por vírgula) são SOMADOS, a emenda passa se casar com qualquer um. */
export function valoresDoFiltro(valor: string): string[] {
  return valor.split(",").filter(Boolean);
}

/** Liga ou desliga um valor no filtro (clicar de novo tira), mantendo os outros. Devolve o texto para a URL. */
export function alternarValorDoFiltro(valor: string, chave: string): string {
  const atuais = valoresDoFiltro(valor);
  return (atuais.includes(chave) ? atuais.filter((x) => x !== chave) : [...atuais, chave]).join(",");
}

/** Emendas que passam nos filtros. `ignorar` tira o próprio filtro de um gráfico, para ele mostrar todas as opções. */
export function filtrarEmendasLista(
  emendas: EmendaResumo[],
  pendencias: Record<string, PendenciasDaLinha | undefined>,
  f: FiltrosLista,
  ignorar: ChaveLista[] = []
): EmendaResumo[] {
  const usa = (k: ChaveLista) => !ignorar.includes(k);
  const qualquer = (valor: string, casa: (v: string) => boolean) => !valor || valoresDoFiltro(valor).some(casa);
  return emendas.filter(
    (r) =>
      (!usa("p") || !f.p || (pendencias[r.id]?.abertas ?? 0) > 0) &&
      (!usa("pe") || !f.pe || (pendencias[r.id]?.regras ?? []).includes(f.pe)) &&
      (!usa("fin") || qualquer(f.fin, (x) => combinaSituacaoFinanceira(x, r))) &&
      (!usa("sd") || qualquer(f.sd, (x) => (x === "1" ? r.saude : !r.saude))) &&
      (!usa("cat") || qualquer(f.cat, (x) => r.beneficiario_categoria === x)) &&
      (!usa("rem") || qualquer(f.rem, (x) => (x === "1" ? r.remanejada : !r.remanejada))) &&
      (!usa("v") || qualquer(f.v, (x) => r.vereador_id === x)) &&
      (!usa("s") || qualquer(f.s, (x) => r.secretaria_id === x)) &&
      (!usa("situacao") || qualquer(f.situacao, (x) => r.situacao === x)) &&
      (!usa("t") || qualquer(f.t, (x) => (x === "repasse" ? tipoDaEmenda(r) !== "direta" : tipoDaEmenda(r) === x))) &&
      (!usa("etapa") || qualquer(f.etapa, (x) => r.etapa === x)) &&
      (f.numeros.length === 0 || f.numeros.includes(r.numero)) &&
      (!f.q ||
        f.q.split(/\s+/).every((parte) =>
          normalizarTexto([r.numero, r.objeto, r.beneficiario_nome ?? "", r.vereador_nome, r.secretaria_nome, r.unidade_codigo, r.ficha ?? "", pendencias[r.id]?.busca ?? ""].join(" ")).includes(parte)
        ))
  );
}

/**
 * Todas as chaves de filtro da lista que viajam na URL. A tela, o Excel e o PDF leem ESTA lista: um filtro novo entra aqui
 * e passa a valer na exportação sem mais nenhum ajuste (antes cada exportador tinha a sua cópia e elas divergiam).
 */
export const CHAVES_FILTRO_LISTA = ["v", "s", "etapa", "t", "situacao", "fin", "sd", "rem", "cat", "p", "pe", "numeros", "ordem"] as const;

/** Parâmetros da URL de exportação: o ano, a busca digitada e TODOS os filtros ativos da lista. */
export function paramsDeExportacao(get: (k: string) => string | null | undefined, ano: number, busca: string): URLSearchParams {
  const u = new URLSearchParams({ ano: String(ano) });
  for (const k of CHAVES_FILTRO_LISTA) {
    const v = get(k);
    if (v) u.set(k, v);
  }
  if (busca.trim()) u.set("q", busca.trim());
  return u;
}

/**
 * Ordem da lista (a mesma na tela e nos arquivos exportados). `q` já normalizado: com texto na busca e a ordem
 * padrão, o que mais combina vem primeiro. `etapasEmOrdem` = chaves das etapas, da primeira à última do fluxo.
 */
export function ordenarEmendasLista(emendas: EmendaResumo[], ordem: string, q: string, etapasEmOrdem: string[]): EmendaResumo[] {
  return emendas.slice().sort((a, b) => {
    switch (ordem) {
      case "valor":
        return b.valor - a.valor;
      case "vereador":
        return a.vereador_numero - b.vereador_numero || a.numero_vereador - b.numero_vereador;
      case "etapa":
        return etapasEmOrdem.indexOf(b.etapa) - etapasEmOrdem.indexOf(a.etapa) || a.numero - b.numero;
      case "parada":
        return a.etapa_atualizada_em.localeCompare(b.etapa_atualizada_em);
      default: {
        if (q) {
          const pa = pontuarBusca({ numero: a.numero, objeto: a.objeto, outros: [a.beneficiario_nome ?? "", a.vereador_nome, a.secretaria_nome, a.unidade_codigo, a.ficha ?? ""] }, q);
          const pb = pontuarBusca({ numero: b.numero, objeto: b.objeto, outros: [b.beneficiario_nome ?? "", b.vereador_nome, b.secretaria_nome, b.unidade_codigo, b.ficha ?? ""] }, q);
          if (pa !== pb) return pb - pa;
        }
        return a.numero - b.numero;
      }
    }
  });
}

/** Situação financeira EXCLUSIVA (cada emenda cai em uma só), a ordem de `combinaSituacaoFinanceira` na lista. */
export const CLASSES_FINANCEIRAS = [
  ["paga", "Totalmente paga"],
  ["paga_parcial", "Paga em parte"],
  ["empenhada_sem_pagamento", "Empenhada, sem pagamento"],
  ["sem_empenho", "Sem empenho"],
  ["impedida", "Impedida (fora da conta)"],
] as const;

export function classeFinanceira(r: Pick<EmendaResumo, "valor" | "empenhado" | "pago"> & { situacao?: string | null }): (typeof CLASSES_FINANCEIRAS)[number][0] {
  if (estaImpedida(r)) return "impedida";
  if (r.valor > 0 && r.pago >= r.valor - 0.005) return "paga";
  if (r.pago > 0.005) return "paga_parcial";
  if (r.empenhado > 0.005) return "empenhada_sem_pagamento";
  return "sem_empenho";
}

/** Faixas por DINHEIRO: o que foi pago, o que está empenhado e não pago, o que ainda não foi empenhado. Somam o valor a executar (impedida não entra). */
export const FAIXAS_DINHEIRO = [
  ["din_pago", "Pago"],
  ["din_apagar", "Falta pagar"],
  ["din_sem", "Falta empenhar"],
] as const;

export function faixasDeDinheiro(r: Pick<EmendaResumo, "valor" | "empenhado" | "pago"> & Partial<Pick<EmendaResumo, "situacao" | "situacao_encerramento" | "saldo_registrado" | "anulacao_solicitada">>): Record<(typeof FAIXAS_DINHEIRO)[number][0], number> {
  // Mesma regra de todas as telas (saldo registrado e emenda encerrada não contam como "falta empenhar").
  if (!estaNaBase(r)) return { din_pago: 0, din_apagar: 0, din_sem: 0 };
  const f = estadoFinanceiro(r as Parameters<typeof estadoFinanceiro>[0]);
  return { din_pago: Math.max(f.pago, 0), din_apagar: f.aPagar, din_sem: f.faltaEmpenhar };
}

/** `aExecutar` = indicado − impedidas: a base de todo percentual (`pagoBase` e `empenhadoBase` são só os das emendas dela). */
export type Totais = { n: number; valor: number; empenhado: number; pago: number; comPendencia: number; aExecutar: number; impedido: number; empenhadoBase: number; pagoBase: number };

const TOTAIS_ZERO: Totais = { n: 0, valor: 0, empenhado: 0, pago: 0, comPendencia: 0, aExecutar: 0, impedido: 0, empenhadoBase: 0, pagoBase: 0 };

function acumular(t: Totais, e: EmendaResumo, pendencias: Record<string, PendenciasDaLinha | undefined>) {
  t.n += 1;
  t.valor += e.valor;
  t.empenhado += e.empenhado;
  t.pago += e.pago;
  t.aExecutar += valorAExecutar(e);
  if (estaImpedida(e)) t.impedido += e.valor;
  if (estaNaBase(e)) {
    t.empenhadoBase += e.empenhado;
    t.pagoBase += e.pago;
  }
  if ((pendencias[e.id]?.abertas ?? 0) > 0) t.comPendencia += 1;
}

export function somar(emendas: EmendaResumo[], pendencias: Record<string, PendenciasDaLinha | undefined>): Totais {
  const t: Totais = { ...TOTAIS_ZERO };
  for (const e of emendas) acumular(t, e, pendencias);
  return t;
}

/** Quanto do valor a executar (sem as impedidas) está pago, só empenhado ou ainda sem empenho (cada parte limitada ao valor da emenda). */
export function faixaFinanceira(emendas: EmendaResumo[]): { pago: number; aPagar: number; semEmpenho: number } {
  let pago = 0, aPagar = 0, semEmpenho = 0;
  for (const e of emendas) {
    if (!estaNaBase(e)) continue;
    const p = Math.min(Math.max(e.pago, 0), e.valor);
    const emp = Math.min(Math.max(e.empenhado, 0), e.valor);
    pago += p;
    aPagar += Math.max(0, emp - p);
    // Saldo registrado como economia ou emenda encerrada: não é "sem empenho" pendente (mesma regra de estado-financeiro.ts).
    semEmpenho += Math.min(Math.max(0, e.valor - Math.max(emp, p)), estadoFinanceiro(e).faltaEmpenhar);
  }
  return { pago, aPagar, semEmpenho };
}

export type GrupoLista = Totais & { chave: string; rotulo: string };

/**
 * Agrupa as emendas por uma ou mais chaves (uma emenda pode cair em vários grupos, como nas pendências por
 * assunto; nesse caso a soma passa do total de emendas e a tela avisa).
 */
export function agruparLista(
  emendas: EmendaResumo[],
  pendencias: Record<string, PendenciasDaLinha | undefined>,
  chaves: (e: EmendaResumo) => { chave: string; rotulo: string }[]
): GrupoLista[] {
  const m = new Map<string, GrupoLista>();
  for (const e of emendas) {
    for (const k of chaves(e)) {
      let g = m.get(k.chave);
      if (!g) {
        g = { ...TOTAIS_ZERO, chave: k.chave, rotulo: k.rotulo };
        m.set(k.chave, g);
      }
      acumular(g, e, pendencias);
    }
  }
  return Array.from(m.values());
}

/** Valor e quantidade de emendas por faixa de dinheiro (pago, empenhado sem pagamento, sem empenho), para as barras dos cartões de vereador e secretaria. */
export function classesDoGrupo(emendas: Parameters<typeof faixasDeDinheiro>[0][]) {
  return FAIXAS_DINHEIRO.map(([chave]) => {
    let n = 0;
    let valor = 0;
    for (const e of emendas) {
      const v = faixasDeDinheiro(e)[chave];
      if (v > 0.005) { n += 1; valor += v; }
    }
    return { chave, n, valor };
  });
}
