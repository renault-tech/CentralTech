import type { TipoNorma } from "@/types/emendas";

/**
 * Procura, no texto de uma lei (artigo digitado ou PDF anexado), os pontos que definem regras da plataforma: percentual das emendas,
 * parte da saúde, restos a pagar, prazos de análise e de remanejamento, cota, valor aprovado, data de encerramento dos empenhos.
 * Puro e testado. SÓ PROPÕE: cada achado traz o trecho lido e nada muda sem a pessoa confirmar. Na dúvida, não devolve.
 */
export type ChaveLida = "loa_publicacao" | "loa_numero" | "cota" | "aprovado" | "dias_analise" | "dias_remanejamento" | "percentual_rcl" | "saude_min" | "restos_pct" | "limite_empenho";
export type Achado = { chave: ChaveLida; valor: number | string; trecho: string; referencia: string };

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const numero = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));

function dataDoTrecho(t: string): string | null {
  const barra = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/.exec(t);
  const extenso = /\b(\d{1,2})[º°]?\s+de\s+([a-zç]+)\s+de\s+(\d{4})\b/i.exec(t);
  const [d, m, a] = barra ? [Number(barra[1]), Number(barra[2]), barra[3]] : extenso ? [Number(extenso[1]), MESES.map(semAcento).indexOf(semAcento(extenso[2])) + 1, extenso[3]] : [0, 0, ""];
  if (!(d >= 1 && d <= 31 && m >= 1 && m <= 12)) return null;
  const iso = `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return new Date(`${iso}T12:00:00Z`).toISOString().slice(0, 10) === iso ? iso : null;
}

/** Frases do texto, sem quebrar em "Art. 98" nem em "n. 5", com o artigo em que cada uma está. */
function frases(texto: string): { frase: string; referencia: string }[] {
  const corrido = texto.replace(/-\s*\n\s*/g, "").replace(/\s+/g, " ");
  const partes = corrido.split(/(?<!\b(?:art|arts|inc|al|n|no|nº|cf|v|p|pág)\.)(?<=[.;])\s+/i);
  let artigo = "";
  let paragrafo = "";
  return partes.map((p) => {
    const a = /\bArt\.\s*(\d+(?:\.\d+)?)[º°]?/.exec(p);
    if (a) [artigo, paragrafo] = [a[1], ""];
    const s = /§\s*(\d+)[º°]?/.exec(p);
    if (s && s.index < 40) paragrafo = s[1];
    return { frase: p.trim(), referencia: artigo ? `Art. ${artigo}${paragrafo ? `, § ${paragrafo}` : ""}` : "Trecho lido" };
  });
}

export function lerDefinicoes(texto: string, tipo: TipoNorma): Achado[] {
  const out: Achado[] = [];
  const add = (chave: ChaveLida, valor: number | string, frase: string, referencia: string) => {
    if (!out.some((x) => x.chave === chave && x.valor === valor)) out.push({ chave, valor, trecho: frase.length > 600 ? `${frase.slice(0, 597)}…` : frase, referencia });
  };

  if (tipo === "loa") {
    const cab = /\bLei\b[^\d\n]{0,40}?n[º°.o]*\s*(\d{1,2}\.?\d{3})\s*,?\s*de\s+(\d{1,2}[º°]?\s+de\s+[a-zç]+\s+de\s+\d{4}|\d{1,2}\/\d{1,2}\/\d{4})/i.exec(texto.replace(/\s+/g, " ").slice(0, 3000));
    const data = cab ? dataDoTrecho(cab[2]) : null;
    if (cab && data) {
      const n = cab[1].includes(".") ? cab[1] : cab[1].replace(/(\d)(\d{3})$/, "$1.$2");
      add("loa_numero", `Lei ${n}/${data.slice(0, 4)}`, cab[0], "Identificação da lei");
      add("loa_publicacao", data, cab[0], "Identificação da lei");
    }
  }

  for (const { frase, referencia } of frases(texto)) {
    const f = semAcento(frase);
    const daEmenda = /\bemendas?\b/.test(f);

    for (const m of f.matchAll(/(\d{1,3}(?:,\d{1,4})?)\s*(?:%|por cento)/g)) {
      const v = numero(m[1]);
      const depois = f.slice(m.index + m[0].length).split(/\d\s*%/)[0].slice(0, 200);
      const daReceita = depois.includes("receita corrente liquida");
      if (daReceita && f.includes("restos a pagar")) {
        if (v > 0 && v <= 5) add("restos_pct", v, frase, referencia);
      } else if (daReceita && daEmenda && !/\bbancada\b/.test(f)) {
        if (v > 0 && v <= 5) add("percentual_rcl", v, frase, referencia);
      } else if (daEmenda && !daReceita && /saude/.test(depois.slice(0, 140)) && !/receita|imposto/.test(depois.slice(0, 80)) && v >= 1 && v <= 100) add("saude_min", v, frase, referencia);
    }
    if (daEmenda && /\bmetade\b.{0,160}saude/.test(f)) add("saude_min", 50, frase, referencia);

    // "60 dias para comunicar os impedimentos e 30 dias para indicar os remanejamentos": cada número vai com o que vem logo depois dele.
    const dias = [...f.matchAll(/\b(\d{1,3})\s*(?:\([^)]{3,60}\)\s*)?dias\b/g)];
    dias.forEach((m, i) => {
      const v = Number(m[1]);
      if (!(v >= 1 && v <= 365)) return;
      const fimAnterior = i ? dias[i - 1].index + dias[i - 1][0].length : 0;
      const depois = f.slice(m.index + m[0].length, dias[i + 1]?.index ?? f.length).slice(0, 320);
      const alvo = /impediment|remaneja/.test(depois) ? depois : f.slice(Math.max(fimAnterior, m.index - 160), m.index);
      const imp = alvo.search(/impediment/);
      const rem = alvo.search(/remaneja/);
      if (imp < 0 && rem < 0) return;
      if (rem < 0 || (imp >= 0 && imp < rem)) add("dias_analise", v, frase, referencia);
      else if (/legislativ|camara|indica/.test(alvo)) add("dias_remanejamento", v, frase, referencia);
    });

    // Cada valor em reais vai só com o que está entre ele e os valores vizinhos.
    const reais = [...f.matchAll(/r\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/g)];
    reais.forEach((m, i) => {
      const v = numero(m[1]);
      const antes = f.slice(Math.max(i ? reais[i - 1].index + reais[i - 1][0].length : 0, m.index - 120), m.index);
      const depois = f.slice(m.index + m[0].length, Math.min(reais[i + 1]?.index ?? f.length, m.index + m[0].length + 90));
      if (/(?:por|cada) (?:vereador|parlamentar)/.test(antes + "|" + depois)) add("cota", v, frase, referencia);
      else if (tipo === "loa" && /emendas (?:parlamentares|individuais|impositivas)/.test(antes + "|" + depois) && v >= 1000) add("aprovado", v, frase, referencia);
    });

    if (tipo === "decreto" && /empenh/.test(f) && /\bate\b/.test(f)) {
      const d = dataDoTrecho(frase.slice(Math.max(0, f.search(/\bate\b/))));
      if (d) add("limite_empenho", d, frase, referencia);
    }
  }
  return out;
}
