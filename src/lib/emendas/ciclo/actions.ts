"use server";

import { z } from "zod";

import { tokenDeAcesso } from "@/lib/documentos/config";
import { pastaDestinoEmendas } from "@/lib/documentos/destino";
import { iniciarEnvio, lerArquivo, mensagemDoErro } from "@/lib/documentos/google";
import { limparNome } from "@/lib/documentos/nomes";
import type { Resultado } from "@/lib/emendas/actions";
import { impedimentoParaVigorar, ORIGENS } from "@/lib/emendas/ciclo/entendimentos";
import { normasDeReferencia, RASCUNHOS_DE_ENTENDIMENTO } from "@/lib/emendas/ciclo/normas-referencia";
import { AREAS, modeloDePrazos } from "@/lib/emendas/ciclo/prazos";
import { lerEConfirmar, remarcarPrazos } from "@/lib/emendas/ciclo/confirmar";
import { regrasDoExercicio, regrasParaGravar } from "@/lib/emendas/ciclo/regras-ano";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { exigirDecisor } from "@/lib/emendas/master";
import { ehGestor } from "@/lib/emendas/regras";
import { origemDaRequisicao } from "@/lib/origem";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

/**
 * Preparação do exercício: regras do ano, leis, entendimentos e prazos. Só gestor grava (a RLS também confere); regras do ano e
 * data da LOA seguem a mesma exigência de quem decide do exercício.
 */
const SEM_TABELA = "A preparação do exercício ainda não foi ativada no banco. Avise o administrador da plataforma.";

function traduzir(e: { code?: string; message?: string } | null): string {
  if (e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "PGRST204") return SEM_TABELA;
  if (e?.code === "42501" || /row-level security/i.test(e?.message ?? "")) return "Sem permissão para esta alteração.";
  if (e?.code === "23505") return "Já existe um cadastro igual neste exercício.";
  if (e?.code === "23514") return "Algum campo está fora do formato aceito.";
  if (e?.code === "23503") return "O exercício não foi encontrado.";
  return "Não foi possível salvar. Tente novamente.";
}

async function gestor() {
  const ctx = await obterContextoEmendas();
  return ctx.situacao === "ok" && ehGestor(ctx.perfil) ? ctx : null;
}
const NEGADO: Resultado = { sucesso: false, erro: "Só gestores alteram a preparação do exercício." };

function atualizar() {
  revalidatePath("/emendas", "layout");
}

const ano = z.number().int().min(2020).max(2100);
const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");
const dataOpc = dataIso.nullish().transform((v) => v ?? null);
const textoOpc = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .nullish()
    .transform((v) => (v ? v : null));

// --------------------------------------------------------------- regras do ano

const esquemaRegras = z.object({
  ano,
  loaPublicadaEm: dataOpc,
  regras: z.object({
    exige_parecer_secretaria: z.boolean(),
    exige_notas_atesto: z.boolean(),
    dias_analise: z.number().int().min(1, "Informe os dias de análise.").max(365),
    dias_remanejamento: z.number().int().min(1, "Informe os dias de remanejamento.").max(365),
    inicio_execucao: dataOpc,
    limite_empenho: dataOpc,
  }),
});

export async function salvarRegrasDoAno(dados: z.input<typeof esquemaRegras>): Promise<Resultado> {
  const a = esquemaRegras.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const d = await exigirDecisor("configuram exercícios");
  if (d.erro !== undefined) return { sucesso: false, erro: d.erro };
  const { regras } = a.data;
  if (regras.limite_empenho && !regras.limite_empenho.startsWith(String(a.data.ano))) return { sucesso: false, erro: `O limite de empenho precisa ser uma data de ${a.data.ano}.` };
  const db = await criarClienteEmendas();
  const { data: antes, error: e0 } = await db.from("exercicios").select("*").eq("ano", a.data.ano).maybeSingle();
  if (e0) return { sucesso: false, erro: traduzir(e0) };
  if (!antes) return { sucesso: false, erro: "O exercício não foi encontrado." };
  // Quem muda um prazo aqui já está dizendo que ele é o certo: deixa de aparecer entre os que a lei ainda pode definir.
  const eram = regrasDoExercicio(antes);
  const mudaram = (["dias_analise", "dias_remanejamento", "limite_empenho"] as const).filter((k) => eram[k] !== regras[k]);
  const novas = { ...regrasParaGravar(a.data.ano, regras), ...lerEConfirmar(antes.regras, mudaram) } as Record<string, unknown>;
  const { data, error } = await db.from("exercicios").update({ regras: novas, loa_publicada_em: a.data.loaPublicadaEm }).eq("ano", a.data.ano).select("*");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!data?.length) return { sucesso: false, erro: "O exercício não foi encontrado." };
  const remarcados = await remarcarPrazos(db, antes, data[0]);
  atualizar();
  return { sucesso: true, aviso: `Regras do exercício salvas.${remarcados ? ` ${remarcados} ${remarcados === 1 ? "prazo foi refeito" : "prazos foram refeitos"} com as novas datas.` : ""}` };
}

// --------------------------------------------------------------- prazos

/** Cria os prazos do modelo que ainda não existem. Os que já existem não mudam (a pessoa pode ter ajustado a data). */
export async function criarPrazosDoModelo(anoEx: number): Promise<Resultado> {
  if (!ano.safeParse(anoEx).success) return { sucesso: false, erro: "Exercício inválido." };
  if (!(await gestor())) return NEGADO;
  const db = await criarClienteEmendas();
  const [{ data: ex }, { data: atuais, error: e1 }] = await Promise.all([db.from("exercicios").select("*").eq("ano", anoEx).maybeSingle(), db.from("prazos").select("chave").eq("ano", anoEx)]);
  if (e1) return { sucesso: false, erro: traduzir(e1) };
  if (!ex) return { sucesso: false, erro: "O exercício não foi encontrado." };
  const tem = new Set((atuais ?? []).map((p) => p.chave));
  const novos = modeloDePrazos(ex).filter((p) => !tem.has(p.chave));
  if (!novos.length) return { sucesso: true, aviso: "Todos os prazos do modelo já existem." };
  const { error } = await db.from("prazos").insert(novos.map((p) => ({ ano: anoEx, ...p })));
  if (error) return { sucesso: false, erro: traduzir(error) };
  atualizar();
  return { sucesso: true, aviso: `${novos.length} ${novos.length === 1 ? "prazo criado" : "prazos criados"}.${ex.loa_publicada_em ? "" : " Os que contam da LOA usam uma data estimada e mudam sozinhos quando ela for informada."}` };
}

const esquemaPrazo = z
  .object({ id: z.uuid().nullish(), ano, area: z.enum(AREAS), titulo: z.string().trim().min(3, "Descreva o prazo.").max(200), baseLegal: textoOpc(300), inicio: dataOpc, fim: dataIso, observacao: textoOpc(1000) })
  .refine((p) => !p.inicio || p.inicio <= p.fim, "O início não pode ser depois do fim.");

export async function salvarPrazo(dados: z.input<typeof esquemaPrazo>): Promise<Resultado> {
  const a = esquemaPrazo.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await gestor())) return NEGADO;
  const db = await criarClienteEmendas();
  const campos = { area: a.data.area, titulo: a.data.titulo, base_legal: a.data.baseLegal, inicio: a.data.inicio, fim: a.data.fim, observacao: a.data.observacao };
  const { data, error } = a.data.id ? await db.from("prazos").update(campos).eq("id", a.data.id).select("id") : await db.from("prazos").insert({ ano: a.data.ano, ...campos }).select("id");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!data?.length) return { sucesso: false, erro: "O prazo não foi encontrado." };
  atualizar();
  return { sucesso: true };
}

export async function concluirPrazo(dados: { id: string; concluidoEm: string | null }): Promise<Resultado> {
  const a = z.object({ id: z.uuid(), concluidoEm: dataIso.nullable() }).safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Dados inválidos" };
  const ctx = await gestor();
  if (!ctx) return NEGADO;
  const db = await criarClienteEmendas();
  const { error } = await db.from("prazos").update({ concluido_em: a.data.concluidoEm, concluido_por: a.data.concluidoEm ? ctx.usuario.id : null }).eq("id", a.data.id);
  if (error) return { sucesso: false, erro: traduzir(error) };
  atualizar();
  return { sucesso: true };
}

export async function removerPrazo(id: string): Promise<Resultado> {
  if (!z.uuid().safeParse(id).success) return { sucesso: false, erro: "Dados inválidos" };
  if (!(await gestor())) return NEGADO;
  const db = await criarClienteEmendas();
  const { error } = await db.from("prazos").delete().eq("id", id);
  if (error) return { sucesso: false, erro: traduzir(error) };
  atualizar();
  return { sucesso: true };
}

// --------------------------------------------------------------- leis e normas

const TIPOS_NORMA = ["lom", "ppa", "ldo", "loa", "decreto", "tce", "mpc", "federal", "outra"] as const;
const chaveRegra = z.string().regex(/^[a-z0-9_]{3,60}$/);

const esquemaNorma = z.object({
  id: z.uuid().nullish(),
  ano,
  tipo: z.enum(TIPOS_NORMA),
  titulo: z.string().trim().min(3, "Informe o nome da norma.").max(200),
  numero: textoOpc(80),
  data: dataOpc,
  ementa: textoOpc(2000),
  link: textoOpc(500).refine((v) => !v || /^https?:\/\//i.test(v), "O endereço precisa começar com http:// ou https://."),
  conferida: z.boolean(),
  dispositivos: z.array(z.object({ referencia: z.string().trim().min(1, "Informe o artigo.").max(80), texto: z.string().trim().min(5, "Descreva o que o artigo diz.").max(4000), regras: z.array(chaveRegra).max(40) })).max(60),
});

export async function salvarNorma(dados: z.input<typeof esquemaNorma>): Promise<Resultado & { id?: string }> {
  const a = esquemaNorma.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const ctx = await gestor();
  if (!ctx) return NEGADO;
  const db = await criarClienteEmendas();
  const hoje = new Date().toISOString().slice(0, 10);
  const campos = { tipo: a.data.tipo, titulo: a.data.titulo, numero: a.data.numero, data: a.data.data, ementa: a.data.ementa, link: a.data.link, conferida_em: a.data.conferida ? hoje : null, conferida_por: a.data.conferida ? ctx.usuario.id : null };
  const { data, error } = a.data.id ? await db.from("normas").update(campos).eq("id", a.data.id).select("id") : await db.from("normas").insert({ ano: a.data.ano, ...campos }).select("id");
  if (error) return { sucesso: false, erro: traduzir(error) };
  const id = data?.[0]?.id;
  if (!id) return { sucesso: false, erro: "A norma não foi encontrada." };
  // Insere os novos antes de tirar os antigos: se a inserção falhar, a norma continua com os artigos que tinha.
  const { data: antigos } = await db.from("norma_dispositivos").select("id").eq("norma_id", id);
  if (a.data.dispositivos.length) {
    const { error: e2 } = await db.from("norma_dispositivos").insert(a.data.dispositivos.map((d, i) => ({ norma_id: id, ordem: i, ...d })));
    if (e2) return { sucesso: false, erro: traduzir(e2) };
  }
  if (antigos?.length) {
    const { error: e3 } = await db.from("norma_dispositivos").delete().in("id", antigos.map((x) => x.id));
    if (e3) return { sucesso: false, erro: traduzir(e3) };
  }
  atualizar();
  return { sucesso: true, id };
}

export async function removerNorma(id: string): Promise<Resultado> {
  if (!z.uuid().safeParse(id).success) return { sucesso: false, erro: "Dados inválidos" };
  if (!(await gestor())) return NEGADO;
  const db = await criarClienteEmendas();
  const { error } = await db.from("normas").delete().eq("id", id);
  if (error) return { sucesso: false, erro: traduzir(error) };
  atualizar();
  return { sucesso: true, aviso: "Norma retirada deste exercício. O arquivo continua no Drive." };
}

/** Normas de partida. Só entra o que o exercício ainda não tem (por tipo). Tudo fica marcado como "a conferir". */
export async function carregarNormasDeReferencia(anoEx: number): Promise<Resultado> {
  if (!ano.safeParse(anoEx).success) return { sucesso: false, erro: "Exercício inválido." };
  if (!(await gestor())) return NEGADO;
  const db = await criarClienteEmendas();
  const { data: atuais, error } = await db.from("normas").select("tipo").eq("ano", anoEx);
  if (error) return { sucesso: false, erro: traduzir(error) };
  const tem = new Set((atuais ?? []).map((n) => n.tipo));
  let criadas = 0;
  for (const { dispositivos, ...n } of normasDeReferencia(anoEx).filter((x) => !tem.has(x.tipo))) {
    const { data, error: e2 } = await db.from("normas").insert({ ano: anoEx, ...n }).select("id");
    if (e2 || !data?.[0]) return { sucesso: false, erro: traduzir(e2) };
    criadas++;
    if (dispositivos.length) {
      const { error: e3 } = await db.from("norma_dispositivos").insert(dispositivos.map((d, i) => ({ norma_id: data[0].id, ordem: i, ...d })));
      if (e3) return { sucesso: false, erro: traduzir(e3) };
    }
  }
  atualizar();
  return { sucesso: true, aviso: criadas ? `${criadas} ${criadas === 1 ? "norma incluída" : "normas incluídas"}, todas a conferir com o texto publicado.` : "Este exercício já tem todas as normas de referência." };
}

/** Traz leis e entendimentos do ano anterior como ponto de partida: nada entra valendo sem alguém conferir. */
export async function copiarDoAnoAnterior(anoEx: number): Promise<Resultado> {
  if (!ano.safeParse(anoEx).success) return { sucesso: false, erro: "Exercício inválido." };
  if (!(await gestor())) return NEGADO;
  const db = await criarClienteEmendas();
  const de = anoEx - 1;
  const [normas, tipos, ents, jaEnts] = await Promise.all([
    db.from("normas").select("*").eq("ano", de),
    db.from("normas").select("tipo").eq("ano", anoEx),
    db.from("entendimentos").select("*").eq("ano", de).neq("situacao", "revogado"),
    db.from("entendimentos").select("copiado_de").eq("ano", anoEx),
  ]);
  const erro = normas.error ?? tipos.error ?? ents.error ?? jaEnts.error;
  if (erro) return { sucesso: false, erro: traduzir(erro) };
  const tem = new Set((tipos.data ?? []).map((n) => n.tipo));
  let nNormas = 0;
  for (const n of (normas.data ?? []).filter((x) => !tem.has(x.tipo))) {
    // LDO e LOA são de um ano só: vêm sem número, data nem arquivo, só com a estrutura dos artigos para revisar.
    const doAno = n.tipo === "ldo" || n.tipo === "loa";
    const { data } = await db
      .from("normas")
      .insert({
        ano: anoEx,
        tipo: n.tipo,
        titulo: doAno ? n.titulo.replace(String(de), String(anoEx)) : n.titulo,
        ementa: n.ementa,
        ...(doAno ? {} : { numero: n.numero, data: n.data, link: n.link, drive_file_id: n.drive_file_id, arquivo_nome: n.arquivo_nome, conta_email: n.conta_email }),
      })
      .select("id");
    if (!data?.[0]) continue;
    nNormas++;
    const { data: disp } = await db.from("norma_dispositivos").select("referencia,texto,regras,ordem").eq("norma_id", n.id);
    if (disp?.length) await db.from("norma_dispositivos").insert(disp.map((d) => ({ norma_id: data[0].id, ...d })));
  }
  const copiados = new Set((jaEnts.data ?? []).map((e) => e.copiado_de));
  const novos = (ents.data ?? []).filter((e) => !copiados.has(e.id));
  if (novos.length) {
    const { error } = await db.from("entendimentos").insert(
      novos.map((e) => ({ ano: anoEx, origem: e.origem, titulo: e.titulo, texto: e.texto, efeito: e.efeito, regra: e.regra, escopo_tipo: e.escopo_tipo, gravidade: e.gravidade, documento_numero: e.documento_numero, documento_data: e.documento_data, drive_file_id: e.drive_file_id, arquivo_nome: e.arquivo_nome, conta_email: e.conta_email, situacao: "rascunho" as const, copiado_de: e.id }))
    );
    if (error) return { sucesso: false, erro: traduzir(error) };
  }
  atualizar();
  return { sucesso: true, aviso: nNormas || novos.length ? `De ${de}: ${nNormas} normas a conferir e ${novos.length} entendimentos em rascunho.` : `Nada novo em ${de} para trazer.` };
}

// --------------------------------------------------------------- entendimentos

const esquemaEntendimento = z.object({
  id: z.uuid().nullish(),
  ano,
  origem: z.enum(ORIGENS),
  titulo: z.string().trim().min(5, "Dê um título ao entendimento.").max(200),
  texto: z.string().trim().min(10, "Escreva o entendimento.").max(6000),
  efeito: z.enum(["informativo", "dispensa", "gravidade"]),
  regra: chaveRegra.nullish().transform((v) => v ?? null),
  escopoTipo: z.enum(["direta", "osc", "ente"]).nullish().transform((v) => v ?? null),
  gravidade: z.enum(["alta", "media", "baixa"]).nullish().transform((v) => v ?? null),
  documentoNumero: textoOpc(80),
  documentoData: dataOpc,
});

export async function salvarEntendimento(dados: z.input<typeof esquemaEntendimento>): Promise<Resultado & { id?: string }> {
  const a = esquemaEntendimento.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await gestor())) return NEGADO;
  const x = a.data;
  const campos = { origem: x.origem, titulo: x.titulo, texto: x.texto, efeito: x.efeito, regra: x.regra, escopo_tipo: x.escopoTipo, gravidade: x.efeito === "gravidade" ? x.gravidade : null, documento_numero: x.documentoNumero, documento_data: x.documentoData };
  if (x.efeito === "gravidade" && !x.gravidade) return { sucesso: false, erro: "Escolha a nova gravidade." };
  if (x.efeito !== "informativo" && !x.regra) return { sucesso: false, erro: "Escolha a cobrança em que este entendimento se aplica." };
  const db = await criarClienteEmendas();
  if (x.id) {
    // Quem já está valendo não muda de conteúdo calado: volta a rascunho e precisa entrar em vigor de novo.
    const { data, error } = await db.from("entendimentos").update({ ...campos, situacao: "rascunho" }).eq("id", x.id).select("id");
    if (error) return { sucesso: false, erro: traduzir(error) };
    if (!data?.length) return { sucesso: false, erro: "O entendimento não foi encontrado." };
    atualizar();
    return { sucesso: true, id: x.id, aviso: "Salvo como rascunho. Coloque em vigor quando estiver conferido." };
  }
  const { data, error } = await db.from("entendimentos").insert({ ano: x.ano, ...campos }).select("id");
  if (error) return { sucesso: false, erro: traduzir(error) };
  atualizar();
  return { sucesso: true, id: data?.[0]?.id, aviso: "Salvo como rascunho. Coloque em vigor quando estiver conferido." };
}

export async function mudarSituacaoEntendimento(dados: { id: string; situacao: "rascunho" | "vigente" | "revogado" }): Promise<Resultado> {
  const a = z.object({ id: z.uuid(), situacao: z.enum(["rascunho", "vigente", "revogado"]) }).safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Dados inválidos" };
  const d = await exigirDecisor("colocam entendimentos em vigor");
  if (d.erro !== undefined) return { sucesso: false, erro: d.erro };
  const db = await criarClienteEmendas();
  const { data: e, error: e1 } = await db.from("entendimentos").select("*").eq("id", a.data.id).maybeSingle();
  if (e1) return { sucesso: false, erro: traduzir(e1) };
  if (!e) return { sucesso: false, erro: "O entendimento não foi encontrado." };
  if (a.data.situacao === "vigente") {
    const motivo = impedimentoParaVigorar(e);
    if (motivo) return { sucesso: false, erro: motivo };
  }
  const { error } = await db.from("entendimentos").update({ situacao: a.data.situacao }).eq("id", a.data.id);
  if (error) return { sucesso: false, erro: traduzir(error) };
  atualizar();
  return { sucesso: true };
}

export async function removerEntendimento(id: string): Promise<Resultado> {
  if (!z.uuid().safeParse(id).success) return { sucesso: false, erro: "Dados inválidos" };
  if (!(await gestor())) return NEGADO;
  const db = await criarClienteEmendas();
  const { data, error } = await db.from("entendimentos").delete().eq("id", id).eq("situacao", "rascunho").select("id");
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!data?.length) return { sucesso: false, erro: "Só rascunho pode ser apagado. Se já valeu, use “Revogar”: o histórico fica." };
  atualizar();
  return { sucesso: true };
}

export async function sugerirEntendimentos(anoEx: number): Promise<Resultado> {
  if (!ano.safeParse(anoEx).success) return { sucesso: false, erro: "Exercício inválido." };
  if (!(await gestor())) return NEGADO;
  const db = await criarClienteEmendas();
  const { data, error } = await db.from("entendimentos").select("titulo").eq("ano", anoEx);
  if (error) return { sucesso: false, erro: traduzir(error) };
  const tem = new Set((data ?? []).map((e) => e.titulo));
  const novos = RASCUNHOS_DE_ENTENDIMENTO.filter((r) => !tem.has(r.titulo));
  if (!novos.length) return { sucesso: true, aviso: "Os rascunhos sugeridos já estão na lista." };
  const { error: e2 } = await db.from("entendimentos").insert(novos.map((r) => ({ ano: anoEx, ...r })));
  if (e2) return { sucesso: false, erro: traduzir(e2) };
  atualizar();
  return { sucesso: true, aviso: `${novos.length} rascunhos incluídos. Nenhum tem efeito até ser completado e entrar em vigor.` };
}

// --------------------------------------------------------------- anexo (lei ou parecer) no Drive

const MAX_BYTES = 25 * 1024 * 1024;
const PASTA = { norma: "Leis e normas", entendimento: "Entendimentos e pareceres" } as const;
const TABELA = { norma: "normas", entendimento: "entendimentos" } as const;
const alvoAnexo = z.enum(["norma", "entendimento"]);
const esquemaAnexo = z.object({
  alvo: alvoAnexo,
  id: z.uuid(),
  tamanho: z.number().int().positive().max(MAX_BYTES, "O arquivo passa de 25 MB. Comprima o PDF antes de enviar."),
  mime: z.literal("application/pdf", { error: "Envie o documento em PDF." }),
});

export async function iniciarAnexoDoCiclo(dados: z.input<typeof esquemaAnexo>): Promise<{ sucesso: true; urlEnvio: string; nome: string } | { sucesso: false; erro: string }> {
  const a = esquemaAnexo.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  if (!(await gestor())) return { sucesso: false, erro: "Só gestores anexam documentos à preparação." };
  const db = await criarClienteEmendas();
  const { data: reg, error } = await db.from(TABELA[a.data.alvo]).select("ano,titulo").eq("id", a.data.id).maybeSingle();
  if (error) return { sucesso: false, erro: traduzir(error) };
  if (!reg) return { sucesso: false, erro: "Salve o registro antes de anexar o documento." };
  try {
    const { token } = await tokenDeAcesso();
    const pasta = await pastaDestinoEmendas(token, { pasta: "internos", ano: reg.ano, secretaria: PASTA[a.data.alvo] });
    if (!pasta) return { sucesso: false, erro: "As pastas do Drive ainda não foram preparadas. Peça ao administrador." };
    const nome = `${limparNome(reg.titulo).slice(0, 120)} (${reg.ano}).pdf`;
    const urlEnvio = await iniciarEnvio(token, { nome, paiId: pasta, mime: a.data.mime, tamanho: a.data.tamanho, origem: await origemDaRequisicao() });
    return { sucesso: true, urlEnvio, nome };
  } catch (e) {
    console.error("[iniciarAnexoDoCiclo]", e);
    return { sucesso: false, erro: e instanceof Error && !("status" in e) ? e.message : mensagemDoErro(e) };
  }
}

export async function concluirAnexoDoCiclo(dados: { alvo: "norma" | "entendimento"; id: string; driveFileId: string; nome: string }): Promise<Resultado> {
  const a = z.object({ alvo: alvoAnexo, id: z.uuid(), driveFileId: z.string().regex(/^[A-Za-z0-9_-]{20,80}$/), nome: z.string().trim().min(3).max(200) }).safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Dados inválidos" };
  if (!(await gestor())) return NEGADO;
  let conta: string | null = null;
  try {
    const { token, cfg } = await tokenDeAcesso();
    conta = cfg.conta_email;
    const arq = await lerArquivo(token, a.data.driveFileId);
    if (arq.trashed || arq.mimeType !== "application/pdf") return { sucesso: false, erro: "O arquivo enviado não é um PDF válido." };
    if (arq.name !== a.data.nome) return { sucesso: false, erro: "O nome do arquivo no Drive não bate com o envio." };
  } catch (e) {
    console.error("[concluirAnexoDoCiclo]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
  const db = await criarClienteEmendas();
  const { data, error } = await db.from(TABELA[a.data.alvo]).update({ drive_file_id: a.data.driveFileId, arquivo_nome: a.data.nome, conta_email: conta }).eq("id", a.data.id).select("id");
  if (error || !data?.length) return { sucesso: false, erro: "O arquivo foi para o Drive, mas não foi possível registrar. Avise o administrador." };
  atualizar();
  return { sucesso: true, aviso: "Documento anexado." };
}
