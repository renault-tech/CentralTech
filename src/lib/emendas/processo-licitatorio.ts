/**
 * Processo licitatório da execução direta = número do PROCESSO no IPM (não o da licitação).
 * Formato único no cadastro: números separados por "; " (ex.: "53" ou "53; 180").
 * Uma regra só: formulário, servidor e importação usam estas funções.
 */
const MAX_NUMEROS = 12;

/** Filtra o que se digita: só dígitos e separador (vírgula, ponto e vírgula e espaço viram "; "). */
export function mascararProcessos(texto: string): string {
  const limpo = texto.replace(/[^\d;,\s]/g, "").replace(/[;,\s]+/g, ";").replace(/^;/, "");
  return limpo.split(";").join("; ");
}

export type ResultadoProcessos = { ok: true; valor: string | null } | { ok: false; erro: string };

/** Valida e devolve a forma canônica ("53; 180"); vazio é permitido (valor null). */
export function normalizarProcessos(texto: string | null | undefined): ResultadoProcessos {
  const t = (texto ?? "").trim();
  if (!t) return { ok: true, valor: null };
  const partes = t.split(/[;,]/).map((p) => p.trim()).filter(Boolean);
  if (!partes.length) return { ok: true, valor: null };
  if (partes.length > MAX_NUMEROS) return { ok: false, erro: `Informe no máximo ${MAX_NUMEROS} processos.` };
  const nums: string[] = [];
  for (const p of partes) {
    if (!/^\d{1,5}$/.test(p)) return { ok: false, erro: "Processo licitatório: use só o número do processo no IPM (ex.: 53 ou 53; 180)." };
    const n = p.replace(/^0+(?=\d)/, "");
    if (!nums.includes(n)) nums.push(n);
  }
  return { ok: true, valor: nums.join("; ") };
}
