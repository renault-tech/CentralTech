import type { Area } from "@/lib/emendas/ciclo/prazos";
import { normalizarNome, type LinhaRemessa } from "@/lib/emendas/ciclo/pre-avaliacao";

/**
 * Cruza a planilha da Câmara com a devolutiva da Prefeitura (a mesma planilha, com os apontamentos) e com as avaliações feitas na
 * plataforma. Puro e testado: diz o que ficou igual, o que foi remanejado, ajustado, impedido, incluído ou retirado, com o antes e
 * o depois de cada campo. Célula vazia na devolutiva nunca apaga o que a Câmara mandou.
 */
export type ResultadoAvaliacao = "exequivel" | "ajuste" | "impedimento";
export const NOME_RESULTADO: Record<ResultadoAvaliacao, string> = { exequivel: "Pode ser executada", ajuste: "Precisa de ajuste", impedimento: "Impedimento" };

export type LinhaDevolutiva = LinhaRemessa & { impedimento?: boolean | null; justificativa?: string | null };
export type AvaliacaoArea = { numero: number; area: Exclude<Area, "camara" | "convenios" | "gabinete">; resultado: ResultadoAvaliacao; texto: string | null };

export type SituacaoCruzada = "mantida" | "ajustada" | "remanejada" | "impedida" | "incluida" | "retirada";
export const NOME_CRUZADA: Record<SituacaoCruzada, string> = {
  mantida: "Sem mudança",
  ajustada: "Texto ajustado",
  remanejada: "Remanejada",
  impedida: "Impedida",
  incluida: "Incluída",
  retirada: "Retirada",
};

export type CampoCruzado = "valor" | "beneficiario" | "unidade" | "natureza" | "ficha" | "dotacao_texto" | "saude" | "vereador" | "descricao";
export const ROTULO_CRUZADO: Record<CampoCruzado, string> = {
  valor: "Valor",
  beneficiario: "Destinação",
  unidade: "Secretaria",
  natureza: "Natureza da despesa",
  ficha: "Ficha",
  dotacao_texto: "Dotação",
  saude: "Saúde",
  vereador: "Autor",
  descricao: "Descrição",
};
/** Mudou um destes: é remanejamento (vai para o histórico da emenda). Mudou só o texto: é ajuste. */
const REMANEJA: CampoCruzado[] = ["valor", "beneficiario", "unidade", "natureza", "ficha", "dotacao_texto", "saude"];

export type MudancaCruzada = { campo: CampoCruzado; antes: string; depois: string };
export type LinhaCruzada = {
  numero: number;
  situacao: SituacaoCruzada;
  mudancas: MudancaCruzada[];
  /** Como a emenda fica: a devolutiva por cima do que a Câmara mandou. */
  final: LinhaRemessa;
  camara: LinhaRemessa | null;
  impedimento: string | null;
  /** Divergência entre a planilha devolvida e o que as áreas registraram na plataforma. */
  alerta: string | null;
};

export type Cruzamento = {
  linhas: LinhaCruzada[];
  contagem: Record<SituacaoCruzada, number>;
  totalCamara: number;
  totalFinal: number;
  /** Valor das impedidas (dentro do total final): é o que ainda depende da Câmara. */
  totalImpedido: number;
  saudeCamara: number;
  saudeFinal: number;
  porVereador: { numero: number; nome: string; camara: number; final: number; impedido: number }[];
};

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
const texto = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

function mudancasEntre(a: LinhaRemessa, d: LinhaRemessa): MudancaCruzada[] {
  const out: MudancaCruzada[] = [];
  const t = (campo: CampoCruzado, antes: string | null, depois: string | null) => {
    if (texto(depois) && normalizarNome(texto(antes)) !== normalizarNome(texto(depois))) out.push({ campo, antes: texto(antes) || "vazio", depois: texto(depois) });
  };
  if (Math.abs(a.valor - d.valor) > 0.005) out.push({ campo: "valor", antes: brl(a.valor), depois: brl(d.valor) });
  t("beneficiario", a.beneficiario, d.beneficiario);
  if (a.unidade_codigo !== d.unidade_codigo) out.push({ campo: "unidade", antes: `${a.unidade_codigo} - ${a.unidade_nome}`, depois: `${d.unidade_codigo} - ${d.unidade_nome}` });
  // A natureza vem de dentro da dotação: se ela já explica a mudança, não repetir as duas.
  if (d.natureza && a.natureza !== d.natureza) out.push({ campo: "natureza", antes: a.natureza ?? "vazio", depois: d.natureza });
  else t("dotacao_texto", a.dotacao_texto, d.dotacao_texto);
  t("ficha", a.ficha, d.ficha);
  if (a.saude !== d.saude) out.push({ campo: "saude", antes: a.saude ? "Sim" : "Não", depois: d.saude ? "Sim" : "Não" });
  if (a.vereador_numero !== d.vereador_numero) out.push({ campo: "vereador", antes: a.vereador_nome, depois: d.vereador_nome });
  t("descricao", a.descricao, d.descricao);
  return out;
}

export function cruzar(camara: LinhaRemessa[], devolutiva: LinhaDevolutiva[] | null, avaliacoes: AvaliacaoArea[] = []): Cruzamento {
  const porNumero = new Map((devolutiva ?? []).map((l) => [l.numero, l]));
  const daCamara = new Set(camara.map((l) => l.numero));
  const linhas: LinhaCruzada[] = [];

  const impedimentoDe = (numero: number, d: LinhaDevolutiva | undefined): { impedimento: string | null; alerta: string | null } => {
    const minhas = avaliacoes.filter((a) => a.numero === numero);
    const negativas = minhas.filter((a) => a.resultado === "impedimento");
    const daPlanilha = d?.impedimento === true;
    // A devolutiva é o documento final: quando ela diz sim ou não, vale. Sem resposta nela, valem as avaliações das áreas.
    if (daPlanilha) return { impedimento: texto(d?.justificativa) || negativas.map((n) => texto(n.texto)).filter(Boolean).join(" ") || "Impedimento marcado na planilha devolvida, sem justificativa.", alerta: minhas.length && !negativas.length ? "Impedida na planilha, mas nenhuma área registrou impedimento." : null };
    if (d && d.impedimento === false) return { impedimento: null, alerta: negativas.length ? "Uma área registrou impedimento, mas a planilha devolvida diz que não há." : null };
    return { impedimento: negativas.length ? negativas.map((n) => texto(n.texto)).filter(Boolean).join(" ") : null, alerta: null };
  };

  for (const c of camara) {
    const d = porNumero.get(c.numero);
    if (devolutiva && !d) {
      linhas.push({ numero: c.numero, situacao: "retirada", mudancas: [], final: c, camara: c, impedimento: null, alerta: null });
      continue;
    }
    const mudancas = d ? mudancasEntre(c, d) : [];
    const { impedimento, alerta } = impedimentoDe(c.numero, d);
    const final: LinhaRemessa = d ? { ...c, ...Object.fromEntries(Object.entries(d).filter(([k, v]) => k in c && v !== null && v !== "")) } as LinhaRemessa : c;
    const situacao: SituacaoCruzada = impedimento ? "impedida" : mudancas.some((m) => REMANEJA.includes(m.campo)) ? "remanejada" : mudancas.length ? "ajustada" : "mantida";
    linhas.push({ numero: c.numero, situacao, mudancas, final, camara: c, impedimento, alerta });
  }
  for (const d of devolutiva ?? []) {
    if (daCamara.has(d.numero)) continue;
    const { impedimento, alerta } = impedimentoDe(d.numero, d);
    linhas.push({ numero: d.numero, situacao: impedimento ? "impedida" : "incluida", mudancas: [], final: d, camara: null, impedimento, alerta });
  }
  linhas.sort((a, b) => a.numero - b.numero);

  const contagem = { mantida: 0, ajustada: 0, remanejada: 0, impedida: 0, incluida: 0, retirada: 0 } as Record<SituacaoCruzada, number>;
  for (const l of linhas) contagem[l.situacao]++;
  const ficam = linhas.filter((l) => l.situacao !== "retirada");
  const soma = (ls: LinhaRemessa[]) => ls.reduce((t, l) => t + l.valor, 0);
  const vereadores = new Map<number, string>();
  for (const l of linhas) vereadores.set(l.final.vereador_numero, l.final.vereador_nome);
  for (const c of camara) if (!vereadores.has(c.vereador_numero)) vereadores.set(c.vereador_numero, c.vereador_nome);
  return {
    linhas,
    contagem,
    totalCamara: soma(camara),
    totalFinal: soma(ficam.map((l) => l.final)),
    totalImpedido: soma(ficam.filter((l) => l.situacao === "impedida").map((l) => l.final)),
    saudeCamara: soma(camara.filter((l) => l.saude)),
    saudeFinal: soma(ficam.filter((l) => l.final.saude).map((l) => l.final)),
    porVereador: [...vereadores].sort((a, b) => a[0] - b[0]).map(([numero, nome]) => ({
      numero,
      nome,
      camara: soma(camara.filter((l) => l.vereador_numero === numero)),
      final: soma(ficam.filter((l) => l.final.vereador_numero === numero).map((l) => l.final)),
      impedido: soma(ficam.filter((l) => l.situacao === "impedida" && l.final.vereador_numero === numero).map((l) => l.final)),
    })),
  };
}

/** Antes/depois no formato que `emendas.importar` guarda no histórico de remanejamentos. */
export function remanejamentoDaLinha(l: LinhaCruzada): { antes: Record<string, string>; depois: Record<string, string> } | null {
  const ms = l.mudancas.filter((m) => REMANEJA.includes(m.campo));
  if (!ms.length) return null;
  return { antes: Object.fromEntries(ms.map((m) => [m.campo, m.antes])), depois: Object.fromEntries(ms.map((m) => [m.campo, m.depois])) };
}
