import { estimativaDaLoa, limiteDoEmpenho, regrasDoExercicio } from "@/lib/emendas/ciclo/regras-ano";
import { RASCUNHOS_DE_ENTENDIMENTO } from "@/lib/emendas/ciclo/normas-referencia";
import { lerDefinicoes, type ChaveLida } from "@/lib/emendas/ciclo/leitor-leis";
import { diasAte } from "@/lib/emendas/acompanhamento";
import { brl, dataBr } from "@/lib/emendas/regras";
import type { Exercicio, TipoNorma } from "@/types/emendas";

/**
 * O que uma lei ou um parecer ainda pode definir no exercício. Puro e testado.
 *
 * NADA AQUI TRAVA: enquanto o documento não chega, a plataforma segue com o valor em uso (padrão, ou o do ano anterior) e diz qual é.
 * O ponto sai da lista quando o valor é confirmado, quando a norma de onde ele vem é conferida, ou quando o artigo cadastrado diz o
 * mesmo. Quando o artigo diz OUTRO valor, o ponto fica em destaque com o trecho, para a pessoa escolher.
 */
export type ChaveDefinicao = ChaveLida | "rcl" | "rcl_restos" | "ppa" | "parecer";
export type Documento = "loa" | "ldo" | "lom" | "ppa" | "decreto" | "contabilidade" | "procuradoria" | "controle_interno";

export type Lido = { valor: number | string; texto: string; trecho: string; referencia: string; norma: string };
export type Definicao = {
  chave: string;
  titulo: string;
  /** Valor em uso; nulo quando ainda não há nenhum (aí vale o que `semValor` diz). */
  valendo: string | null;
  semValor: string;
  /** O que muda na plataforma quando for definido. */
  efeito: string;
  href: string;
  /** Pode ser dado como certo sem documento ("o valor em uso está certo"). */
  confirmavel: boolean;
  /** O que a lei cadastrada diz de diferente do que está em uso. */
  lidos: Lido[];
};
export type GrupoDefinicoes = { documento: Documento; nome: string; situacao: "falta" | "conferir" | "ok"; href: string; itens: Definicao[] };

type NormaLida = { tipo: TipoNorma; titulo: string; numero: string | null; conferida_em: string | null; dispositivos: { referencia: string; texto: string }[] };
type EntendimentoLido = { origem: string; titulo: string; situacao: string; regra: string | null; drive_file_id?: string | null };

export const CHAVES_APLICAVEIS = ["loa_publicacao", "loa_numero", "cota", "aprovado", "dias_analise", "dias_remanejamento", "percentual_rcl", "saude_min", "restos_pct", "limite_empenho"] as const satisfies readonly ChaveLida[];

const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`;
const dias = (v: number) => `${v} ${v === 1 ? "dia" : "dias"}`;

export function textoDoValor(chave: ChaveLida, v: number | string): string {
  if (chave === "loa_publicacao" || chave === "limite_empenho") return dataBr(String(v));
  if (chave === "loa_numero") return String(v);
  if (chave === "cota" || chave === "aprovado") return brl(Number(v));
  if (chave === "dias_analise" || chave === "dias_remanejamento") return dias(Number(v));
  return pct(Number(v));
}

/** O que a pessoa já deu como certo neste exercício (fica junto das regras do ano). */
export function confirmadas(ex: { regras?: Record<string, unknown> | null }): Set<string> {
  const c = ex.regras?.confirmado;
  return new Set(c && typeof c === "object" ? Object.keys(c) : []);
}

/** A cota só é limite de verdade depois de confirmada; antes disso é a do ano anterior, copiada na abertura. */
export function cotaConfirmada(ex: { regras?: Record<string, unknown> | null }, normas: Pick<NormaLida, "tipo" | "conferida_em">[]): boolean {
  return confirmadas(ex).has("cota") || normas.some((n) => n.tipo === "loa" && !!n.conferida_em);
}

export function definicoesDoExercicio(p: { ex: Exercicio; normas: NormaLida[]; entendimentos: EntendimentoLido[]; porRegra?: Record<string, number>; hoje: string }): GrupoDefinicoes[] {
  const { ex, normas, entendimentos, hoje } = p;
  const ano = ex.ano;
  const ok = confirmadas(ex);
  const regras = regrasDoExercicio(ex);
  const cfg = `/emendas/configuracoes/exercicio?ano=${ano}`;
  const leis = `/emendas/configuracoes/leis?ano=${ano}`;
  const pareceres = `/emendas/configuracoes/entendimentos?ano=${ano}`;
  const doTipo = (t: TipoNorma) => normas.filter((n) => n.tipo === t);
  const situacao = (t: TipoNorma): GrupoDefinicoes["situacao"] => (doTipo(t).length === 0 ? "falta" : doTipo(t).every((n) => n.conferida_em) ? "ok" : "conferir");

  const lidas = normas.flatMap((n) => n.dispositivos.flatMap((d) => lerDefinicoes(d.texto, n.tipo).map((a) => ({ ...a, referencia: d.referencia, norma: n.numero ? `${n.titulo} (${n.numero})` : n.titulo }))));
  const atual: Record<ChaveLida, number | string | null> = {
    loa_publicacao: ex.loa_publicada_em ?? ex.data_aprovacao_loa ?? null,
    loa_numero: ex.numero_lei_loa ?? null,
    cota: Number(ex.cota_por_vereador) || null,
    aprovado: ex.aprovado_loa_valor == null ? null : Number(ex.aprovado_loa_valor),
    dias_analise: regras.dias_analise,
    dias_remanejamento: regras.dias_remanejamento,
    percentual_rcl: ex.percentual_rcl == null ? null : Number(ex.percentual_rcl),
    saude_min: Number(ex.percentual_saude_min),
    restos_pct: ex.restos_teto_pct == null ? null : Number(ex.restos_teto_pct),
    limite_empenho: limiteDoEmpenho(ex),
  };
  const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");
  const igual = (chave: ChaveLida, v: number | string) => {
    const a = atual[chave];
    if (a == null) return false;
    if (chave === "loa_numero") return digitos(a) === digitos(v);
    return typeof v === "number" ? Math.abs(Number(a) - v) < 0.005 : a === v;
  };

  /** Resolvido = nada a mostrar. `definidoPorSi`: ter o valor já basta (data da LOA, número da lei, RCL). */
  const item = (chave: ChaveLida, fonte: TipoNorma, d: Omit<Definicao, "chave" | "lidos" | "confirmavel">, opcoes: { definidoPorSi?: boolean; confirmavel?: boolean } = {}): Definicao[] => {
    const achados = lidas.filter((l) => l.chave === chave);
    const concorda = achados.some((l) => igual(chave, l.valor));
    if (ok.has(chave) || concorda) return [];
    if (opcoes.definidoPorSi && atual[chave] != null) return [];
    if (!achados.length && situacao(fonte) === "ok" && atual[chave] != null) return [];
    const lidos = achados.map((l) => ({ valor: l.valor, texto: textoDoValor(chave, l.valor), trecho: l.trecho, referencia: l.referencia, norma: l.norma }));
    return [{ chave, ...d, confirmavel: opcoes.confirmavel ?? atual[chave] != null, lidos }];
  };

  const valor = (chave: ChaveLida) => (atual[chave] == null ? null : textoDoValor(chave, atual[chave]));
  const grupos: GrupoDefinicoes[] = [
    {
      documento: "loa",
      nome: `LOA de ${ano}`,
      situacao: situacao("loa"),
      href: leis,
      itens: [
        ...item("loa_publicacao", "loa", { titulo: "Data de publicação", valendo: `${dataBr(estimativaDaLoa(ex))} (estimada)`, semValor: "", efeito: "Começo da execução e prazos de todas as áreas.", href: `${cfg}&s=regras` }, { definidoPorSi: true, confirmavel: false }),
        ...item("loa_numero", "loa", { titulo: "Número da lei", valendo: null, semValor: "ainda não informado", efeito: "Identificação das emendas no portal e nos ofícios.", href: `${cfg}&s=regras` }, { definidoPorSi: true, confirmavel: false }),
        ...item("cota", "loa", { titulo: "Cota por vereador", valendo: valor("cota"), semValor: "sem cota", efeito: "Limite de cada vereador na planilha da Câmara.", href: `${cfg}&s=limites` }),
        ...item("aprovado", "loa", { titulo: "Valor aprovado para as emendas", valendo: "a soma das emendas cadastradas", semValor: "", efeito: "Base das metas do Painel.", href: `${cfg}&s=limites` }, { definidoPorSi: true, confirmavel: true }),
      ],
    },
    {
      documento: "ldo",
      nome: `LDO de ${ano}`,
      situacao: situacao("ldo"),
      href: leis,
      itens: [
        ...item("dias_analise", "ldo", { titulo: "Prazo para analisar e comunicar a Câmara", valendo: valor("dias_analise"), semValor: "não informado", efeito: "Prazos das secretarias, da Procuradoria e do Gabinete.", href: `${cfg}&s=regras` }),
        ...item("dias_remanejamento", "ldo", { titulo: "Prazo para a Câmara remanejar", valendo: valor("dias_remanejamento"), semValor: "não informado", efeito: "Prazo da Câmara e ajuste das dotações.", href: `${cfg}&s=regras` }),
      ],
    },
    {
      documento: "lom",
      nome: "Lei Orgânica",
      situacao: situacao("lom"),
      href: leis,
      itens: [
        ...item("percentual_rcl", "lom", { titulo: "Percentual das emendas sobre a receita", valendo: valor("percentual_rcl"), semValor: "não informado", efeito: "Limite de todas as emendas do ano.", href: `${cfg}&s=limites` }),
        ...item("saude_min", "lom", { titulo: "Parte mínima da saúde", valendo: valor("saude_min"), semValor: "não informada", efeito: "Conferência da planilha e de cada vereador.", href: `${cfg}&s=limites` }),
        ...item("restos_pct", "lom", { titulo: "Limite de restos a pagar", valendo: valor("restos_pct"), semValor: "não informado", efeito: "Quanto ainda precisa ser pago até 31/12.", href: `${cfg}&s=limites` }),
      ],
    },
    {
      documento: "ppa",
      nome: "PPA",
      situacao: situacao("ppa"),
      href: leis,
      itens: situacao("ppa") === "ok" || ok.has("ppa") ? [] : [{ chave: "ppa", titulo: "Programa e ação de cada emenda", valendo: null, semValor: "ainda não conferido com o PPA", efeito: "Emenda fora do PPA pode ser impedimento técnico.", href: leis, confirmavel: true, lidos: [] }],
    },
    {
      documento: "decreto",
      nome: `Decreto de encerramento de ${ano}`,
      situacao: situacao("decreto"),
      href: leis,
      // O decreto sai no fim do ano: antes de outubro, cobrar por ele é ruído.
      itens: lidas.some((l) => l.chave === "limite_empenho") || hoje >= `${ano}-10-01` ? item("limite_empenho", "decreto", { titulo: "Último dia para empenhar", valendo: valor("limite_empenho"), semValor: "não informado", efeito: "Aviso do prazo de empenho.", href: `${cfg}&s=regras` }) : [],
    },
    {
      documento: "contabilidade",
      nome: "Demonstrativo da receita (Contabilidade)",
      situacao: "falta",
      href: `${cfg}&s=limites`,
      itens: [
        ...(ex.rcl == null ? [{ chave: "rcl", titulo: `Receita corrente líquida de ${ano - 2}`, valendo: null, semValor: "ainda não informada", efeito: "Sem ela, o limite de todas as emendas não é conferido em reais.", href: `${cfg}&s=limites`, confirmavel: false, lidos: [] }] : []),
        ...(ex.rcl_restos == null ? [{ chave: "rcl_restos", titulo: `Receita corrente líquida de ${ano - 1}`, valendo: null, semValor: "ainda não informada", efeito: "Base do limite de restos a pagar.", href: `${cfg}&s=limites`, confirmavel: false, lidos: [] }] : []),
      ],
    },
  ];

  // Pareceres: rascunho não vale; ponto que costuma precisar de entendimento e não tem nenhum escrito também aparece.
  for (const [origem, nome] of [["procuradoria", "Procuradoria"], ["controle_interno", "Controle Interno"]] as const) {
    const quantas = (regra: string | null) => (regra ? (p.porRegra?.[regra] ?? 0) : 0);
    const rascunhos = entendimentos.filter((e) => e.origem === origem && e.situacao === "rascunho");
    const escritos = new Set(entendimentos.map((e) => e.titulo));
    const efeitoDe = (regra: string | null) => (quantas(regra) > 0 ? `${quantas(regra)} ${quantas(regra) === 1 ? "emenda da planilha depende" : "emendas da planilha dependem"} disso.` : "Orienta a avaliação das emendas.");
    const itens: Definicao[] = [
      ...rascunhos.map((e) => ({ chave: `entendimento:${e.titulo}`, titulo: e.titulo, valendo: null, semValor: e.drive_file_id ? "parecer anexado, ainda em rascunho" : "em rascunho, sem efeito", efeito: efeitoDe(e.regra), href: pareceres, confirmavel: false, lidos: [] })),
      ...RASCUNHOS_DE_ENTENDIMENTO.filter((r) => r.origem === origem && !escritos.has(r.titulo)).map((r) => ({ chave: `entendimento:${r.titulo}`, titulo: r.titulo, valendo: null, semValor: "sem entendimento escrito", efeito: efeitoDe(r.regra), href: pareceres, confirmavel: false, lidos: [] })),
    ];
    if (origem === "procuradoria" && !ex.parecer_juridico_data && hoje > (ex.prazo_exequibilidade ?? `${ano}-02-28`))
      itens.push({ chave: "parecer", titulo: "Parecer jurídico do exercício", valendo: null, semValor: "ainda não anexado", efeito: "Conclui a fase de pareceres de todos os repasses.", href: `/emendas/configuracoes/exequibilidade?ano=${ano}`, confirmavel: false, lidos: [] });
    grupos.push({ documento: origem, nome: `Parecer ou orientação: ${nome}`, situacao: rascunhos.length ? "conferir" : "falta", href: pareceres, itens });
  }
  return grupos.filter((g) => g.itens.length > 0);
}

export const contarDefinicoes = (grupos: GrupoDefinicoes[]) => {
  const itens = grupos.flatMap((g) => g.itens);
  return { total: itens.length, /** a norma cadastrada traz um valor que ainda não está em uso */ diferentes: itens.filter((i) => i.lidos.length > 0).length };
};

/** Faz sentido lembrar no Painel até faltarem 60 dias para o fim do empenho; depois o ano está decidido. */
export const vigiarDefinicoes = (ex: Exercicio, hoje: string) => ex.situacao === "aberto" && diasAte(limiteDoEmpenho(ex), hoje) > 60;
