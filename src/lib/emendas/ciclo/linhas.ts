import type { Cruzamento, MudancaCruzada, ResultadoAvaliacao, SituacaoCruzada } from "@/lib/emendas/ciclo/cruzamento";
import { aplicarEntendimentos, type Entendimento, type NotaEntendimento } from "@/lib/emendas/ciclo/entendimentos";
import { piorGravidade, type AreaApontamento, type Apontamento, type PreAvaliacao } from "@/lib/emendas/ciclo/pre-avaliacao";
import type { Gravidade } from "@/lib/emendas/pendencias";
import type { TipoExecucao } from "@/types/emendas";

/** Linha da tela "Emendas da planilha": tudo o que a lista e o resumo mostram, em objetos simples (servidor → navegador). */
export type AvaliacaoVista = { area: AreaApontamento; resultado: ResultadoAvaliacao; texto: string | null; autor: string | null; em: string };
export type ApontamentoVisto = Apontamento & { bases: { referencia: string; norma: string; texto: string }[]; entendimentos: NotaEntendimento[] };
export type LinhaPreparacao = {
  numero: number;
  vereador: string;
  vereadorNumero: number;
  beneficiario: string;
  objeto: string;
  descricao: string;
  valor: number;
  saude: boolean;
  tipo: TipoExecucao;
  secretariaId: string;
  secretaria: string;
  natureza: string | null;
  ficha: string | null;
  apontamentos: ApontamentoVisto[];
  dispensados: { titulo: string; por: string }[];
  pior: Gravidade | null;
  avaliacoes: AvaliacaoVista[];
  /** Feitas sobre a planilha que a Câmara trocou: não valem, só orientam quem vai avaliar de novo. */
  anteriores: AvaliacaoVista[];
  situacao: SituacaoCruzada;
  mudancas: MudancaCruzada[];
  impedimento: string | null;
  alerta: string | null;
};

type AvaliacaoLida = { numero: number; area: AreaApontamento; resultado: ResultadoAvaliacao; texto: string | null; autor: string; avaliado_em: string };
export type BaseDaRegra = Map<string, { referencia: string; norma: string; texto: string }[]>;

export function montarLinhasPreparacao(e: {
  pre: PreAvaliacao;
  cruzamento: Cruzamento;
  avaliacoes: AvaliacaoLida[];
  anteriores?: AvaliacaoLida[];
  secretarias: { id: string; nome: string }[];
  entendimentos: Entendimento[];
  bases: BaseDaRegra;
  nomes: Record<string, string>;
}): LinhaPreparacao[] {
  const nomeSec = new Map(e.secretarias.map((s) => [s.id, s.nome]));
  const cruz = new Map(e.cruzamento.linhas.map((l) => [l.numero, l]));
  const vistas = (lista: AvaliacaoLida[], numero: number): AvaliacaoVista[] => lista.filter((v) => v.numero === numero).map((v) => ({ area: v.area, resultado: v.resultado, texto: v.texto, autor: e.nomes[v.autor] ?? null, em: v.avaliado_em }));
  return e.pre.linhas.map((a) => {
    const c = cruz.get(a.linha.numero);
    const { cobrancas, dispensadas } = aplicarEntendimentos(a.apontamentos, e.entendimentos, a.tipo);
    return {
      numero: a.linha.numero,
      vereador: a.linha.vereador_nome,
      vereadorNumero: a.linha.vereador_numero,
      beneficiario: a.linha.beneficiario,
      objeto: a.linha.objeto,
      descricao: a.linha.descricao,
      valor: a.linha.valor,
      saude: a.linha.saude,
      tipo: a.tipo,
      secretariaId: a.secretariaId ?? "sem",
      secretaria: a.secretariaId ? nomeSec.get(a.secretariaId) ?? a.linha.unidade_nome : a.linha.unidade_nome,
      natureza: a.linha.natureza,
      ficha: a.linha.ficha,
      apontamentos: cobrancas.map((x) => ({ ...x, bases: e.bases.get(x.regra) ?? [], entendimentos: x.entendimentos ?? [] })),
      dispensados: dispensadas.map((d) => ({ titulo: d.cobranca.titulo, por: d.por.titulo })),
      pior: piorGravidade(cobrancas),
      avaliacoes: vistas(e.avaliacoes, a.linha.numero),
      anteriores: vistas(e.anteriores ?? [], a.linha.numero),
      situacao: c?.situacao ?? "mantida",
      mudancas: c?.mudancas ?? [],
      impedimento: c?.impedimento ?? null,
      alerta: c?.alerta ?? null,
    };
  });
}

/** Regra → dispositivos das normas do exercício que a sustentam. */
export function basesPorRegra(normas: { titulo: string; numero: string | null; dispositivos: { referencia: string; texto: string; regras: string[] }[] }[]): BaseDaRegra {
  const m: BaseDaRegra = new Map();
  for (const n of normas) for (const d of n.dispositivos) for (const r of d.regras) m.set(r, [...(m.get(r) ?? []), { referencia: d.referencia, norma: n.numero ? `${n.titulo} (${n.numero})` : n.titulo, texto: d.texto }]);
  return m;
}

export type AndamentoArea = { area: AreaApontamento; feitas: number; total: number };

/** Quanto cada área já avaliou. A secretaria olha todas as emendas dela; as outras, só as que têm apontamento para elas. */
export function andamentoPorArea(linhas: LinhaPreparacao[]): { areas: AndamentoArea[]; porSecretaria: { id: string; nome: string; feitas: number; total: number }[] } {
  const avaliou = (l: LinhaPreparacao, a: AreaApontamento) => l.avaliacoes.some((v) => v.area === a);
  const areas: AndamentoArea[] = [{ area: "secretarias", feitas: linhas.filter((l) => avaliou(l, "secretarias")).length, total: linhas.length }];
  for (const area of ["procuradoria", "controle_interno", "contabilidade"] as const) {
    const minhas = linhas.filter((l) => l.apontamentos.some((x) => x.area === area) || avaliou(l, area));
    areas.push({ area, feitas: minhas.filter((l) => avaliou(l, area)).length, total: minhas.length });
  }
  const sec = new Map<string, { id: string; nome: string; feitas: number; total: number }>();
  for (const l of linhas) {
    const s = sec.get(l.secretariaId) ?? { id: l.secretariaId, nome: l.secretaria, feitas: 0, total: 0 };
    s.total++;
    if (avaliou(l, "secretarias")) s.feitas++;
    sec.set(l.secretariaId, s);
  }
  return { areas, porSecretaria: [...sec.values()].sort((a, b) => b.total - b.feitas - (a.total - a.feitas) || a.nome.localeCompare(b.nome, "pt-BR")) };
}
