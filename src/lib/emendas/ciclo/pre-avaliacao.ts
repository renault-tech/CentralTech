import { categoriaPorTipoENome, type CategoriaBeneficiario } from "@/lib/emendas/categorias";
import { cnpjValido } from "@/lib/emendas/portal-verificacao";
import { formatarCnpj } from "@/lib/emendas/documentos";
import type { Gravidade } from "@/lib/emendas/pendencias";
import type { TipoExecucao } from "@/types/emendas";

/**
 * Pré-avaliação da planilha das emendas aprovadas pela Câmara. Pura e testada. APONTA, não decide: quem declara impedimento é o
 * gestor da execução, com o parecer das áreas. Cada apontamento diz a área que resolve e a regra, que liga aos dispositivos das
 * leis e aos entendimentos cadastrados para o exercício.
 *
 * Gravidade: alta = impedimento provável · media = precisa de ajuste · baixa = conferir.
 */
export type LinhaRemessa = {
  numero: number;
  numero_vereador: number;
  vereador_numero: number;
  vereador_nome: string;
  objeto: string;
  descricao: string;
  valor: number;
  beneficiario: string;
  unidade_codigo: string;
  unidade_nome: string;
  saude: boolean;
  funcional: string | null;
  natureza: string | null;
  dotacao_texto: string | null;
  ficha: string | null;
};

export type AreaApontamento = "secretarias" | "procuradoria" | "controle_interno" | "contabilidade";

export type Apontamento = { regra: RegraPre; gravidade: Gravidade; titulo: string; detalhe: string; area: AreaApontamento };

/** Problema da entidade em exercício anterior, que pesa na decisão de repassar de novo. */
export type HistoricoEntidade = { ano: number; numero: number; tipo: "prestacao_rejeitada" | "prestacao_atrasada" | "impedimento" | "recusa" | "conta_irregular" | "glosa" };

export type ContextoPre = {
  ano: number;
  cotaPorVereador: number;
  /** A LOA do ano ou o gestor já confirmou a cota; sem isso ela é a do ano anterior e só serve de referência. */
  cotaConfirmada: boolean;
  saudeMinPct: number;
  /** Teto das emendas em R$ (% da RCL); nulo = RCL ainda não informada. */
  teto: number | null;
  vereadores: { numero: number; nome: string; ativo: boolean }[];
  unidades: { codigo: string; nome: string; secretaria_id: string; saude: boolean }[];
  beneficiarios: { nome: string; cnpj: string | null; categoria: CategoriaBeneficiario }[];
  /** Por nome normalizado do beneficiário. */
  historico: Map<string, HistoricoEntidade[]>;
};

export const REGRAS_PRE = {
  vereador_fora: "Vereador fora do cadastro ou afastado",
  unidade_desconhecida: "Unidade orçamentária não cadastrada",
  natureza_ausente: "Dotação sem natureza da despesa",
  objeto_sem_finalidade: "Objeto sem finalidade clara",
  pessoal_na_saude: "Saúde usada para pagar pessoal",
  ente_publico_como_osc: "Órgão ou ente público em dotação de repasse a entidade",
  entidade_em_aplicacao_direta: "Entidade em dotação de aplicação direta",
  cnpj: "CNPJ da entidade ausente, inválido ou de outra",
  saude_fora_do_fundo: "Emenda de saúde fora da Saúde",
  obra: "Obra ou reforma: valor e projeto",
  fracionamento: "Mesmo objeto dividido em várias emendas",
  historico_entidade: "Entidade com problema em ano anterior",
  concentracao: "Muitas emendas para a mesma entidade",
  numero_repetido: "Número de emenda repetido",
} as const;
export type RegraPre = keyof typeof REGRAS_PRE;

export const NOME_GRAVIDADE_PRE: Record<Gravidade, string> = { alta: "Impedimento provável", media: "Precisa de ajuste", baixa: "Conferir" };

export const normalizarNome = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");

/** 3º grupo da natureza: 50 = repasse a entidade; 90/91/93 = aplicação direta; 71/70 = consórcio. */
function grupoAplicacao(natureza: string | null): string | null {
  return /^\d\.\d\.(\d{2})\./.exec(natureza ?? "")?.[1] ?? null;
}

const ORGAO = /^(a |o )?(secretaria|fundo|departamento|prefeitura|gabinete|escola municipal|e\.?\s?m\.?\s|cemei|creche municipal|ubs|esf|caps|posto de sa[úu]de|unidade b[áa]sica|defesa civil|catrans)/i;

/** Nomes que são de ente público. Lista fechada: "União dos Amigos" é associação, não a União. */
const ENTE = /\b(ief|der|inss|ibama|sebrae)\b|instituto (estadual|federal)|governo d[eo]|estado de minas|pol[íi]cia (militar|civil|federal)|corpo de bombeiros|tiro de guerra|universidade (federal|estadual)|autarquia|minist[ée]rio p[úu]blico|c[âa]mara municipal/i;

/** Categoria do destino: cadastro primeiro; sem cadastro, só o que o nome deixa claro (na dúvida, null). */
export function categoriaDoDestino(nome: string, cadastro: ContextoPre["beneficiarios"]): CategoriaBeneficiario | null {
  const n = normalizarNome(nome);
  if (!n) return null;
  const c = cadastro.find((b) => normalizarNome(b.nome) === n);
  if (c) return c.categoria;
  if (ORGAO.test(nome.trim())) return "orgao_municipal";
  if (ENTE.test(nome)) return "ente_publico";
  const porTipo = categoriaPorTipoENome("entidade", nome);
  if (porTipo !== "osc") return porTipo;
  return /associa[çc]|conselho|clube|\bong\b|liga |caixa escolar|projeto|lar |abrigo|funda[çc][ãa]o|instituto|casa d|grupo|folia/i.test(nome) ? "osc" : null;
}

/** CNPJs do texto, mesmo digitados com barra ou ponto fora do lugar. Válido = passa nos dígitos verificadores. */
export function cnpjsDoTexto(texto: string): { valido: string | null; escrito: string | null } {
  const achados = texto.match(/\b\d{2}[.\s]?\d{3}[.\s]?\d{3}[/\\.\s-]?\d{4}[-.\s]?\d{2}\b/g) ?? [];
  const ok = achados.find((c) => cnpjValido(c));
  return { valido: ok ? formatarCnpj(ok.replace(/\D/g, "")) : null, escrito: ok ?? achados[0] ?? null };
}

export function tipoDaLinha(l: LinhaRemessa, cadastro: ContextoPre["beneficiarios"]): TipoExecucao {
  const g = grupoAplicacao(l.natureza);
  const cat = categoriaDoDestino(l.beneficiario, cadastro);
  if (cat === "consorcio" || cat === "ente_publico" || cat === "saude_sus") return "ente";
  if (g === "50") return "osc";
  if (g === "70" || g === "71" || g === "40") return "ente";
  return "direta";
}

/** O texto diz para que serve o dinheiro? "Reforço da dotação para a Secretaria X" sozinho não diz. */
export function temFinalidade(descricao: string, beneficiario = ""): boolean {
  let t = descricao.replace(/\s+/g, " ").trim();
  t = t.replace(/^refor[çc]o (?:da |de |na )?dota[çc][ãa]o(?: or[çc]ament[áa]ria)?/i, "").replace(/CNPJ[^,;.]*[\d./-]+/gi, "");
  if (/(aquisi[çc]|compra|contrata[çc]|constru|reforma|manuten[çc]|pavimenta|reparo|custeio|realiza[çc]|execu[çc][ãa]o de|presta[çc]|instala[çc]|amplia[çc]|adequa[çc]|implanta[çc]|cirurgi|exame|consulta|medicament|equipamento|materia(l|is)|uniforme|evento|festival|oficina|projeto|atendimento|pagamento de|premia[çc]|transporte|alimenta|curso|loca[çc][ãa]o|ve[íi]culo|ilumina[çc]|sinaliza[çc]|limpeza|capina|poda|castra[çc]|vacina|recape|asfalt|cal[çc]amento|drenagem|muro|telhado|pintura|conserto)/i.test(t)) return true;
  const m = /cuj[oa] (?:intuito|objetivo|finalidade)[^a-zà-ú]*(.*)$/i.exec(t);
  if (m && m[1].length > 25) return true;
  // Sem verbo de finalidade: só conta se sobrar texto além do nome do destino.
  const resto = normalizarNome(t).split(" ").filter((p) => p.length > 3 && !normalizarNome(beneficiario).includes(p));
  return resto.length >= 9;
}

const HIST: Record<HistoricoEntidade["tipo"], { texto: string; gravidade: Gravidade }> = {
  prestacao_rejeitada: { texto: "prestação de contas rejeitada", gravidade: "alta" },
  prestacao_atrasada: { texto: "prestação de contas em atraso", gravidade: "alta" },
  glosa: { texto: "valor glosado a devolver", gravidade: "alta" },
  recusa: { texto: "entidade recusou a emenda", gravidade: "media" },
  impedimento: { texto: "emenda com impedimento", gravidade: "baixa" },
  conta_irregular: { texto: "conta fora de banco oficial", gravidade: "baixa" },
};

export function avaliarLinha(l: LinhaRemessa, ctx: ContextoPre): Apontamento[] {
  const out: Apontamento[] = [];
  const add = (regra: RegraPre, gravidade: Gravidade, area: AreaApontamento, detalhe: string, titulo: string = REGRAS_PRE[regra]) => out.push({ regra, gravidade, titulo, detalhe, area });

  const ver = ctx.vereadores.find((v) => v.numero === l.vereador_numero);
  if (!ver) add("vereador_fora", "media", "controle_interno", `O vereador nº ${l.vereador_numero} (${l.vereador_nome}) não está cadastrado.`);
  else if (!ver.ativo) add("vereador_fora", "media", "controle_interno", `${ver.nome} está fora do exercício do mandato. Confirme com a Câmara quem é o autor.`);

  const un = ctx.unidades.find((u) => u.codigo === l.unidade_codigo);
  if (!un) add("unidade_desconhecida", "media", "contabilidade", `A unidade ${l.unidade_codigo} (${l.unidade_nome}) não está no cadastro de unidades.`);

  const grupo = grupoAplicacao(l.natureza);
  if (!l.natureza) add("natureza_ausente", "media", "contabilidade", "A dotação não informa a natureza da despesa; sem ela não dá para saber se é repasse ou execução direta.");
  else if (l.saude && /^3\.1\./.test(l.natureza)) add("pessoal_na_saude", "alta", "procuradoria", `A dotação ${l.natureza} é de pessoal e encargos, vedada para a parte de saúde das emendas.`);

  const categoria = categoriaDoDestino(l.beneficiario, ctx.beneficiarios);
  if (grupo === "50" && (categoria === "ente_publico" || categoria === "orgao_municipal"))
    add("ente_publico_como_osc", "alta", "procuradoria", `${l.beneficiario} é órgão ou ente público, mas a dotação ${l.natureza} é de repasse a entidade privada sem fins lucrativos. O termo de fomento não se aplica.`);
  if (grupo === "50" && categoria === "consorcio")
    add("ente_publico_como_osc", "media", "procuradoria", `${l.beneficiario} é consórcio público: o instrumento é contrato de rateio ou de programa, e a dotação ${l.natureza} é de repasse a entidade privada.`);
  if ((grupo === "90" || grupo === "91") && (categoria === "osc" || categoria === "saude_sus"))
    add("entidade_em_aplicacao_direta", "media", "contabilidade", `${l.beneficiario} é uma entidade, mas a dotação ${l.natureza} é de aplicação direta. Confirme se é compra da Prefeitura ou repasse.`);

  if (grupo === "50" || categoria === "osc" || categoria === "saude_sus") {
    const { valido, escrito } = cnpjsDoTexto(l.descricao);
    const noCadastro = ctx.beneficiarios.find((b) => normalizarNome(b.nome) === normalizarNome(l.beneficiario))?.cnpj;
    const dono = valido && !noCadastro ? ctx.beneficiarios.find((b) => b.cnpj === valido)?.nome : undefined;
    if (escrito && !valido) add("cnpj", "media", "secretarias", `O CNPJ ${escrito} não passa na conferência dos dígitos.${noCadastro ? ` No cadastro está ${noCadastro}.` : ""}`);
    else if (!valido && !noCadastro && categoria !== "orgao_municipal")
      add("cnpj", "media", "secretarias", `A emenda não traz o CNPJ de ${l.beneficiario || "quem vai receber"}, e a entidade não está no cadastro.`);
    else if (dono) add("cnpj", "media", "secretarias", `O CNPJ ${valido} é de ${dono} no cadastro. Confira se é a mesma entidade.`);
    else if (valido && noCadastro && valido !== noCadastro) add("cnpj", "media", "secretarias", `O CNPJ da emenda (${valido}) é diferente do cadastro (${noCadastro}).`);
  }

  if (!temFinalidade(l.descricao, l.beneficiario))
    add("objeto_sem_finalidade", "media", "secretarias", "O texto não diz o que será comprado, feito ou custeado. Sem isso não há como avaliar o valor nem cumprir o objeto.");

  if (l.saude && un && !un.saude)
    add("saude_fora_do_fundo", "media", "controle_interno", `Marcada como saúde, mas a dotação é de ${un.nome}. Só conta para o mínimo da saúde o que é ação e serviço público de saúde.`);

  if (/^4\.4\.90\.51/.test(l.natureza ?? "") || /\b(constru[çc][ãa]o|reforma|pavimenta[çc][ãa]o|recapeamento|cal[çc]amento|cobertura d[aeo]|amplia[çc][ãa]o d[aeo])\b/i.test(l.descricao))
    add("obra", "baixa", "secretarias", `Confirme se ${brl(l.valor)} cobrem o objeto inteiro, se há projeto e se o imóvel é público. Objeto que não se divide e valor insuficiente é impedimento técnico.`);

  const hist = ctx.historico.get(normalizarNome(l.beneficiario)) ?? [];
  if (hist.length) {
    // Um impedimento isolado é informação; vários da mesma entidade são um padrão.
    const repetidos = hist.filter((h) => h.tipo === "impedimento").length >= 3;
    const pior = hist.reduce((a, b) => (ordem(HIST[b.tipo].gravidade) < ordem(HIST[a.tipo].gravidade) ? b : a));
    add("historico_entidade", repetidos && HIST[pior.tipo].gravidade === "baixa" ? "media" : HIST[pior.tipo].gravidade, "controle_interno", hist.map((h) => `${h.ano}, emenda ${h.numero}: ${HIST[h.tipo].texto}`).slice(0, 4).join("; ") + (hist.length > 4 ? ` e mais ${hist.length - 4}` : "") + ".");
  }
  return out;
}

const ordem = (g: Gravidade) => (g === "alta" ? 0 : g === "media" ? 1 : 2);
export const piorGravidade = (a: { gravidade: Gravidade }[]): Gravidade | null => (a.length ? a.reduce((p, x) => (ordem(x.gravidade) < ordem(p) ? x.gravidade : p), "baixa" as Gravidade) : null);

export type AvaliacaoLinha = { linha: LinhaRemessa; tipo: TipoExecucao; secretariaId: string | null; apontamentos: Apontamento[]; pior: Gravidade | null };

export type VerificacaoGeral = { chave: "teto" | "saude" | "cota" | "vereadores_sem_emenda"; ok: boolean | null; titulo: string; detalhe: string };

export type PreAvaliacao = {
  linhas: AvaliacaoLinha[];
  gerais: VerificacaoGeral[];
  total: number;
  saude: number;
  porVereador: { numero: number; nome: string; total: number; saldo: number; quantidade: number; saudePct: number }[];
  contagem: { alta: number; media: number; baixa: number; limpas: number };
};

/** Palavras da finalidade (sem nome, CNPJ e endereço), para comparar o objeto de duas emendas. */
function palavrasDaFinalidade(descricao: string): Set<string> {
  const t = /cuj[oa] (?:intuito|objetivo|finalidade)(.*)$/i.exec(descricao.replace(/\s+/g, " "))?.[1] ?? descricao;
  return new Set(normalizarNome(t).split(" ").filter((p) => p.length > 3));
}
function semelhanca(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let comuns = 0;
  for (const p of a) if (b.has(p)) comuns++;
  return comuns / (a.size + b.size - comuns);
}
/** A partir de quantas emendas para a mesma entidade vale perguntar se ela dá conta. */
const MUITAS_EMENDAS = 5;

/** Olha a planilha como um todo: número repetido, mesmo objeto dividido e entidade com emendas demais. */
function marcarRepetidas(linhas: AvaliacaoLinha[]) {
  const agrupar = <K,>(chave: (a: AvaliacaoLinha) => K) => {
    const m = new Map<K, AvaliacaoLinha[]>();
    for (const a of linhas) m.set(chave(a), [...(m.get(chave(a)) ?? []), a]);
    return [...m.values()].filter((g) => g.length > 1);
  };
  const soma = (g: AvaliacaoLinha[]) => brl(g.reduce((t, x) => t + x.linha.valor, 0));

  for (const g of agrupar((a) => a.linha.numero))
    for (const a of g) a.apontamentos.push({ regra: "numero_repetido", gravidade: "media", titulo: REGRAS_PRE.numero_repetido, detalhe: `O número ${a.linha.numero} aparece ${g.length} vezes na planilha.`, area: "controle_interno" });

  for (const g of agrupar((a) => normalizarNome(a.linha.beneficiario))) {
    if (!normalizarNome(g[0].linha.beneficiario)) continue;
    const fins = g.map((a) => palavrasDaFinalidade(a.linha.descricao));
    g.forEach((a, i) => {
      const iguais = g.filter((x, j) => j !== i && x.tipo === a.tipo && semelhanca(fins[i], fins[j]) >= 0.8);
      if (iguais.length) a.apontamentos.push({ regra: "fracionamento", gravidade: "baixa", titulo: REGRAS_PRE.fracionamento, detalhe: `Mesmo destino e mesma finalidade da emenda ${iguais.map((x) => x.linha.numero).slice(0, 6).join(", ")}. Juntas somam ${soma([a, ...iguais])}: ${a.tipo === "direta" ? "some antes de escolher a forma de contratar" : "avalie um só plano de trabalho"}.`, area: a.tipo === "direta" ? "contabilidade" : "controle_interno" });
    });
    const cat = g[0].tipo;
    if (cat === "osc" && g.length >= MUITAS_EMENDAS)
      for (const a of g) a.apontamentos.push({ regra: "concentracao", gravidade: "baixa", titulo: REGRAS_PRE.concentracao, detalhe: `${a.linha.beneficiario} recebe ${g.length} emendas, ${soma(g)} no total. Confira se a entidade tem documentação e capacidade para executar tudo.`, area: "controle_interno" });
  }
}

export function preAvaliar(linhas: LinhaRemessa[], ctx: ContextoPre): PreAvaliacao {
  const avaliadas: AvaliacaoLinha[] = linhas.map((linha) => ({
    linha,
    tipo: tipoDaLinha(linha, ctx.beneficiarios),
    secretariaId: ctx.unidades.find((u) => u.codigo === linha.unidade_codigo)?.secretaria_id ?? null,
    apontamentos: avaliarLinha(linha, ctx),
    pior: null,
  }));
  marcarRepetidas(avaliadas);
  for (const a of avaliadas) {
    a.apontamentos.sort((x, y) => ordem(x.gravidade) - ordem(y.gravidade));
    a.pior = piorGravidade(a.apontamentos);
  }

  const total = linhas.reduce((t, l) => t + l.valor, 0);
  const saude = linhas.filter((l) => l.saude).reduce((t, l) => t + l.valor, 0);
  const nums = [...new Set(linhas.map((l) => l.vereador_numero))].sort((a, b) => a - b);
  const porVereador = nums.map((numero) => {
    const dele = linhas.filter((l) => l.vereador_numero === numero);
    const soma = dele.reduce((t, l) => t + l.valor, 0);
    const s = dele.filter((l) => l.saude).reduce((t, l) => t + l.valor, 0);
    return { numero, nome: ctx.vereadores.find((v) => v.numero === numero)?.nome ?? dele[0].vereador_nome, total: soma, saldo: ctx.cotaPorVereador - soma, quantidade: dele.length, saudePct: soma > 0 ? (s / soma) * 100 : 0 };
  });

  const gerais: VerificacaoGeral[] = [];
  gerais.push(
    ctx.teto === null
      ? { chave: "teto", ok: null, titulo: "Limite de todas as emendas", detalhe: "Informe a RCL do exercício para comparar." }
      : { chave: "teto", ok: total <= ctx.teto + 0.005, titulo: "Limite de todas as emendas", detalhe: total <= ctx.teto + 0.005 ? `${brl(total)} de ${brl(ctx.teto)}.` : `${brl(total)} passa ${brl(total - ctx.teto)} do limite de ${brl(ctx.teto)}. A execução obrigatória vai até o limite.` }
  );
  const pct = total > 0 ? (saude / total) * 100 : 0;
  gerais.push({ chave: "saude", ok: total > 0 ? pct + 0.005 >= ctx.saudeMinPct : null, titulo: "Mínimo da saúde", detalhe: `${pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% em saúde; o mínimo é ${ctx.saudeMinPct}%.` });
  const acima = porVereador.filter((v) => v.saldo < -0.005);
  gerais.push(
    ctx.cotaPorVereador > 0
      ? !ctx.cotaConfirmada && acima.length
        ? { chave: "cota", ok: null, titulo: "Cota por vereador", detalhe: `${acima.length === 1 ? `${acima[0].nome} passa` : `${acima.length} vereadores passam`} de ${brl(ctx.cotaPorVereador)}, a cota do ano anterior. A de ${ctx.ano} ainda não foi confirmada.` }
        : { chave: "cota", ok: acima.length === 0, titulo: "Cota por vereador", detalhe: acima.length ? acima.map((v) => `${v.nome} passa ${brl(-v.saldo)}`).join("; ") + "." : `Ninguém passa de ${brl(ctx.cotaPorVereador)}.` }
      : { chave: "cota", ok: null, titulo: "Cota por vereador", detalhe: "Informe a cota do exercício para comparar." }
  );
  const sem = ctx.vereadores.filter((v) => v.ativo && !nums.includes(v.numero));
  gerais.push({ chave: "vereadores_sem_emenda", ok: linhas.length ? sem.length === 0 : null, titulo: "Vereadores sem emenda", detalhe: sem.length ? `${sem.map((v) => v.nome).join(", ")}. Confirme com a Câmara se a planilha está completa.` : "Todos os vereadores ativos têm emenda." });

  return {
    linhas: avaliadas,
    gerais,
    total,
    saude,
    porVereador,
    contagem: {
      alta: avaliadas.filter((a) => a.pior === "alta").length,
      media: avaliadas.filter((a) => a.pior === "media").length,
      baixa: avaliadas.filter((a) => a.pior === "baixa").length,
      limpas: avaliadas.filter((a) => !a.pior).length,
    },
  };
}
