import { dataBr } from "@/lib/emendas/regras";
import type { TipoImpedimento } from "@/lib/emendas/impedimentos";

/**
 * Texto do fundamento do ofício à Câmara, montado SÓ com fatos que a plataforma já tem sobre o impedimento: tipo, justificativa
 * e motivo do cadastro, diligências, a data e o número dos documentos anexados (ofício da secretaria, parecer) e o que o texto
 * desses documentos diz sobre a resposta da entidade. Nunca inventa: o que não consta fica de fora, e a falta de resposta da
 * entidade só é afirmada quando algum documento ou registro diz isso (nos demais casos, "não consta dos autos").
 */

export type RespostaEntidade = "sem_resposta" | "nao_entregou" | "desistencia" | "recusa" | null;

export type DocumentoCitado = { data: string | null; numero?: string | null; rotulo?: string | null };

export type Motivo = { titulo: string; frase: string };

export type FatosDoOficio = {
  tipo: TipoImpedimento;
  secretaria: string | null;
  entidade: string | null;
  justificativa: string;
  motivoNaoRegularizado: string | null;
  diligencias: { data: string; descricao: string }[];
  /** Documento do passo 1 (ofício da secretaria, manifestação ou ofício da entidade). */
  documento: DocumentoCitado | null;
  /** Parecer da Procuradoria (passo 3). */
  parecer: DocumentoCitado | null;
  resposta: RespostaEntidade;
  /** Quem assinou/emitiu o documento do passo 1, lido do timbre ("Secretaria de Administração"); null se não deu para ler. */
  autor?: string | null;
  /** Obstáculos listados (a, b, c…) no documento do passo 1. */
  motivos?: Motivo[];
  /** O documento do passo 1 pede à entidade a formalização da desistência (e em que prazo). */
  pediuDesistencia?: { prazo: string | null } | null;
  /** O que o parecer conclui. */
  conclusaoParecer?: "impedimento_tecnico" | "desistencia" | null;
};

const NUMERO_DOC = /\b(of[ií]cio|memorando|comunica[çc][ãa]o interna|parecer(?:\s+jur[ií]dico)?|ci)\s*(?:de\s+)?(?:n[ºo°.]*|n[uú]mero)?[\s.:º°]*(\d{1,5})\s*[\/\-]\s*(20\d{2})/gi;

/** Procura "Ofício nº 136/2026", "Memorando 241/2026", "Parecer nº 12/2026" no texto. Devolve o primeiro do tipo pedido. */
export function numeroDeDocumento(texto: string, tipos: ("oficio" | "memorando" | "parecer")[]): { rotulo: string; numero: string } | null {
  for (const m of texto.matchAll(NUMERO_DOC)) {
    const t = m[1].toLowerCase();
    const chave = t.startsWith("of") ? "oficio" : t.startsWith("mem") ? "memorando" : t.startsWith("parecer") ? "parecer" : null;
    if (!chave || !tipos.includes(chave)) continue;
    const nome = chave === "oficio" ? "Ofício" : chave === "memorando" ? "Memorando" : "Parecer";
    return { rotulo: nome, numero: `${Number(m[2])}/${m[3]}` };
  }
  return null;
}

/** O que os textos dizem sobre a resposta da entidade. A ordem importa: a falta de resposta é o caso mais específico. */
export function respostaDoTexto(texto: string): RespostaEntidade {
  const t = texto.toLowerCase();
  if (/n[ãa]o\s+(respondeu|houve\s+resposta|se\s+manifestou|apresentou\s+(resposta|manifesta[çc][ãa]o))|sem\s+resposta|decorrido\s+o\s+prazo\s+sem/.test(t)) return "sem_resposta";
  if (/n[ãa]o\s+(entregou|apresentou|encaminhou|enviou)[^.]{0,60}(documenta[çc][ãa]o|documentos?|certid)/.test(t)) return "nao_entregou";
  if (/desist[êe]ncia|desistiu/.test(t)) return "desistencia";
  if (/recusa|recusou|n[ãa]o\s+tem\s+interesse|declina/.test(t)) return "recusa";
  return null;
}

const normaliza = (t: string) => t.replace(/[ \t]+/g, " ");

/** Nome da secretaria no timbre do documento ("SECRETARIA DE AGRICULTURA E MEIO AMBIENTE"). */
export function autorDoDocumento(texto: string): string | null {
  const m = /SECRETARIA\s+DE\s+((?:(?:[A-ZÀ-Ý]{2,}|E|DE|DA|DO|DOS|DAS)\s+){0,6}[A-ZÀ-Ý]{2,})/.exec(normaliza(texto.slice(0, 600)).replace(/\s+/g, " "));
  if (!m) return null;
  const palavras = m[1].toLowerCase().split(" ");
  // O timbre às vezes é seguido de "CATAGUASES PREFEITURA" em caixa alta: corta ali.
  const corte = palavras.findIndex((w) => w === "cataguases" || w === "prefeitura");
  const nome = (corte >= 0 ? palavras.slice(0, corte) : palavras).map((w, i) => (["e", "de", "da", "do", "dos", "das"].includes(w) && i > 0 ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
  return nome.length >= 4 ? `Secretaria de ${nome}` : null;
}

/** Itens a), b), c)… de um ofício: "título: primeira frase". Só vale com 2 ou mais itens em sequência a partir de "a)". */
export function motivosDoOficio(texto: string): Motivo[] {
  const out: Motivo[] = [];
  for (const m of texto.matchAll(/^[ \t]*([a-e])\)\s+([^:\n]{4,90}):[ \t]*([^\n]+)/gim)) {
    if (m[1].toLowerCase() !== "abcde"[out.length]) break;
    const titulo = m[2].trim();
    const frase = (/^(.{20,260}?[.;])(?:\s|$)/.exec(m[3].trim())?.[1] ?? m[3].trim().slice(0, 240)).replace(/[.;\s]+$/, "");
    out.push({ titulo: titulo.charAt(0).toLowerCase() + titulo.slice(1), frase });
  }
  return out.length >= 2 ? out : [];
}

/** O ofício da secretaria pede a desistência da entidade? ("formalizando a desistência… prazo de até 48 (quarenta e oito) horas"). */
export function pedidoDeDesistencia(texto: string): { prazo: string | null } | null {
  const t = normaliza(texto).replace(/\s+/g, " ");
  if (!/(formaliz\w*|formalizando)\s+(a\s+)?desist[êe]ncia|of[ií]cio\s+de\s+desist[êe]ncia/i.test(t)) return null;
  const p = /prazo\s+de\s+(?:at[ée]\s+)?(\d{1,3})\s*(?:\(([^)]{3,40})\)\s*)?(horas|dias)/i.exec(t);
  return { prazo: p ? `${p[1]}${p[2] ? ` (${p[2].trim()})` : ""} ${p[3].toLowerCase()}` : null };
}

/** Conclusão do parecer: lê só a parte "CONCLUSÃO" (a ementa cita de tudo um pouco). */
export function conclusaoDoParecer(texto: string): "impedimento_tecnico" | "desistencia" | null {
  const i = texto.search(/\bCONCLUS[ÃA]O\b/);
  const c = (i >= 0 ? texto.slice(i) : texto).toLowerCase().replace(/\s+/g, " ");
  if (/impedimento de ordem t[ée]cnica insuper[aá]vel/.test(c)) return "impedimento_tecnico";
  if (/reconhecer a desist[êe]ncia|reconhecimento d[ae] desist[êe]ncia/.test(c)) return "desistencia";
  return null;
}

/** Incisos do art. 48, § 2º, da LDO citados nos documentos ("art. 48, § 2º, VI", "art. 48, caput e §§ 1º e 2º, VI e VIII"), todos reunidos. */
export function incisosDaLdo(texto: string): string | null {
  const t = texto.replace(/\s+/g, " ");
  const valor = (r: string) => ({ I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 })[r] ?? 99;
  const achados = new Set<string>();
  for (const m of t.matchAll(/art(?:igo|\.)?\s*48[^;.]{0,40}?§§?\s*(?:\d[ºo°]?\s*(?:,|e)\s*)*2[ºo°]?,?\s*((?:[IVX]{1,5})(?:\s*(?:,|e)\s*[IVX]{1,5})*)/g)) for (const r of m[1].split(/\s*(?:,|e)\s*/)) if (valor(r) < 99) achados.add(r);
  const lista = [...achados].sort((x, y) => valor(x) - valor(y));
  if (!lista.length) return null;
  return lista.length === 1 ? lista[0] : `${lista.slice(0, -1).join(", ")} e ${lista[lista.length - 1]}`;
}

const GENERICAS = /^(manifesta[çc][ãa]o\s+da\s+entidade\.?|conforme\s+(of[ií]cio|memorando|comunica[çc][ãa]o)[\s\S]{0,140})$/i;
const MOTIVO_DO_SISTEMA = /^(sem fase de regulariza[çc][ãa]o|n[ãa]o h[áa] prazo para regulariza[çc][ãa]o)/i;

function frase(t: string): string {
  const s = t.replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();
  const letras = s.replace(/[^A-Za-zÀ-ÿ]/g, "");
  const maiusculas = letras.replace(/[^A-ZÀ-Ý]/g, "").length;
  // Texto digitado em CAIXA ALTA vira minúsculas; o resto fica como está.
  return letras.length > 8 && maiusculas / letras.length > 0.6 ? s.toLowerCase() : s;
}

const minuscula = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const maiuscula = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** "Secretaria de Saúde", "Gabinete"… A lista de secretarias é curta; o nome cadastrado nunca é alterado além do artigo. */
export function nomeDaSecretaria(nome: string | null): string | null {
  if (!nome) return null;
  const n = nome.trim();
  if (/^(secretaria|gabinete|procuradoria|fundo)/i.test(n)) return n;
  return `Secretaria de ${n}`;
}

function citacao(d: DocumentoCitado | null): string {
  if (!d) return "documento constante do processo";
  const nome = d.numero ? `${d.rotulo ?? "Ofício"} nº ${d.numero}` : "documento";
  return `o ${nome}${d.data ? `, datado de ${dataBr(d.data)}` : ""}`;
}

function motivoLegal(f: FatosDoOficio, entidade: string): string {
  switch (f.resposta) {
    case "sem_resposta":
      return `a entidade ${entidade} foi notificada a apresentar a documentação exigida e não respondeu no prazo concedido`;
    case "nao_entregou":
      return `a entidade ${entidade} não entregou a documentação exigida no prazo legal`;
    case "desistencia":
      return `a entidade ${entidade} desistiu da emenda`;
    case "recusa":
      return `a entidade ${entidade} manifestou a recusa da emenda`;
    default: {
      const j = !GENERICAS.test(f.justificativa.trim()) ? frase(f.justificativa) : "";
      return j ? `foi constatado impedimento de ordem legal: ${minuscula(j)}; não consta dos autos manifestação da entidade ${entidade} capaz de sanar a pendência` : `foi constatado impedimento de ordem legal à execução da emenda pela entidade ${entidade}, e não consta dos autos manifestação da entidade capaz de sanar a pendência`;
    }
  }
}

export function montarFundamento(f: FatosDoOficio): string {
  const entidade = f.entidade?.trim() || "beneficiária";
  const doc = citacao(f.documento);
  const autor = f.autor ? `, da ${f.autor}` : "";
  const abertura = `Conforme ${doc}${autor}`;
  const partes: string[] = [];
  let falouDaResposta = false;

  if (f.motivos && f.motivos.length >= 2) {
    // O próprio ofício da secretaria lista os obstáculos: usa as palavras dele (título e primeira frase de cada item).
    // O ofício tem de caber em uma página: com todos os detalhes só se couber; senão detalha o primeiro item (o motivo principal) e os demais só pelo título.
    const completo = f.motivos.map((m) => `${m.titulo} (${minuscula(m.frase)})`).join("; ");
    const principal = f.motivos.map((m, i) => (i === 0 ? `${m.titulo} (${minuscula(m.frase)})` : m.titulo)).join("; ");
    const itens = completo.length <= 480 ? completo : principal.length <= 520 ? principal : f.motivos.map((m) => m.titulo).join("; ");
    partes.push(`${abertura}, foram apontados os seguintes obstáculos à execução da emenda: ${itens}.`);
  } else if (f.pediuDesistencia) {
    partes.push(`${abertura}, solicitou-se à entidade ${entidade}${f.pediuDesistencia.prazo ? `, no prazo de ${f.pediuDesistencia.prazo},` : ""} a formalização da desistência do recurso.`);
  } else if (f.tipo === "recusa") {
    const resp = f.resposta === "desistencia" ? "manifestou a desistência" : "manifestou formalmente a recusa";
    partes.push(`${abertura}, a entidade ${entidade} ${resp} da emenda.`);
  } else if (f.tipo === "legal") {
    partes.push(`${abertura}, ${motivoLegal(f, entidade)}.`);
    falouDaResposta = f.resposta === "sem_resposta" || f.resposta === "nao_entregou";
  } else {
    const j = !GENERICAS.test(f.justificativa.trim()) ? frase(f.justificativa) : "";
    partes.push(j ? `${abertura}, foi constatado impedimento de ordem técnica: ${minuscula(j)}.` : `${abertura}, foi constatado impedimento de ordem técnica à execução da emenda.`);
  }

  if (f.resposta === "sem_resposta" && !falouDaResposta) partes.push(`Não houve resposta da entidade ${entidade} no prazo concedido.`);

  // Detalhe do cadastro que o documento não trouxe (só impedimento técnico sem lista de motivos).
  const motivo = f.motivoNaoRegularizado && !MOTIVO_DO_SISTEMA.test(f.motivoNaoRegularizado.trim()) ? frase(f.motivoNaoRegularizado) : "";
  if (motivo && f.tipo === "tecnico" && !(f.motivos && f.motivos.length)) partes.push(`${maiuscula(motivo)}.`);

  if (f.diligencias.length) {
    partes.push(`O Município buscou regularizar a situação: ${f.diligencias.map((d) => `em ${dataBr(d.data)}, ${frase(d.descricao)}`).join("; ")}.`);
  }

  if (f.parecer) {
    const num = f.parecer.numero ? ` nº ${f.parecer.numero}` : "";
    const quando = f.parecer.data ? `, de ${dataBr(f.parecer.data)}` : "";
    const oque = f.conclusaoParecer === "impedimento_tecnico" ? "reconheceu o impedimento de ordem técnica insuperável" : f.conclusaoParecer === "desistencia" ? "opinou pelo reconhecimento da desistência da entidade" : "manifestou-se sobre o caso";
    partes.push(`A Procuradoria-Geral do Município, no Parecer Jurídico${num}${quando}, ${oque}.`);
  }
  return partes.join(" ");
}
