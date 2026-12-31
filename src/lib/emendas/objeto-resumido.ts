/**
 * Objeto da emenda em poucas palavras, para colunas de relatório (lista, Excel, PDF): corta no primeiro ponto em que a
 * frase já disse o essencial (vírgula antes de CNPJ/finalidade, ponto, ponto e vírgula, parêntese) e limita o tamanho.
 * Nunca altera o objeto gravado; é só para exibição.
 */
export function objetoResumido(objeto: string | null | undefined, max = 90): string {
  let t = (objeto ?? "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  t = t.replace(/^Refor[çc]o da dota[çc][ãa]o or[çc]ament[áa]ria (para|de) /i, "");
  const corte = t.search(/(,\s*(?:CNPJ|cujo|cuja|inscrit|situad|com o (?:intuito|objetivo)|visando|a fim|para atender|conforme (?:a )?demanda)\b)|((?<!\b(?:Dr|Dra|Sr|Sra|Prof|Profa|Av|Pe|Cel|Ten|Sta|Sto|n|art))\.\s)|(;\s)|(\s\()/i);
  if (corte > 15) t = t.slice(0, corte);
  t = t.replace(/[\s,.;:–-]+$/, "");
  t = t.charAt(0).toUpperCase() + t.slice(1);
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}
