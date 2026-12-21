/**
 * Medida ÚNICA dos controles das áreas de trabalho (busca, listas suspensas, botões de exportar, abas de tipo e a faixa de prazo):
 * 28 px no computador e 40 px no celular (toque). Tela nova usa estas classes em vez de criar altura própria.
 */
export const ALTURA_CONTROLE = "min-h-10 sm:min-h-7";

/** Campo de busca e lista suspensa. O raio arbitrário é de propósito: `rounded-xl` vira vidro no estilo Apple. */
export const CLASSE_CAMPO =
  "h-10 min-w-0 rounded-[0.625rem] border border-slate-300 bg-white px-2.5 text-[0.8125rem] text-cataguases-marinho outline-none transition-shadow focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25 sm:h-7";

/** Lista suspensa que escolhe a dimensão de um gráfico (mesma altura, texto em destaque). */
export const CLASSE_SELECT_GRAFICO =
  "h-10 cursor-pointer appearance-none rounded-[0.625rem] border border-slate-300 bg-white py-0 pl-2.5 pr-7 text-[0.8125rem] font-semibold text-cataguases-marinho outline-none transition-shadow focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25 sm:h-7";
