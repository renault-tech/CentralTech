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
};

const NUMERO_DOC = /\b(of[ií]cio|memorando|comunica[çc][ãa]o interna|parecer|ci)\s*(?:de\s+)?(?:n[ºo°.]*|n[uú]mero)?\s*[.:]?\s*(\d{1,5})\s*[\/\-]\s*(20\d{2})/gi;

/** Procura "Ofício nº 136/2026", "Memorando 241/2026", "Parecer nº 12/2026" no texto. Devolve o primeiro do tipo pedido. */
export function numeroDeDocumento(texto: string, tipos: ("oficio" | "memorando" | "parecer")[]): { rotulo: string; numero: string } | null {
  for (const m of texto.matchAll(NUMERO_DOC)) {
    const t = m[1].toLowerCase();
    const chave = t.startsWith("of") ? "oficio" : t.startsWith("mem") ? "memorando" : t === "parecer" ? "parecer" : null;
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
  const partes: string[] = [];
  const sec = nomeDaSecretaria(f.secretaria);

  if (f.tipo === "recusa") {
    const resp = f.resposta === "desistencia" ? "manifestou a desistência" : "manifestou formalmente a recusa";
    partes.push(`Conforme ${doc}, a entidade ${entidade} ${resp} da emenda${sec ? `, no âmbito da ${sec}` : ""}.`);
  } else if (f.tipo === "legal") {
    partes.push(`Conforme ${doc}${sec ? `, da ${sec}` : ""}, ${motivoLegal(f, entidade)}.`);
  } else {
    const j = !GENERICAS.test(f.justificativa.trim()) ? frase(f.justificativa) : "";
    partes.push(j ? `Conforme ${doc}${sec ? `, da ${sec}` : ""}, foi constatado impedimento de ordem técnica: ${minuscula(j)}.` : `Conforme ${doc}${sec ? `, da ${sec}` : ""}, foi constatado impedimento de ordem técnica à execução da emenda.`);
  }

  // Detalhe registrado no cadastro que ainda não apareceu (ex.: tipo legal com resposta já dita acima não repete).
  const motivo = f.motivoNaoRegularizado && !MOTIVO_DO_SISTEMA.test(f.motivoNaoRegularizado.trim()) ? frase(f.motivoNaoRegularizado) : "";
  if (motivo && f.tipo === "tecnico") partes.push(`${maiuscula(motivo)}.`);

  if (f.diligencias.length) {
    partes.push(`O Município buscou regularizar a situação: ${f.diligencias.map((d) => `em ${dataBr(d.data)}, ${frase(d.descricao)}`).join("; ")}.`);
  }

  if (f.parecer) {
    const num = f.parecer.numero ? `, Parecer nº ${f.parecer.numero}` : "";
    partes.push(`A Procuradoria-Geral do Município manifestou-se${f.parecer.data ? ` em ${dataBr(f.parecer.data)}` : ""}${num}.`);
  }
  return partes.join(" ");
}
