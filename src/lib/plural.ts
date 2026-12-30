/** Quantidade com a palavra no número certo: `qtd(1, "emenda")` → "1 emenda"; `qtd(3, "imóvel", "imóveis")` → "3 imóveis". */
export function qtd(n: number, um: string, varios = `${um}s`): string {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
}

/** Só a palavra, quando o número vem destacado à parte. */
export function palavra(n: number, um: string, varios = `${um}s`): string {
  return n === 1 ? um : varios;
}
