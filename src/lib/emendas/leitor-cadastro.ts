import { extrairDataDocumento } from "@/lib/documentos/data-documento";
/**
 * Lê o TEXTO de um termo, aditivo, plano de trabalho ou extrato e PROPÕE os dados de cadastro da parceria (conta, vigência,
 * gestores, nº do termo, data do extrato). Conservador de propósito: só devolve um campo quando há UM candidato inequívoco;
 * na dúvida devolve nada e o cadastro fica como está. Puro, sem rede.
 */
import { datasDePublicacao, numeroDoTermo } from "@/lib/emendas/leitor-parceria";

export type LeituraCadastro = {
  contaBancaria: string | null;
  vigenciaInicio: string | null;
  vigenciaFim: string | null;
  gestorPmc: string | null;
  gestorOsc: string | null;
  numeroTermo: string | null;
  dataPublicacaoExtrato: string | null;
};

const VAZIA: LeituraCadastro = { contaBancaria: null, vigenciaInicio: null, vigenciaFim: null, gestorPmc: null, gestorOsc: null, numeroTermo: null, dataPublicacaoExtrato: null };

const MESES: Record<string, number> = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };

const BANCOS: [RegExp, string][] = [
  [/caixa\s+econ[oô]mica(?:\s+federal)?|\bcef\b/i, "Caixa Econômica Federal"],
  [/banco\s+do\s+brasil|\bbb\b/i, "Banco do Brasil"],
  [/sicredi/i, "Sicredi"],
  [/sicoob/i, "Sicoob"],
  [/bradesco/i, "Bradesco"],
  [/ita[uú]/i, "Itaú"],
  [/santander/i, "Santander"],
];

function semAcento(t: string) {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

function iso(d: number, m: number, a: number): string | null {
  if (a < 2000 || a > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const x = new Date(Date.UTC(a, m - 1, d));
  if (x.getUTCMonth() !== m - 1) return null;
  return `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function dataDe(s: string): string | null {
  const t = semAcento(s).trim();
  let m = t.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]));
  m = t.match(/^(\d{1,2})(?:o|º|°)?\s+de\s+([a-z]+)\s+de\s+(\d{4})$/);
  if (m && MESES[m[2]]) return iso(Number(m[1]), MESES[m[2]], Number(m[3]));
  return null;
}

const DATA = String.raw`(\d{1,2}[/.]\d{1,2}[/.]\d{4}|\d{1,2}\s*(?:o|º|°)?\s+de\s+[A-Za-zÀ-ú]+\s+de\s+\d{4})`;

/** Conta específica da parceria: "Caixa Econômica Federal, Agência 0108, Conta Corrente nº 568634733-2". Só se houver uma única. */
export function contaDoTexto(texto: string): string | null {
  const t = texto.normalize("NFC").replace(/\s+/g, " ");
  const achadas = new Map<string, string>();
  const re = /(caixa\s+econ[oô]mica(?:\s+federal)?|banco\s+do\s+brasil|sicredi|sicoob|bradesco|ita[uú]|santander)[^0-9]{0,40}?ag[eê]ncia[^0-9]{0,12}([\d.]+(?:\s*-\s*\d)?)[^0-9]{0,50}?(?:conta(?:\s+corrente|\s+poupan[cç]a)?|c\/c|c\.c\.)[^0-9]{0,15}([\d.]+(?:\s*-\s*\d{1,2})?)/gi;
  for (const m of t.matchAll(re)) {
    const banco = BANCOS.find(([r]) => r.test(m[1]))?.[1];
    if (!banco) continue;
    const ag = m[2].replace(/\s+/g, "");
    const cc = m[3].replace(/\s+/g, "");
    if (ag.replace(/\D/g, "").length < 3 || cc.replace(/\D/g, "").length < 4) continue;
    achadas.set(`${banco}|${ag.replace(/\D/g, "")}|${cc.replace(/\D/g, "")}`, `${banco}, Agência ${ag}, Conta Corrente nº ${cc}`);
  }
  return achadas.size === 1 ? [...achadas.values()][0] : null;
}

/** Vigência escrita com as duas datas ("vigência de 01/07/2026 a 30/06/2027"). Só se houver um único par coerente. */
export function vigenciaDoTexto(texto: string): { inicio: string; fim: string } | null {
  const t = texto.normalize("NFC").replace(/\s+/g, " ");
  const achados = new Map<string, { inicio: string; fim: string }>();
  const re = new RegExp(String.raw`vig[eê]ncia[^.;]{0,120}?${DATA}\s*(?:a|at[eé]|ao dia|e)\s*${DATA}`, "gi");
  for (const m of t.matchAll(re)) {
    const inicio = dataDe(m[1]);
    const fim = dataDe(m[2]);
    if (inicio && fim && fim > inicio) achados.set(`${inicio}|${fim}`, { inicio, fim });
  }
  return achados.size === 1 ? [...achados.values()][0] : null;
}

/**
 * Gestor com o papel claro no texto (Prefeitura × entidade). Papel duvidoso = não devolve. Aceita "Gestor …: Nome" e a
 * redação do termo "gestor pela entidade o Sr. Nome, brasileiro, …" (emenda 180).
 */
export function gestoresDoTexto(texto: string): { pmc: string | null; osc: string | null } {
  const t = texto.normalize("NFC").replace(/\s+/g, " ");
  const pmc = new Set<string>();
  const osc = new Set<string>();
  const re = /[Gg]estor(?:a)?([^:]{0,100}?)(?::|\s+(?:o|a)\s+(?:Sr|Sra|Senhor|Senhora|Dr|Dra)\.?)\s*((?:[A-ZÀ-Ú][\p{L}'’]+)(?:\s+(?:d[aeo]s?|e|[A-ZÀ-Ú][\p{L}'’]+)){1,6})(?=\s*[,;.(]|\s+(?:matr[ií]cula|cpf|rg|cargo|portaria|decreto|e-mail|telefone|nomead|designad)|$)/gu;
  for (const m of t.matchAll(re)) {
    const ctx = semAcento(m[1]);
    const nome = m[2].trim();
    if (nome.split(/\s+/).length < 2) continue;
    const ehPmc = /administracao|municip|prefeitura|secretaria|poder publico/.test(ctx);
    const ehOsc = /organizacao|entidade|osc|dirigente|parceira|convenente/.test(ctx);
    if (ehPmc && !ehOsc) pmc.add(nome);
    else if (ehOsc && !ehPmc) osc.add(nome);
  }
  return { pmc: pmc.size === 1 ? [...pmc][0] : null, osc: osc.size === 1 ? [...osc][0] : null };
}

export type TipoLido = "termo" | "convenio" | "termo_aditivo" | "plano_trabalho" | "extrato";
export const TIPOS_QUE_ATUALIZAM_CADASTRO: TipoLido[] = ["termo", "convenio", "termo_aditivo", "plano_trabalho", "extrato"];

/** O que cada tipo de documento pode propor ao cadastro (o extrato só traz a publicação; o aditivo não traz o nº do termo). */
export function lerCadastro(texto: string, tipo: TipoLido): LeituraCadastro {
  if (tipo === "extrato") {
    const datas = datasDePublicacao(texto);
    return { ...VAZIA, dataPublicacaoExtrato: datas.length === 1 ? datas[0] : null };
  }
  const vig = vigenciaDoTexto(texto);
  const g = gestoresDoTexto(texto);
  return {
    contaBancaria: contaDoTexto(texto),
    vigenciaInicio: vig?.inicio ?? null,
    vigenciaFim: vig?.fim ?? null,
    gestorPmc: g.pmc,
    gestorOsc: g.osc,
    numeroTermo: tipo === "termo" || tipo === "convenio" ? numeroDoTermo(texto) : null,
    dataPublicacaoExtrato: null,
  };
}

/** Duas contas são a mesma quando agência e conta têm os mesmos dígitos (o texto do cadastro é livre). */
export function mesmaConta(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const nums = (s: string) => (s.match(/\d[\d.\-]*\d|\d/g) ?? []).map((x) => x.replace(/\D/g, "").replace(/^0+/, "")).filter((x) => x.length >= 3);
  const na = nums(a);
  const nb = nums(b);
  return na.length >= 2 && nb.length >= 2 && na.every((x) => nb.includes(x)) && nb.every((x) => na.includes(x));
}

/**
 * O documento DECLARA que altera a vigência/prazo? ("prorroga a vigência", "fica alterada a vigência", "nova vigência",
 * "passa a vigorar até", "acréscimo de prazo"…). Documento que só sana outro erro (conta, gestor, assinatura) repete a
 * vigência do termo original e não a altera: nesse caso a vigência já cadastrada vale. Regra do dono (10/12/2026).
 */
export function declaraAlteracaoDeVigencia(texto: string): boolean {
  const t = semAcento(texto).toLowerCase().replace(/\s+/g, " ");
  const verbos =
    /(prorroga\w*|prorrogac\w*|altera\w*|retifica\w*|nova vigencia|novo prazo|passa(m)? a vigorar|fica(m)? (prorrogad|alterad|estendid)\w*|acrescimo de prazo|extensao d[oa] (prazo|vigencia)|aditamento de prazo)/g;
  // Mesma frase e perto do verbo: "altera a conta bancária. Vigência de 12 meses." não é alteração de vigência.
  for (const frase of t.split(/[.;]/)) {
    for (const m of frase.matchAll(verbos)) {
      const i = m.index ?? 0;
      const janela = frase.slice(Math.max(0, i - 60), i + m[0].length + 60);
      if (/vigencia|prazo|vigorar/.test(janela)) return true;
    }
  }
  return false;
}

/**
 * Data em que o termo/convênio foi ASSINADO, lida do próprio documento. Vale a data das assinaturas digitais ("Data: 24/03/2026",
 * "Dados: 2026.03.24"): é quando a parceria passa a produzir efeitos e a vigência começa (cláusula "contado a partir de sua assinatura").
 * Com várias assinaturas, a ÚLTIMA (o instrumento só está completo quando todos assinam). Sem assinatura digital, cai para a data escrita
 * no fecho ("Cataguases, 20 de março de 2026"). Devolve também de onde veio, para a tela explicar.
 */
export function assinaturaDoTexto(texto: string, hoje: string): { data: string; origem: "assinatura_digital" | "data_escrita" } | null {
  const t = texto.replace(/\s+/g, " ");
  const anoOk = (a: number) => a >= 2015 && a <= Number(hoje.slice(0, 4)) + 1;
  const datas = new Set<string>();
  for (const m of t.matchAll(/\bData:\s*(\d{2})\/(\d{2})\/(\d{4})\s+\d{2}:\d{2}/g)) if (anoOk(+m[3])) datas.add(`${m[3]}-${m[2]}-${m[1]}`);
  for (const m of t.matchAll(/\bDados:\s*(\d{4})\.(\d{2})\.(\d{2})\b/g)) if (anoOk(+m[1])) datas.add(`${m[1]}-${m[2]}-${m[3]}`);
  const validas = [...datas].filter((d) => d <= hoje && !Number.isNaN(Date.parse(d)));
  if (validas.length) return { data: validas.sort().at(-1) as string, origem: "assinatura_digital" };
  const escrita = extrairDataDocumento(t, hoje);
  return escrita.data && escrita.confianca === "alta" ? { data: escrita.data, origem: "data_escrita" } : null;
}
