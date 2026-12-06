/**
 * Data em que o documento foi FEITO, lida do texto do próprio arquivo (camada de texto do PDF ou OCR). Puro e testado.
 * O resultado é só uma SUGESTÃO: quem envia confirma ou corrige (o OCR erra), e sem data achada o campo fica manual.
 */

const MESES: Record<string, number> = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };

export type CandidataData = { data: string; indice: number; pontos: number };
export type LeituraData = { data: string | null; confianca: "alta" | "baixa" | "nenhuma"; candidatas: string[] };

const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function valida(a: number, m: number, d: number, hoje: string): string | null {
  if (a < 1990 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(a, m - 1, d));
  if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  const iso = dt.toISOString().slice(0, 10);
  return iso > hoje ? null : iso; // documento não é do futuro
}

/** Todas as datas do texto (dd/mm/aaaa, dd.mm.aaaa, dd-mm-aaaa, "6 de dezembro de 2026"), com a posição e a pontuação. */
export function datasDoTexto(texto: string, hoje: string): CandidataData[] {
  const bruto = texto.replace(/\s+/g, " ");
  const t = semAcento(bruto);
  const achadas: { iso: string; indice: number; fim: number }[] = [];

  for (const m of t.matchAll(/\b(\d{1,2})\s*[/.\-]\s*(\d{1,2})\s*[/.\-]\s*(\d{4})\b/g)) {
    const iso = valida(+m[3], +m[2], +m[1], hoje);
    if (iso) achadas.push({ iso, indice: m.index ?? 0, fim: (m.index ?? 0) + m[0].length });
  }
  for (const m of t.matchAll(/\b(\d{1,2})\s*(?:º|o|°)?\s+de\s+([a-z]+)\s+de\s+(\d{4})\b/g)) {
    const mes = MESES[m[2]];
    if (!mes) continue;
    const iso = valida(+m[3], mes, +m[1], hoje);
    if (iso) achadas.push({ iso, indice: m.index ?? 0, fim: (m.index ?? 0) + m[0].length });
  }

  return achadas
    .map((a) => {
      const antes = t.slice(Math.max(0, a.indice - 28), a.indice);
      let pontos = 0;
      if (/cataguases\s*[,-]?\s*$/.test(antes) || /\bdata(?:do)?\s*(?:do documento)?\s*:?\s*$/.test(antes) || /\bemitid[oa] em\s*:?\s*$/.test(antes)) pontos += 3; // "Cataguases, 6 de…", "Data:"
      if (/\b(?:vencimento|validade|valido ate|prazo|vigencia|ate)\s*:?\s*$/.test(antes)) pontos -= 3; // datas de prazo não são a do documento
      if (a.indice > t.length * 0.6) pontos += 1; // data da assinatura fica no fim
      return { data: a.iso, indice: a.indice, pontos };
    })
    .sort((x, y) => x.indice - y.indice);
}

export function extrairDataDocumento(texto: string, hoje: string): LeituraData {
  const c = datasDoTexto(texto, hoje);
  if (!c.length) return { data: null, confianca: "nenhuma", candidatas: [] };
  const distintas = [...new Set(c.map((x) => x.data))];
  const melhor = [...c].sort((x, y) => y.pontos - x.pontos || y.indice - x.indice)[0]!;
  const unica = distintas.length === 1;
  return { data: melhor.data, confianca: melhor.pontos >= 3 || unica ? "alta" : "baixa", candidatas: distintas };
}
