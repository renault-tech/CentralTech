/**
 * Tarja de dados pessoais em documentos públicos. Puro (sem navegador, sem rede): recebe as linhas lidas pelo OCR e
 * devolve SUGESTÕES de caixas; quem decide o que fica tarjado é o gestor, página a página.
 * Coordenadas das caixas em FRAÇÃO da página (0 a 1), para valer em qualquer resolução de renderização.
 */
export type TipoDado = "cpf" | "rg" | "telefone" | "email" | "cpf_parcial" | "nome" | "texto";

export type Caixa = { x: number; y: number; w: number; h: number };

/**
 * Uma sugestão (ou uma tarja desenhada à mão, com `tipo` nulo). `ativa` = vai ser aplicada. `revisar` = sugestão ainda sem decisão
 * do gestor (aparece transparente, com ✓ para tarjar e ✗ para ignorar). `recomendada` = o leitor recomenda tarjar (telefone e
 * e-mail do rodapé, que costumam ser da Secretaria, vêm sem recomendação).
 */
export type Tarja = { id: string; pagina: number; caixa: Caixa; tipo: TipoDado | null; texto?: string; ativa: boolean; revisar?: boolean; recomendada?: boolean };

export type PalavraOcr = { texto: string; x0: number; y0: number; x1: number; y1: number };
export type LinhaOcr = { palavras: PalavraOcr[] };

export const ROTULO_DADO: Record<TipoDado, string> = { cpf: "CPF", rg: "RG", telefone: "Telefone", email: "E-mail", cpf_parcial: "CPF parcial", nome: "Nome", texto: "Texto" };

/** Dígitos verificadores do CPF (evita tarjar qualquer número de 11 dígitos). */
export function cpfValido(valor: string): boolean {
  const d = valor.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dig = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dig(9) === Number(d[9]) && dig(10) === Number(d[10]);
}

type Padrao = { tipo: TipoDado; re: RegExp; grupo?: number; valida?: (m: RegExpExecArray) => boolean; corta?: (alvo: string) => string };

const PADROES: Padrao[] = [
  // CPF formatado, tolerando espaço e vírgula no lugar de ponto (erros comuns do OCR). Só vale com os dígitos corretos.
  { tipo: "cpf", re: /(?<!\d)\d{3}\s?[.,]\s?\d{3}\s?[.,]\s?\d{3}\s?[-–]\s?\d{2}(?!\d)/g, valida: (m) => cpfValido(m[0]) },
  { tipo: "cpf", re: /(?<!\d)\d{11}(?!\d)/g, valida: (m) => cpfValido(m[0]) },
  // RG depois do rótulo ("RG", "Identidade", "CI") e no formato MG-00.000.000.
  { tipo: "rg", re: /(?:\bR\.?\s?G\.?|IDENTIDADE|\bC\.?\s?I\.?)\s*(?:N[º°o.]?|:)?\s*((?:[A-Z]{2}[-\s]?)?[0-9][0-9.\-\sA-Za-z]{4,14}[0-9A-Za-z])/gi, grupo: 1, valida: (m) => /\d{5,}/.test((m[1] ?? "").replace(/\D/g, "")) },
  // Formato MG-00.000.000; aceita um último caractere mal lido pelo OCR (ex.: "67é" no lugar de "678").
  { tipo: "rg", re: /(?<![A-Za-z])MG[-\s]?\d{1,2}[.,]?\d{3}[.,]?\d{2}[0-9A-Za-zé]?(?!\d)/gi },
  { tipo: "telefone", re: /\(\s?\d{2}\s?\)\s?9?\d{4}\s?[-.\s]?\s?\d{4}(?!\d)/g },
  { tipo: "telefone", re: /(?<!\d)\d{2}\s9\d{4}\s?[-.\s]?\s?\d{4}(?!\d)/g },
  { tipo: "telefone", re: /(?<![\d.])9?\d{4}-\d{4}(?!\d)/g },
  { tipo: "email", re: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  // CPF mascarado (ex.: ***.456.789-** ou 123.456.***-**): a parte que sobra ainda identifica a pessoa; o gestor decide.
  { tipo: "cpf_parcial", re: /(?<![\d*•])[\d*•]{3}\s?[.,]?\s?[\d*•]{3}\s?[.,]?\s?[\d*•]{3}\s?[-–]?\s?[\d*•]{2}(?![\d*•])/g, valida: (m) => /[*•]/.test(m[0]) && (m[0].match(/\d/g) ?? []).length >= 3 },
  // Nome depois de um rótulo de pessoa (não pega presidente/prefeito: o nome de dirigente fica público).
  {
    tipo: "nome",
    re: /\b(?:nome(?:\s+completo)?|destinat[áa]rio|tomador|cliente|favorecido|consumidor|contribuinte|raz[ãa]o\s+social)\b\s*(?:\/\s*raz[ãa]o\s+social)?\s*[:\-–]\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'.\s]{2,70})/gi,
    grupo: 1,
    corta: (a) => a.replace(/\s+(?:CPF|CNPJ|RG|Telefone|Fone|E-?mail|Endere[çc]o|Data|Inscri[çc][ãa]o)\b.*$/i, "").trim(),
    valida: (m) => (m[1] ?? "").trim().split(/\s+/).filter((w) => w.replace(/\W/g, "").length >= 2).length >= 2,
  },
];

const FOLGA = 0.004; // margem em volta da palavra, em fração da página

function uniao(ps: PalavraOcr[], largura: number, altura: number): Caixa {
  const x0 = Math.min(...ps.map((p) => p.x0));
  const y0 = Math.min(...ps.map((p) => p.y0));
  const x1 = Math.max(...ps.map((p) => p.x1));
  const y1 = Math.max(...ps.map((p) => p.y1));
  const x = Math.max(0, x0 / largura - FOLGA);
  const y = Math.max(0, y0 / altura - FOLGA);
  return { x, y, w: Math.min(1 - x, (x1 - x0) / largura + 2 * FOLGA), h: Math.min(1 - y, (y1 - y0) / altura + 2 * FOLGA) };
}

/** Telefone e e-mail no rodapé costumam ser os da Secretaria (ficam à mostra): a sugestão vem desmarcada. */
export const LIMITE_RODAPE = 0.9;

/**
 * Procura CPF, RG, telefone e e-mail nas linhas lidas pelo OCR de UMA página. `largura` e `altura` são as da imagem
 * que o OCR leu (as palavras vêm em pixels dessa imagem).
 */
export function sugerirTarjas(pagina: number, linhas: LinhaOcr[], largura: number, altura: number): Tarja[] {
  const saida: Tarja[] = [];
  const vistos = new Set<string>();
  for (const linha of linhas) {
    if (linha.palavras.length === 0) continue;
    const trechos: { ini: number; fim: number }[] = [];
    let texto = "";
    for (const p of linha.palavras) {
      texto += (texto ? " " : "") + p.texto;
      trechos.push({ ini: texto.length - p.texto.length, fim: texto.length });
    }
    const aceitas: { tipo: TipoDado; idx: number[] }[] = [];
    for (const padrao of PADROES) {
      padrao.re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = padrao.re.exec(texto))) {
        if (m[0].length === 0) padrao.re.lastIndex++;
        if (padrao.valida && !padrao.valida(m)) continue;
        const bruto = padrao.grupo ? m[padrao.grupo] : m[0];
        const alvo = bruto && padrao.corta ? padrao.corta(bruto) : bruto;
        if (!alvo) continue;
        if (padrao.corta && alvo.split(/\s+/).length < 2) continue;
        const ini = padrao.grupo ? m.index + m[0].indexOf(alvo) : m.index;
        const fim = ini + alvo.length;
        const idx = linha.palavras.map((_, i) => i).filter((i) => trechos[i].fim > ini && trechos[i].ini < fim);
        if (idx.length === 0) continue;
        // Um padrão mais largo já pegou estas palavras (ex.: "(32)" + "99999-1234" e depois só "99999-1234").
        if (aceitas.some((a) => a.tipo === padrao.tipo && idx.every((i) => a.idx.includes(i)))) continue;
        aceitas.push({ tipo: padrao.tipo, idx });
        const cobertas = idx.map((i) => linha.palavras[i]);
        const caixa = uniao(cobertas, largura, altura);
        const chave = `${padrao.tipo}:${caixa.x.toFixed(3)}:${caixa.y.toFixed(3)}`;
        if (vistos.has(chave)) continue;
        vistos.add(chave);
        const noRodape = caixa.y > LIMITE_RODAPE;
        saida.push({
          id: `s-${pagina}-${saida.length}`,
          pagina,
          caixa,
          tipo: padrao.tipo,
          texto: alvo.trim(),
          ativa: !(noRodape && (padrao.tipo === "telefone" || padrao.tipo === "email")),
          recomendada: !(noRodape && (padrao.tipo === "telefone" || padrao.tipo === "email")),
        });
      }
    }
  }
  return saida;
}

/** Caixa desenhada à mão a partir de dois cantos (em fração da página, em qualquer ordem). */
export function caixaDeDoisPontos(ax: number, ay: number, bx: number, by: number): Caixa {
  const c = (v: number) => Math.min(1, Math.max(0, v));
  const x0 = c(Math.min(ax, bx));
  const y0 = c(Math.min(ay, by));
  return { x: x0, y: y0, w: c(Math.max(ax, bx)) - x0, h: c(Math.max(ay, by)) - y0 };
}

/** Uma caixa minúscula (clique sem arrastar) não vira tarja. */
export function caixaUtil(c: Caixa): boolean {
  return c.w > 0.01 && c.h > 0.004;
}

export type PassoCompressao = { dpi: number; qualidade: number };

/** Do melhor ao menor: tenta-se cada passo até o PDF caber no limite de tamanho. */
export const PASSOS_COMPRESSAO: PassoCompressao[] = [
  { dpi: 150, qualidade: 0.75 },
  { dpi: 150, qualidade: 0.6 },
  { dpi: 130, qualidade: 0.55 },
  { dpi: 110, qualidade: 0.5 },
  { dpi: 96, qualidade: 0.45 },
  { dpi: 80, qualidade: 0.4 },
];

export const ALVO_BYTES = 3 * 1024 * 1024;

/** Quantas páginas já foram vistas inteiras: a publicação só libera depois de conferir todas. */
export function faltaConferir(totalPaginas: number, vistas: ReadonlySet<number>): number[] {
  const f: number[] = [];
  for (let p = 1; p <= totalPaginas; p++) if (!vistas.has(p)) f.push(p);
  return f;
}

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}*]/gu, "");

/**
 * Procura um texto digitado pelo gestor (nome, número…) nas linhas lidas de UMA página, sem diferenciar maiúsculas, acentos nem
 * pontuação. Cada ocorrência vira uma sugestão para o gestor decidir. Uma palavra só (com 4+ letras) também casa dentro de outra.
 */
export function buscarTexto(pagina: number, linhas: LinhaOcr[], largura: number, altura: number, termo: string): Tarja[] {
  const alvo = termo.trim().split(/\s+/).map(normalizar).filter(Boolean);
  if (alvo.length === 0) return [];
  const saida: Tarja[] = [];
  for (const linha of linhas) {
    const ps = linha.palavras.map((p) => normalizar(p.texto));
    for (let i = 0; i + alvo.length <= ps.length; i++) {
      const casa = alvo.every((t, j) => ps[i + j] === t || (alvo.length === 1 && t.length >= 4 && ps[i + j].includes(t)));
      if (!casa) continue;
      saida.push({ id: `t-${pagina}-${saida.length}-${Math.round(linha.palavras[i].y0)}`, pagina, caixa: uniao(linha.palavras.slice(i, i + alvo.length), largura, altura), tipo: "texto", texto: termo.trim(), ativa: false, recomendada: true });
    }
  }
  return saida;
}
