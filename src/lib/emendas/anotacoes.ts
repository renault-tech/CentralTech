/**
 * Notas e avisos do módulo Emendas — regras puras (sem banco), testadas em `anotacoes.test.ts`.
 * Quem VÊ cada nota é decidido pela RLS (`emendas.pode_ver_anotacao`); aqui ficam só as contas da tela:
 * ciência que ainda vale, validade, quem pode concluir e a ordem de exibição.
 */

export const CORES_NOTA = {
  amarelo: { nome: "Amarelo", fundo: "#FFE97A" },
  azul: { nome: "Azul", fundo: "#BFE6FF" },
  rosa: { nome: "Rosa", fundo: "#FFD3E0" },
  verde: { nome: "Verde", fundo: "#D6F5C9" },
  lilas: { nome: "Lilás", fundo: "#E0D4FA" },
  laranja: { nome: "Laranja", fundo: "#FFD9A8" },
} as const;
export type CorNota = keyof typeof CORES_NOTA;
export const NOMES_CORES = Object.keys(CORES_NOTA) as CorNota[];

export type VisibilidadeNota = "eu" | "gestores" | "todos";
export const ROTULO_VISIBILIDADE: Record<VisibilidadeNota, string> = {
  eu: "Só eu",
  gestores: "Só gestores",
  todos: "Todos que veem a emenda",
};

export const LIMITE_FIXADAS = 3;
export const LIMITE_TEXTO = 2000;
/** Quantas emendas uma nota pode citar (a principal mais as extras). */
export const LIMITE_EMENDAS_NOTA = 3;

export type ComplementoVisto = {
  id: string;
  autorId: string;
  autorNome: string;
  texto: string;
  criadoEm: string;
  /** Já foi lido por quem está olhando (marca individual, ciência posterior ou mensagem escrita por ela mesma). */
  lido: boolean;
  /** A marca é individual (pode ser desfeita); só vale para mensagens de outras pessoas. */
  marcavel: boolean;
};
export type CienciaVista = { usuarioId: string; nome: string; em: string };

export type AnotacaoVista = {
  id: string;
  autorId: string;
  autorNome: string;
  emendaId: string | null;
  emendaNumero: number | null;
  /** Outras emendas ligadas à nota (até 2, além da principal). */
  extras: { id: string; numero: number | null }[];
  texto: string;
  cor: CorNota;
  visibilidade: VisibilidadeNota;
  fixada: boolean;
  avisoEntrada: boolean;
  validade: string | null;
  criadaEm: string;
  concluidaEm: string | null;
  concluidaPorNome: string | null;
  complementos: ComplementoVisto[];
  /** Só vem preenchida para o autor e para gestores/administradores (a RLS esconde o resto). */
  ciencias: CienciaVista[];
  /** A ciência da pessoa que está olhando ainda vale (não há complemento depois dela). */
  euLi: boolean;
  /** A mensagem principal (o texto da própria nota) já foi lida por quem olha: ciência dada desde a criação. */
  principalLida: boolean;
  souAutor: boolean;
  podeConcluir: boolean;
  /** Pode ver quem deu ciência (autor, gestor, administrador). */
  veCiencias: boolean;
};

/** Data/hora da última coisa escrita na nota (a criação ou o complemento mais recente). */
export function ultimaAtividade(n: { criadaEm: string; complementos: { criadoEm: string }[] }): string {
  let ultima = n.criadaEm;
  for (const c of n.complementos) if (c.criadoEm > ultima) ultima = c.criadoEm;
  return ultima;
}

/** A ciência vale enquanto nada novo foi escrito depois dela: um complemento novo faz o aviso voltar para todos. */
export function cienciaVale(n: { criadaEm: string; complementos: { criadoEm: string }[] }, cienciaEm: string | null | undefined): boolean {
  return !!cienciaEm && cienciaEm >= ultimaAtividade(n);
}

/**
 * Um complemento está lido para a pessoa quando marcou a leitura dele ou quando deu ciência
 * da nota depois de ele existir (a ciência cobre tudo o que havia até então).
 */
export function complementoLido(c: { autorId: string; criadoEm: string }, usuarioId: string, marcado: boolean, cienciaEm: string | null | undefined): boolean {
  // A mensagem escrita pela própria pessoa só conta como lida se ela mesma marcar: serve de checklist.
  if (c.autorId === usuarioId) return marcado;
  return marcado || (!!cienciaEm && cienciaEm >= c.criadoEm);
}

/** A nota está em dia para a pessoa: ciência da nota dada e nenhuma mensagem de outra pessoa ainda por ler. */
export function notaEmDia(n: { criadaEm: string; complementos: { lido: boolean }[] }, cienciaEm: string | null | undefined): boolean {
  return !!cienciaEm && cienciaEm >= n.criadaEm && n.complementos.every((c) => c.lido);
}

/** Data de hoje em Brasília (AAAA-MM-DD), para comparar com a validade da nota. */
export function hojeBrasilia(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

/** Nota sem validade vale sempre; com validade, vale até o fim do dia indicado. */
export function ativaHoje(validade: string | null, hoje: string): boolean {
  return !validade || validade >= hoje;
}

/** Só quem criou a nota (ou o administrador da Central) dá a nota como resolvida. */
export function podeConcluirNota(autorId: string, usuarioId: string, administrador: boolean): boolean {
  return autorId === usuarioId || administrador;
}

/** Quem acompanha a lista de ciências: autor, gestores e administradores. */
export function podeVerCiencias(autorId: string, usuarioId: string, gestor: boolean): boolean {
  return autorId === usuarioId || gestor;
}

/** O que aparece sobre a tela: as fixadas do próprio autor e as da emenda aberta. Concluídas e vencidas nunca. */
export function notasDaTela(notas: AnotacaoVista[], usuarioId: string, emendaId: string | null, hoje: string): AnotacaoVista[] {
  return notas
    .filter((n) => !n.concluidaEm && ativaHoje(n.validade, hoje))
    .filter((n) => (n.fixada && n.autorId === usuarioId) || (!!emendaId && (n.emendaId === emendaId || n.extras.some((x) => x.id === emendaId))))
    .sort((a, b) => (a.criadaEm < b.criadaEm ? 1 : -1));
}

/** Avisos na entrada que a pessoa ainda precisa ler: abertos, dentro da validade e sem ciência que valha. */
export function avisosPendentes(notas: AnotacaoVista[], hoje: string): AnotacaoVista[] {
  return notas
    .filter((n) => n.avisoEntrada && !n.concluidaEm && ativaHoje(n.validade, hoje) && !n.euLi)
    .sort((a, b) => (a.criadaEm < b.criadaEm ? -1 : 1));
}

/** Quantas notas abertas há por emenda (etiqueta da lista). */
export function contarPorEmenda(notas: { emendaId: string | null; extras?: string[]; concluidaEm: string | null; validade: string | null }[], hoje: string): Record<string, number> {
  const r: Record<string, number> = {};
  for (const n of notas) {
    if (!n.emendaId || n.concluidaEm || !ativaHoje(n.validade, hoje)) continue;
    for (const id of new Set([n.emendaId, ...(n.extras ?? [])])) r[id] = (r[id] ?? 0) + 1;
  }
  return r;
}

export type PedacoTexto = { texto: string; numero?: number };

/**
 * Parte o texto da nota em pedaços, marcando as citações de emenda: "emenda 18", "Emendas nº 18", "emenda n.º 18" e "E18".
 * Só reconhece o "E" maiúsculo colado ao número (o "e 18" da conjunção não vira link) e números de 1 a 4 dígitos.
 */
export function partirCitacoesDeEmenda(texto: string): PedacoTexto[] {
  const re = /(?<![\p{L}\d])(?:[Ee]mendas?\s*(?:n(?:[ºo°]|\.º|\.|úmero)?\s*)?|E)(\d{1,4})(?!\d)/gu;
  const out: PedacoTexto[] = [];
  let ultimo = 0;
  for (const m of texto.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > ultimo) out.push({ texto: texto.slice(ultimo, i) });
    out.push({ texto: m[0], numero: Number(m[1]) });
    ultimo = i + m[0].length;
  }
  if (ultimo < texto.length) out.push({ texto: texto.slice(ultimo) });
  return out;
}

export function rotuloContagemNotas(qtd: number): string {
  return qtd === 1 ? "1 nota" : `${qtd} notas`;
}
