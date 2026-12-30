import { baseDeExecucao, estadoFinanceiro, estaNaBase } from "@/lib/emendas/estado-financeiro";
import { consolidarFases, indiceDaProxima, NOME_MACRO, type ChaveMacro } from "@/lib/emendas/fases-resumo";
import { combinaSituacaoFinanceira, quitadaDentroDaVigencia, ultimoPagamento } from "@/lib/emendas/regras";
import type { ResumoLinha } from "@/lib/emendas/resumo";
import type { EmendaResumo } from "@/types/emendas";

/**
 * Cálculos do Painel de abertura do módulo Emendas (tudo puro, sobre o que a RLS já liberou para a pessoa): totais do exercício
 * partidos em pago / empenhado a pagar / sem empenhar, situação das emendas, cartões por tipo, ritmo dos pagamentos, funil por
 * macro-etapa, vereadores, Saúde, secretarias, atividade recente e prazos. A página só carrega os dados e o componente só desenha.
 */

export type EntradaPainel = {
  ano: number;
  /** Data de hoje, AAAA-MM-DD, no fuso da Prefeitura. */
  hoje: string;
  emendas: EmendaResumo[];
  resumos: Record<string, ResumoLinha>;
  movimentos: { emenda_id: string; tipo: string; data: string | null; valor: number | string | null }[];
  vereadores: { id: string; numero: number; nome: string }[];
  cotaPorVereador: number;
  saudeMinimoPct: number;
  /** Teto de restos a pagar do exercício (R$); null = não informado. */
  tetoRestos?: number | null;
  /** De onde veio o teto ("0,5% da RCL"…), para a tela. */
  tetoRestosDescricao?: string | null;
  /** Teto legal das emendas (R$) e de onde vem ("2% da RCL"); nulo = RCL não informada. */
  tetoValor?: number | null;
  tetoDescricao?: string | null;
  /** Valor efetivamente aprovado pela Câmara (pode passar do teto legal). Vazio = soma das emendas. */
  aprovadoInformado?: number | null;
  /** Visão parcial (ex.: só execução direta). Quando preenchida, os limites legais não se aplicam a ela. */
  escopo?: string | null;
  /** Falso para quem só vê algumas secretarias: não há "Todas" onde a conta do município apareça. */
  municipioEmTodas?: boolean;
  prazoExequibilidade: string | null;
  /** Prazos do exercício ainda não cumpridos (Preparação), já com o nome da área responsável. */
  prazosDoAno?: { titulo: string; area: string; fim: string }[];
  /** Último dia para empenhar (AAAA-MM-DD); vazio = 31/12. */
  limiteEmpenho?: string;
  /** Primeiro dia em que as emendas podem ser empenhadas, quando ainda não chegou; nulo = a execução já começou. */
  inicioExecucao?: string | null;
  execucoes: { emenda_id: string; vigencia_fim: string | null }[];
  contagens: {
    /** Emendas com pendência em aberto; só vem preenchido para quem acompanha algumas secretarias (é o dia a dia delas). */
    pendencias?: number;
    propostasPendentes: number;
    /** Documentos enviados esperando análise (tarja e publicação). */
    documentosAguardando?: number;
    /** Pontos que uma lei ou parecer ainda pode definir, e os que a lei cadastrada já diz diferente (só gestor). */
    aDefinir?: number;
    leisDiferentes?: number;
    /** Emendas já empenhadas ou pagas com algum item do art. 7º ainda sem divulgação. */
    executadasIncompletas: number;
    relatoriosGestao: number;
    /** Emendas sem situação de encerramento definida (Panorama). */
    semSituacao: number;
    /** Emendas sem mudança há muito tempo (alerta "paradas"). */
    paradas: number;
  };
  /** `null` = não mostrar (quem não publica o portal). */
  portalPublicado: boolean | null;
  gestor: boolean;
};

export type Gravidade = "alta" | "media" | "info";
export type ItemAtencao = { chave: string; titulo: string; detalhe: string; quantidade: number; gravidade: Gravidade; href: string; rotuloQuantidade?: string };
export type SituacaoFinanceira = { chave: "paga" | "paga_parcial" | "empenhada_sem_pagamento" | "sem_empenho"; nome: string; quantidade: number; valor: number; pago: number; aPagar: number; faltaEmpenhar: number; /** Quantas do grupo ainda precisam de empenho: as mesmas que a faixa do prazo conta. */ aEmpenhar: number };
/** `valor` = a executar (indicado − impedidas); empenhado e pago são os dessa base. */
export type CartaoTipo = { tipo: "direta" | "osc" | "ente"; quantidade: number; valor: number; indicado: number; impedido: number; empenhado: number; pago: number; comPendencia: number; altas: number };
export type PontoCurva = { mes: number; fracao: number };
export type LinhaVereadorPainel = { id: string; numero: number; nome: string; /** Indicado. */ cota: number; /** Indicado − impedidas: a barra inteira. */ aExecutar: number; pago: number; empenhadoAPagar: number; semEmpenhar: number; saudeOk: boolean };
/** `total` = a executar. */
export type LinhaSecretariaPainel = { nome: string; total: number; indicado: number; pago: number };
export type ItemAtividade = { tipo: "pagamento" | "empenho" | "anulacao" | "outro"; texto: string; numeroEmenda: number; secretaria: string; data: string; quando: string };
export type ItemPrazo = { dias: number; titulo: string; detalhe: string };

/**
 * Meta do exercício: o VALOR A EXECUTAR (aprovado − impedidas; decisão do dono de 22/12/2026) tem de estar PAGO ou, no mínimo, EMPENHADO até 31/12 (o empenhado e não pago vira restos a
 * pagar, Lei 4.320, art. 36, e continua dentro da lei). O que não foi empenhado volta ao caixa e é o que ainda põe a meta em risco.
 */
export type MetaExercicio = {
  aprovado: number;
  /** Valor a executar: referência de todos os números abaixo. */
  base: number;
  /** Pago nas emendas da base. */
  pago: number;
  /** Empenhado e ainda não pago: se não for pago até o fim do ano, fica em restos a pagar. */
  restosAPagar: number;
  /** Ainda sem empenho: é o que falta para estar dentro da lei. */
  semEmpenho: number;
  /** Saldo que não será empenhado porque já foi registrado como economia ou a emenda foi encerrada. */
  economia: number;
  /** Quanto precisa estar PAGO até 31/12 para o resto caber no limite de restos (a executar − limite); nulo sem o limite. */
  metaDePagamento: number | null;
  /** Quanto falta PAGAR do valor a executar (restos + sem empenho). */
  faltaPagar: number;
  /** Pago + restos (o que já está dentro da lei). */
  dentroDaLei: number;
  fracaoPago: number;
  fracaoDentroDaLei: number;
  atingida: boolean;
  /** Teto de restos a pagar informado no exercício (null = não informado). */
  tetoRestos: number | null;
  tetoRestosDescricao: string | null;
  /** Teto legal das emendas (R$), a descrição e o quanto o aprovado passa dele (a Câmara pode aprovar acima). */
  tetoValor: number | null;
  tetoDescricao: string | null;
  aprovadoAcimaDoTeto: number | null;
  /** Aprovado − obrigação legal: positivo = aprovou acima, negativo = aprovou abaixo, nulo = obrigação não calculada. */
  diferencaParaObrigacao: number | null;
  /** Último dia para empenhar, AAAA-MM-DD. */
  limiteEmpenho: string;
  /** Preenchido só enquanto a execução não pode começar (exercício em preparação). */
  inicioExecucao: string | null;
  /** Parte do valor aprovado que ainda não tem emenda cadastrada (aprovado informado − soma das emendas). */
  semEmendaCadastrada: number;
  aprovadoOrigem: "informado" | "emendas";
  /** Mínimo que ainda falta PAGAR para que o que sobrar em restos a pagar caiba no teto (null = teto não informado). */
  minimoAPagar: number | null;
  /** Nome da visão parcial (ex.: "Execução direta"); nulo = exercício inteiro. */
  escopo: string | null;
  municipioEmTodas: boolean;
  /** Vereadores que ainda têm valor sem empenho. */
  pendentes: { id: string; numero: number; nome: string; semEmpenho: number }[];
  vereadoresOk: number;
  vereadoresTotal: number;
};

export type GrupoImpedido = { quantidade: number; valor: number; numeros: number[] };

export type Painel = {
  meta: MetaExercicio;
  quantidade: number;
  total: number;
  empenhado: number;
  pago: number;
  aPagar: number;
  semEmpenhar: number;
  situacoes: SituacaoFinanceira[];
  comPendencia: number;
  impedidas: number;
  /** Emendas impedidas: com o processo cumprido até a ciência do vereador × ainda em andamento. */
  impedimentos: { concluidos: GrupoImpedido; emAndamento: GrupoImpedido };
  /** Aprovado menos TODAS as impedidas (concluídas e em andamento): a obrigação e a base de todos os percentuais, inclusive da meta. */
  aExecutar: { valor: number; quantidade: number; impedido: number; pct: number | null };
  remanejadas: number;
  tipos: CartaoTipo[];
  atencao: ItemAtencao[];
  curva: { pontos: PontoCurva[]; hojeMes: number; fracaoHoje: number; semanasRestantes: number; mediaSemanal: number; necessarioSemanal: number | null; projecaoFim: number | null; /** Até onde o pagamento precisa chegar: a meta legal (a executar − limite de restos) ou, sem o limite, o valor a executar. */ alvo: { valor: number; fracao: number; legal: boolean }; /** Pagamentos lançados sem data (o IPM não informa): entram no total pago, mas não na média semanal. */ semData: { valor: number; quantidade: number } };
  funil: { chave: ChaveMacro; nome: string; quantidade: number }[];
  gargalo: { nome: string; quantidade: number } | null;
  vereadores: LinhaVereadorPainel[];
  /** O mínimo é regra da INDICAÇÃO (parte da cota): `fracao` é sobre o indicado; `fracaoAExecutar` é a parte na Saúde do valor a executar. */
  saude: { valor: number; fracao: number; minimoPct: number; ok: boolean; aExecutar: number; fracaoAExecutar: number };
  secretarias: LinhaSecretariaPainel[];
  atividade: ItemAtividade[];
  prazos: ItemPrazo[];
};

const ORDEM_MACROS: ChaveMacro[] = ["planejamento", "formalizacao", "empenho", "pagamento", "prestacao", "encerramento"];
const DIA = 86400000;

function utc(iso: string): number {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(a, m - 1, d);
}
/** Dias de `de` até `ate` (negativo se já passou). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((utc(ate) - utc(de)) / DIA);
}

/** "hoje", "ontem" ou "há N dias" a partir de duas datas ISO. */
export function quandoFoi(hoje: string, data: string): string {
  const d = diasEntre(data, hoje);
  if (d <= 0) return "hoje";
  if (d === 1) return "ontem";
  if (d < 31) return `há ${d} dias`;
  const m = Math.floor(d / 30);
  return m === 1 ? "há 1 mês" : `há ${m} meses`;
}

const num = (v: number | string | null | undefined) => Number(v ?? 0) || 0;

export function montarPainel(e: EntradaPainel): Painel {
  const ativas = e.emendas.filter((r) => r.situacao !== "cancelada");
  const porId = new Map(ativas.map((r) => [r.id, r]));

  // ---- dinheiro
  const b = baseDeExecucao(ativas);
  let total = 0, empenhado = 0, pago = 0;
  for (const r of ativas) {
    total += r.valor;
    empenhado += r.empenhado;
    pago += r.pago;
  }
  const aPagar = b.aPagar;
  const semEmpenhar = b.faltaEmpenhar;

  // ---- situação financeira (as mesmas classes do filtro "Situação financeira" da lista)
  const classes: Pick<SituacaoFinanceira, "chave" | "nome">[] = [
    { chave: "paga", nome: "Pagas" },
    { chave: "paga_parcial", nome: "Pagas em parte" },
    { chave: "empenhada_sem_pagamento", nome: "Empenhadas, sem pagamento" },
    { chave: "sem_empenho", nome: "Sem empenho" },
  ];
  const situacoes = classes.map((c) => {
    const doGrupo = ativas.filter((r) => combinaSituacaoFinanceira(c.chave, r));
    const f = doGrupo.map((r) => estadoFinanceiro(r));
    return {
      ...c,
      quantidade: doGrupo.length,
      aEmpenhar: doGrupo.filter((r) => estadoFinanceiro(r).faltaEmpenhar > 0.005).length,
      valor: doGrupo.reduce((s, r) => s + r.valor, 0),
      // dinheiro real de cada grupo: o que foi pago, o que falta pagar e o que falta empenhar (uma emenda só entra num grupo)
      pago: f.reduce((s, x) => s + x.pago, 0),
      aPagar: f.reduce((s, x) => s + x.aPagar, 0),
      faltaEmpenhar: f.reduce((s, x) => s + x.faltaEmpenhar, 0),
    };
  });

  const comPendencia = ativas.filter((r) => (e.resumos[r.id]?.abertas ?? 0) > 0).length;
  const listaImpedidas = ativas.filter((r) => r.situacao === "impedida");
  const impedidas = listaImpedidas.length;
  const grupoImpedido = (concluido: boolean): GrupoImpedido => {
    const g = listaImpedidas.filter((r) => !!e.resumos[r.id]?.impedimentoConcluido === concluido);
    return { quantidade: g.length, valor: g.reduce((s, r) => s + r.valor, 0), numeros: g.map((r) => r.numero) };
  };
  const impedimentos = { concluidos: grupoImpedido(true), emAndamento: grupoImpedido(false) };
  const remanejadas = ativas.filter((r) => r.remanejada).length;

  // ---- tipos
  const tipoDe = (r: EmendaResumo): CartaoTipo["tipo"] => {
    const t = (r as { tipo_execucao?: string | null }).tipo_execucao;
    if (t === "direta" || t === "osc" || t === "ente") return t;
    return r.modalidade === "direta" ? "direta" : "osc";
  };
  const tipos = (["direta", "osc", "ente"] as const).map((tipo) => {
    const doTipo = ativas.filter((r) => tipoDe(r) === tipo);
    const bt = baseDeExecucao(doTipo);
    return {
      tipo,
      quantidade: doTipo.length,
      valor: bt.valor,
      indicado: bt.indicado,
      impedido: bt.impedido,
      empenhado: bt.empenhado,
      pago: bt.pago,
      comPendencia: doTipo.filter((r) => (e.resumos[r.id]?.abertas ?? 0) > 0).length,
      altas: doTipo.filter((r) => e.resumos[r.id]?.gravidade === "alta").length,
    };
  });

  // ---- atenção (só o que tem quantidade; mais grave primeiro)
  const altas = ativas.filter((r) => e.resumos[r.id]?.gravidade === "alta").length;
  const anoQ = `ano=${e.ano}`;
  const atencao: ItemAtencao[] = [];
  const add = (i: ItemAtencao) => i.quantidade > 0 && atencao.push(i);
  add({ chave: "altas", titulo: "Pendências de gravidade alta", detalhe: "emendas que pedem providência já", quantidade: altas, gravidade: "alta", href: `/emendas/pendencias?g=alta&${anoQ}` });
  add({ chave: "pendencias", titulo: "Emendas com pendência para resolver", detalhe: "das secretarias que você acompanha", quantidade: Math.max(0, (e.contagens.pendencias ?? 0) - altas), gravidade: "media", href: `/emendas/pendencias?${anoQ}` });
  add({ chave: "publicidade", titulo: "Executadas sem a divulgação completa", detalhe: "art. 7º da IN TCE-MG 05/2025", quantidade: e.contagens.executadasIncompletas, gravidade: "alta", href: `/emendas/conformidade?x=1&${anoQ}` });
  add({ chave: "propostas", titulo: e.gestor ? "Propostas aguardando a sua aprovação" : "Suas propostas aguardam aprovação", detalhe: "alterações em dado já preenchido", quantidade: e.contagens.propostasPendentes, gravidade: "media", href: `/emendas/aprovacoes` });
  add({ chave: "documentos", titulo: e.gestor ? "Documentos aguardando a sua análise" : "Documentos enviados aguardando análise", detalhe: "tarja e publicação no portal", quantidade: e.contagens.documentosAguardando ?? 0, gravidade: "media", href: `/emendas/aprovacoes` });
  add({ chave: "paradas", titulo: "Emendas paradas há muito tempo", detalhe: "sem andamento nem lançamento", quantidade: e.contagens.paradas, gravidade: "media", href: `/emendas/lista?ordem=parada&${anoQ}` });
  add({ chave: "situacao", titulo: "Empenhos sem situação de encerramento", detalhe: "restos a pagar a decidir até 31/12", quantidade: e.contagens.semSituacao, gravidade: "media", href: `/emendas/panorama?c=sem_situacao&${anoQ}` });
  add({ chave: "lei_diferente", titulo: "Lei diz diferente da regra em uso", detalhe: "escolha o valor que vale", quantidade: e.contagens.leisDiferentes ?? 0, gravidade: "media", href: `/emendas/preparacao?${anoQ}` });
  add({ chave: "a_definir", titulo: "Pontos que uma lei ou parecer pode definir", detalhe: "enquanto isso, vale o valor atual", quantidade: e.contagens.aDefinir ?? 0, gravidade: "info", href: `/emendas/preparacao?${anoQ}` });
  add({ chave: "relatorios", titulo: "Relatórios de gestão a vencer ou vencidos", detalhe: "prazo próprio, depois do pagamento", quantidade: e.contagens.relatoriosGestao, gravidade: "info", href: `/emendas/pendencias?a=relatorio_gestao&${anoQ}` });
  if (e.portalPublicado === false) {
    atencao.push({ chave: "portal", titulo: "Portal da transparência", detalhe: "ainda em preparação: o público não vê os dados", quantidade: 1, gravidade: "info", href: `/emendas/portal`, rotuloQuantidade: "Publicar" });
  }

  // ---- bases do dinheiro: aprovado e a executar (aprovado menos TODAS as impedidas)
  const aprovadoBase = e.aprovadoInformado != null && e.aprovadoInformado > 0 ? e.aprovadoInformado : total;
  const impedido = impedimentos.concluidos.valor + impedimentos.emAndamento.valor;
  const valorAExecutar = Math.max(0, aprovadoBase - impedido);
  const parteDaBase = (v: number) => (valorAExecutar > 0 ? Math.min(1, v / valorAExecutar) : 0);
  const naBase = (id: string) => { const r = porId.get(id); return !!r && estaNaBase(r); };

  // ---- curva do ano
  const hojeAno = Number(e.hoje.slice(0, 4));
  const hojeMes = hojeAno === e.ano ? Number(e.hoje.slice(5, 7)) : hojeAno > e.ano ? 12 : 0;
  const pagamentos = e.movimentos.filter((m) => m.tipo === "pagamento" && m.data && naBase(m.emenda_id));
  const pagosSemData = e.movimentos.filter((m) => m.tipo === "pagamento" && !m.data && naBase(m.emenda_id));
  const semData = { valor: pagosSemData.reduce((s, m) => s + num(m.valor), 0), quantidade: pagosSemData.length };
  const porMes = new Array(12).fill(0) as number[];
  for (const m of pagamentos) {
    const [a, mes] = (m.data as string).split("-").map(Number);
    if (a === e.ano && mes >= 1 && mes <= 12) porMes[mes - 1] += num(m.valor);
  }
  let ac = 0;
  const pontos: PontoCurva[] = porMes.slice(0, Math.max(hojeMes, 0)).map((v, i) => {
    ac += v;
    // O que foi pago sem data entra no ponto de hoje: assim a curva termina no mesmo percentual que a tela anuncia.
    const soma = i + 1 === hojeMes ? ac + semData.valor : ac;
    return { mes: i + 1, fracao: parteDaBase(soma) };
  });
  const fim = `${e.ano}-12-31`;
  const semanasRestantes = Math.max(0, diasEntre(e.hoje, fim)) / 7;
  const desde = new Date(utc(e.hoje) - 56 * DIA).toISOString().slice(0, 10);
  const ultimas8 = pagamentos.filter((m) => (m.data as string) > desde && (m.data as string) <= e.hoje).reduce((s, m) => s + num(m.valor), 0);
  const mediaSemanal = ultimas8 / 8;
  // A meta do ritmo é a da lei (o resto pode ficar em restos a pagar); sem o limite informado, é o valor a executar (sem as impedidas).
  const alvoLegal = e.tetoRestos != null;
  const alvoValor = alvoLegal ? Math.max(0, valorAExecutar - (e.tetoRestos ?? 0)) : valorAExecutar;
  const falta = Math.max(0, alvoValor - b.pago);
  const emCurso = hojeAno === e.ano && semanasRestantes > 0;
  const curva = {
    pontos,
    hojeMes,
    fracaoHoje: parteDaBase(b.pago),
    semanasRestantes,
    mediaSemanal,
    necessarioSemanal: emCurso ? falta / Math.max(1, semanasRestantes) : null,
    projecaoFim: emCurso && valorAExecutar > 0 ? parteDaBase(b.pago + mediaSemanal * semanasRestantes) : null,
    alvo: { valor: alvoValor, fracao: parteDaBase(alvoValor), legal: alvoLegal },
    semData,
  };

  // ---- funil por macro-etapa (onde cada emenda está: a primeira macro ainda não concluída)
  const contagem = new Map<ChaveMacro, number>();
  for (const r of ativas) {
    const fases = e.resumos[r.id]?.fases;
    if (!fases || fases.length === 0) continue;
    const macros = consolidarFases(fases);
    const i = indiceDaProxima(macros);
    const chave = i < 0 ? "encerramento" : macros[i].chave;
    contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
  }
  const funil = ORDEM_MACROS.map((chave) => ({ chave, nome: NOME_MACRO[chave], quantidade: contagem.get(chave) ?? 0 }));
  // O gargalo ignora o Encerramento (é onde terminam) e o Planejamento sozinho não é problema se for o maior no começo do ano.
  const candidatos = funil.filter((f) => f.chave !== "encerramento");
  const maior = candidatos.reduce((a, b) => (b.quantidade > a.quantidade ? b : a), candidatos[0]);
  const gargalo = maior && maior.quantidade > 0 ? { nome: maior.nome, quantidade: maior.quantidade } : null;

  // ---- vereadores (cota = base da barra; a barra mostra o que falta)
  const vereadores = e.vereadores
    .map((v) => {
      const dele = ativas.filter((r) => r.vereador_id === v.id);
      if (dele.length === 0) return null;
      const bv = baseDeExecucao(dele);
      const saude = dele.filter((r) => r.saude).reduce((s, r) => s + r.valor, 0);
      return {
        id: v.id,
        numero: v.numero,
        nome: v.nome,
        cota: bv.indicado,
        aExecutar: bv.valor,
        pago: bv.pago,
        empenhadoAPagar: bv.aPagar,
        // O que falta empenhar de verdade (economia registrada e emendas encerradas não contam).
        semEmpenhar: Math.min(Math.max(0, bv.valor - bv.pago - bv.aPagar), bv.faltaEmpenhar),
        saudeOk: saude + 0.005 >= e.cotaPorVereador * (e.saudeMinimoPct / 100),
      };
    })
    .filter((v): v is LinhaVereadorPainel => v !== null);

  // ---- Saúde
  const valorSaude = ativas.filter((r) => r.saude).reduce((s, r) => s + r.valor, 0);
  const fracaoSaude = total > 0 ? valorSaude / total : 0;
  const saudeAExecutar = baseDeExecucao(ativas.filter((r) => r.saude)).valor;
  const saude = { aExecutar: saudeAExecutar, fracaoAExecutar: b.valor > 0 ? saudeAExecutar / b.valor : 0, valor: valorSaude, fracao: fracaoSaude, minimoPct: e.saudeMinimoPct, ok: fracaoSaude * 100 + 0.0001 >= e.saudeMinimoPct };

  // ---- secretarias
  const mapa = new Map<string, LinhaSecretariaPainel>();
  for (const r of ativas) {
    const l = mapa.get(r.secretaria_nome) ?? { nome: r.secretaria_nome, total: 0, indicado: 0, pago: 0 };
    l.indicado += r.valor;
    if (estaNaBase(r)) {
      l.total += r.valor;
      l.pago += r.pago;
    }
    mapa.set(r.secretaria_nome, l);
  }
  const secretarias = Array.from(mapa.values()).sort((a, b) => b.total - a.total);

  // ---- atividade recente (lançamentos mais novos)
  const rotulo = { pagamento: "Pagamento", empenho: "Empenho", anulacao: "Anulação de empenho" } as const;
  const atividade: ItemAtividade[] = e.movimentos
    .filter((m): m is typeof m & { data: string } => !!m.data && m.data <= e.hoje && (m.tipo === "pagamento" || m.tipo === "empenho" || m.tipo === "anulacao"))
    .filter((m) => porId.has(m.emenda_id))
    .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0))
    .slice(0, 6)
    .map((m) => {
      const r = porId.get(m.emenda_id)!;
      const tipo = m.tipo as "pagamento" | "empenho" | "anulacao";
      return { tipo, texto: `${rotulo[tipo]} de ${num(m.valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`, numeroEmenda: r.numero, secretaria: r.secretaria_nome, data: m.data, quando: quandoFoi(e.hoje, m.data) };
    });

  // ---- prazos (próximos 60 dias; o fim do exercício sempre entra)
  const prazos: ItemPrazo[] = [];
  const vigencias = new Map<string, number[]>();
  for (const x of e.execucoes) {
    if (!x.vigencia_fim || !porId.has(x.emenda_id)) continue;
    // Mesma regra da pendência de vigência: repasse todo pago dentro da vigência não é prazo a vigiar.
    const em = porId.get(x.emenda_id)!;
    if (quitadaDentroDaVigencia(x.vigencia_fim, e.hoje, { empenhado: em.empenhado, pago: em.pago, ultimoPagamento: ultimoPagamento(e.movimentos.filter((m) => m.emenda_id === x.emenda_id)) })) continue;
    const d = diasEntre(e.hoje, x.vigencia_fim);
    if (d < 0 || d > 60) continue;
    vigencias.set(x.vigencia_fim, [...(vigencias.get(x.vigencia_fim) ?? []), porId.get(x.emenda_id)!.numero]);
  }
  for (const [data, numeros] of vigencias) {
    const ns = numeros.sort((a, b) => a - b);
    prazos.push({ dias: diasEntre(e.hoje, data), titulo: ns.length === 1 ? "Vigência do termo termina" : `Vigência de ${ns.length} termos termina`, detalhe: `Emenda${ns.length > 1 ? "s" : ""} ${ns.slice(0, 4).join(", ")}${ns.length > 4 ? "…" : ""}` });
  }
  for (const p of e.prazosDoAno ?? []) {
    const d = diasEntre(e.hoje, p.fim);
    if (d >= 0 && d <= 60) prazos.push({ dias: d, titulo: p.titulo, detalhe: p.area });
  }
  if (e.prazoExequibilidade && !e.prazosDoAno?.length) {
    const d = diasEntre(e.hoje, e.prazoExequibilidade);
    if (d >= 0 && d <= 60) prazos.push({ dias: d, titulo: "Prazo de exequibilidade", detalhe: "pareceres das secretarias sobre as emendas" });
  }
  const diasFim = diasEntre(e.hoje, fim);
  if (diasFim >= 0) prazos.push({ dias: diasFim, titulo: `Fim do exercício de ${e.ano}`, detalhe: "o que não for pago vira restos a pagar" });
  prazos.sort((a, b) => a.dias - b.dias);

  const centavo = 0.005;
  // "Falta empenhar" é um número só na plataforma inteira (`estadoFinanceiro`), mais o valor aprovado que ainda não tem emenda.
  const semEmendaCadastrada = Math.max(0, aprovadoBase - total);
  const semEmp = semEmpenhar + semEmendaCadastrada;
  const meta: MetaExercicio = {
    limiteEmpenho: e.limiteEmpenho ?? fim,
    inicioExecucao: e.inicioExecucao ?? null,
    aprovado: aprovadoBase,
    base: valorAExecutar,
    pago: b.pago,
    restosAPagar: aPagar,
    semEmpenho: semEmp,
    economia: Math.max(0, valorAExecutar - b.empenhado - semEmp),
    metaDePagamento: e.tetoRestos == null ? null : Math.max(0, valorAExecutar - e.tetoRestos),
    faltaPagar: Math.max(0, valorAExecutar - b.pago),
    dentroDaLei: Math.min(valorAExecutar, b.pago + aPagar),
    fracaoPago: parteDaBase(b.pago),
    fracaoDentroDaLei: parteDaBase(b.pago + aPagar),
    atingida: valorAExecutar > 0 && semEmp < centavo,
    tetoRestos: e.tetoRestos ?? null,
    tetoRestosDescricao: e.tetoRestosDescricao ?? null,
    tetoValor: e.tetoValor ?? null,
    tetoDescricao: e.tetoDescricao ?? null,
    aprovadoAcimaDoTeto: e.tetoValor == null ? null : Math.max(0, aprovadoBase - e.tetoValor),
    diferencaParaObrigacao: e.tetoValor == null ? null : Math.round((aprovadoBase - e.tetoValor) * 100) / 100,
    semEmendaCadastrada,
    aprovadoOrigem: aprovadoBase === total && !(e.aprovadoInformado != null && e.aprovadoInformado > 0) ? "emendas" : "informado",
    escopo: e.escopo ?? null,
    municipioEmTodas: e.municipioEmTodas ?? true,
    minimoAPagar: e.tetoRestos == null ? null : Math.max(0, valorAExecutar - b.pago - e.tetoRestos),
    pendentes: vereadores.filter((v) => v.semEmpenhar >= centavo).map((v) => ({ id: v.id, numero: v.numero, nome: v.nome, semEmpenho: v.semEmpenhar })).sort((a, b) => b.semEmpenho - a.semEmpenho),
    vereadoresOk: vereadores.filter((v) => v.semEmpenhar < centavo).length,
    vereadoresTotal: vereadores.length,
  };

  const aExecutar = {
    valor: valorAExecutar,
    quantidade: ativas.length - impedidas,
    impedido,
    pct: valorAExecutar > 0 ? b.pago / valorAExecutar : null,
  };

  return {
    meta,
    quantidade: ativas.length,
    total,
    empenhado,
    pago,
    aPagar,
    semEmpenhar,
    situacoes,
    comPendencia,
    impedidas,
    impedimentos,
    aExecutar,
    remanejadas,
    tipos,
    atencao,
    curva,
    funil,
    gargalo,
    vereadores,
    saude,
    secretarias,
    atividade,
    prazos: prazos.slice(0, 5),
  };
}
