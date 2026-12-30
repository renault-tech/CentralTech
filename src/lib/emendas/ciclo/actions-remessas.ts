"use server";

import { createHash } from "node:crypto";

import { z } from "zod";

import type { Resultado } from "@/lib/emendas/actions";
import { INFO_CATEGORIA, sugestaoDaCategoria, type CategoriaBeneficiario } from "@/lib/emendas/categorias";
import { garantirBeneficiarios } from "@/lib/emendas/ciclo/beneficiarios";
import { cruzar, remanejamentoDaLinha } from "@/lib/emendas/ciclo/cruzamento";
import { contextoDaPreAvaliacao, emExecucao, listarAvaliacoes, listarRemessas, remessaVigente } from "@/lib/emendas/ciclo/dados";
import { conferirMontagem, linhasParaMontar, linhasProntas } from "@/lib/emendas/ciclo/montagem";
import { planilhaDaMarca, planilhasEmUso } from "@/lib/emendas/ciclo/planilha-em-uso";
import { tipoDaLinha } from "@/lib/emendas/ciclo/pre-avaliacao";
import { listarUnidades, obterContextoEmendas, resolverExercicio } from "@/lib/emendas/dados";
import { lerPlanilha } from "@/lib/emendas/importacao/planilha";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { exigirDecisor } from "@/lib/emendas/master";
import { brl, ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import type { TipoExecucao } from "@/types/emendas";

/**
 * Planilhas do ciclo: a da Câmara (emendas aprovadas) e a devolutiva da Prefeitura, a avaliação das áreas e a passagem para o
 * cadastro do exercício. O arquivo .xlsx não é guardado: ficam as linhas lidas, o nome, a assinatura (sha256) e quem enviou.
 */
function traduzir(e: { code?: string; message?: string } | null): string {
  if (e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "PGRST204") return "A preparação do exercício ainda não foi ativada no banco. Avise o administrador da plataforma.";
  if (e?.code === "42501" || /row-level security/i.test(e?.message ?? "")) return "Sem permissão para esta alteração.";
  if (e?.message && /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(e.message) && !/^(new row|null value|insert|update|permission)/i.test(e.message)) return e.message;
  return "Não foi possível salvar. Tente novamente.";
}

const TROCADA = "A planilha da Câmara foi trocada enquanto esta tela estava aberta. Atualize a página antes de continuar.";

export async function receberRemessa(formData: FormData): Promise<Resultado & { avisos?: string[] }> {
  const ano = Number(formData.get("ano"));
  const origem = z.enum(["camara", "devolutiva"]).safeParse(formData.get("origem"));
  const documento = String(formData.get("documento") ?? "").trim().slice(0, 120) || null;
  if (!Number.isInteger(ano) || !origem.success) return { sucesso: false, erro: "Escolha o exercício e o tipo de planilha." };
  const d = await exigirDecisor("enviam planilhas do exercício");
  if (d.erro !== undefined) return { sucesso: false, erro: d.erro };
  const arquivo = formData.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { sucesso: false, erro: "Escolha a planilha (.xlsx)." };
  if (arquivo.size > 10 * 1024 * 1024) return { sucesso: false, erro: "A planilha passa de 10 MB." };
  if (!/\.xlsx$/i.test(arquivo.name)) return { sucesso: false, erro: "Envie o arquivo no formato .xlsx (Excel)." };

  const bytes = await arquivo.arrayBuffer();
  const sha256 = createHash("sha256").update(Buffer.from(bytes)).digest("hex");
  let leitura: Awaited<ReturnType<typeof lerPlanilha>>;
  try {
    leitura = await lerPlanilha(bytes);
  } catch (e) {
    console.error("[receberRemessa] leitura", e);
    return { sucesso: false, erro: "Não foi possível ler a planilha. Confira se é um .xlsx válido." };
  }
  if (!leitura.linhas.length)
    return { sucesso: false, erro: leitura.erros.length ? `Nenhuma linha pôde ser lida. ${leitura.erros.slice(0, 3).join(" ")}` : "Nenhuma emenda encontrada. O cabeçalho precisa ter Emenda, ID, Vereador, Descrição, Valor e Secretaria." };

  const { exercicios } = await resolverExercicio(String(ano));
  if (!exercicios.some((e) => e.ano === ano)) return { sucesso: false, erro: `Abra o exercício ${ano} antes de enviar a planilha.` };
  if (await emExecucao(ano)) return { sucesso: false, erro: `O exercício ${ano} já está em execução e não recebe planilha. Confira o ano escolhido no alto da tela.` };
  const db = await criarClienteEmendas();
  const { data: atuais, error: e0 } = await db.from("remessas").select("id,sha256,camara_id").eq("ano", ano).eq("origem", origem.data).eq("situacao", "vigente");
  if (e0) return { sucesso: false, erro: traduzir(e0) };
  // A devolutiva fica presa à planilha da Câmara com que é comparada: trocou a da Câmara, a devolutiva deixa de valer.
  let camaraId: string | null = null;
  if (origem.data === "devolutiva") {
    camaraId = planilhasEmUso(await listarRemessas(ano)).camara?.id ?? null;
    if (!camaraId) return { sucesso: false, erro: "Envie primeiro a planilha da Câmara: é com ela que a devolutiva é comparada." };
    if (formData.get("camara") !== camaraId) return { sucesso: false, erro: TROCADA };
    const deOnde = planilhaDaMarca(leitura.marca);
    if (deOnde && deOnde !== camaraId) return { sucesso: false, erro: "Este arquivo foi baixado com outra planilha da Câmara. Baixe de novo a planilha com os apontamentos e passe para ela o que você preencheu." };
  }
  if (atuais?.some((r) => r.sha256 === sha256 && r.camara_id === camaraId)) return { sucesso: false, erro: "Este mesmo arquivo já é a planilha em uso." };

  const unidades = await listarUnidades();
  const secretariaDe = new Map(unidades.map((u) => [u.codigo, u.secretaria_id]));
  // Entra como "substituida" e só vira a vigente depois que todas as linhas foram gravadas: se algo falhar no meio, a planilha
  // anterior continua valendo.
  const { data: nova, error: e1 } = await db
    .from("remessas")
    .insert({ ano, origem: origem.data, arquivo_nome: arquivo.name.slice(0, 200), sha256, situacao: "substituida", total: Math.round(leitura.linhas.reduce((t, l) => t + l.valor, 0) * 100) / 100, quantidade: leitura.linhas.length, avisos: leitura.erros.slice(0, 200), documento, camara_id: camaraId })
    .select("id");
  const id = nova?.[0]?.id;
  if (e1 || !id) return { sucesso: false, erro: traduzir(e1) };
  const linhas = leitura.linhas.map((l, i) => ({
    remessa_id: id,
    numero: l.numero,
    ordem: i,
    secretaria_id: secretariaDe.get(l.unidade_codigo) ?? null,
    dados: {
      numero: l.numero, numero_vereador: l.numero_vereador, vereador_numero: l.vereador_numero, vereador_nome: l.vereador_nome, objeto: l.objeto, descricao: l.descricao, valor: l.valor,
      beneficiario: l.beneficiario, unidade_codigo: l.unidade_codigo, unidade_nome: l.unidade_nome, saude: l.saude, funcional: l.funcional, natureza: l.natureza, dotacao_texto: l.dotacao_texto, ficha: l.ficha,
      ...(origem.data === "devolutiva" ? { impedimento: l.impedimento ?? null, justificativa: l.justificativa ?? null } : {}),
    } as Record<string, unknown>,
  }));
  for (let i = 0; i < linhas.length; i += 200) {
    const { error } = await db.from("remessa_linhas").insert(linhas.slice(i, i + 200));
    if (error) {
      await db.from("remessas").delete().eq("id", id);
      return { sucesso: false, erro: traduzir(error) };
    }
  }
  if (atuais?.length) {
    const { error } = await db.from("remessas").update({ situacao: "substituida" }).in("id", atuais.map((r) => r.id));
    if (error) return { sucesso: false, erro: traduzir(error) };
  }
  const { error: e2 } = await db.from("remessas").update({ situacao: "vigente" }).eq("id", id);
  if (e2) {
    if (atuais?.length) await db.from("remessas").update({ situacao: "vigente" }).in("id", atuais.map((r) => r.id));
    return { sucesso: false, erro: traduzir(e2) };
  }
  revalidatePath("/emendas", "layout");
  return { sucesso: true, aviso: `${leitura.linhas.length} emendas lidas.${leitura.erros.length ? ` ${leitura.erros.length} linhas ficaram de fora por erro.` : ""}${origem.data === "camara" && atuais?.length ? " O que foi feito sobre a planilha anterior não vale mais." : ""}`, avisos: leitura.erros };
}

const esquemaAvaliacao = z
  .object({
    ano: z.number().int().min(2020).max(2100),
    /** A planilha da Câmara que estava na tela de quem avaliou. */
    camaraId: z.uuid(),
    numeros: z.array(z.number().int().positive()).min(1).max(300),
    area: z.enum(["secretarias", "procuradoria", "controle_interno", "contabilidade"]),
    resultado: z.enum(["exequivel", "ajuste", "impedimento"]),
    texto: z.string().trim().max(3000).nullish().transform((v) => v || null),
  })
  .refine((a) => a.resultado === "exequivel" || (a.texto ?? "").length >= 10, "Explique o motivo (pelo menos 10 caracteres).");

/** Avaliação de uma área sobre uma ou várias emendas da planilha da Câmara. A secretaria só avalia as dela (a RLS confere). */
export async function registrarAvaliacao(dados: z.input<typeof esquemaAvaliacao>): Promise<Resultado> {
  const a = esquemaAvaliacao.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: a.error.issues[0]?.message ?? "Dados inválidos" };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || ctx.perfil === "consulta") return { sucesso: false, erro: "Seu perfil só consulta." };
  if (a.data.area !== "secretarias" && !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só gestores registram a avaliação desta área." };
  const remessa = await remessaVigente(a.data.ano, "camara");
  if (!remessa) return { sucesso: false, erro: "Não há planilha da Câmara em uso neste exercício." };
  if (remessa.id !== a.data.camaraId) return { sucesso: false, erro: TROCADA };
  const unidades = new Map((await listarUnidades()).map((u) => [u.codigo, u.secretaria_id]));
  const alvo = remessa.linhas.filter((l) => a.data.numeros.includes(l.numero));
  if (alvo.length !== a.data.numeros.length) return { sucesso: false, erro: "Alguma emenda não está na planilha em uso ou não é da sua secretaria." };
  const db = await criarClienteEmendas();
  const { error } = await db.from("avaliacoes").upsert(
    alvo.map((l) => ({ ano: a.data.ano, remessa_id: remessa.id, numero: l.numero, area: a.data.area, secretaria_id: unidades.get(l.unidade_codigo) ?? null, resultado: a.data.resultado, texto: a.data.texto, autor: ctx.usuario.id })),
    { onConflict: "remessa_id,numero,area" }
  );
  if (error) return { sucesso: false, erro: traduzir(error) };
  revalidatePath("/emendas/preparacao");
  return { sucesso: true, aviso: alvo.length === 1 ? `Avaliação da emenda ${alvo[0].numero} registrada.` : `Avaliação de ${alvo.length} emendas registrada.` };
}

export type RelatorioMontagem = { criadas: number; jaExistiam: number; remanejadas: number; impedidas: number; beneficiarios: number };

/**
 * Cria as emendas do exercício a partir das planilhas cruzadas: a devolutiva por cima da Câmara, o que mudou vira remanejamento no
 * histórico e o que foi impedido nasce com o impedimento aberto. Emenda que já existe não é alterada; rodar de novo não duplica.
 * `vistas` = as planilhas que estavam na tela de quem mandou criar: se uma delas foi trocada nesse meio-tempo, nada é criado.
 */
export async function montarExercicio(ano: number, vistas: { camaraId: string; devolutivaId: string | null }): Promise<Resultado & { relatorio?: RelatorioMontagem }> {
  if (!Number.isInteger(ano)) return { sucesso: false, erro: "Exercício inválido." };
  const d = await exigirDecisor("montam o exercício");
  if (d.erro !== undefined) return { sucesso: false, erro: d.erro };
  const { exercicios } = await resolverExercicio(String(ano));
  const ex = exercicios.find((e) => e.ano === ano);
  if (!ex) return { sucesso: false, erro: `O exercício ${ano} não existe.` };
  if (ex.situacao === "encerrado") return { sucesso: false, erro: `O exercício ${ano} está encerrado.` };
  const [camara, devolutiva, ctx] = await Promise.all([remessaVigente(ano, "camara"), remessaVigente(ano, "devolutiva"), contextoDaPreAvaliacao(ex)]);
  if (!camara) return { sucesso: false, erro: "Envie primeiro a planilha da Câmara." };
  if (camara.id !== vistas?.camaraId) return { sucesso: false, erro: TROCADA };
  if ((devolutiva?.id ?? null) !== vistas.devolutivaId) return { sucesso: false, erro: "A devolutiva mudou enquanto esta tela estava aberta. Atualize a página antes de continuar." };
  const avaliacoes = await listarAvaliacoes(ano, camara.id);
  const c = cruzar(camara.linhas, devolutiva?.linhas ?? null, avaliacoes);
  // O que depende de correção fica para depois e não segura o resto: criar de novo inclui só as que faltam.
  const conferencia = conferirMontagem(c, ctx);
  const linhas = linhasProntas(c, conferencia);
  const adiadas = linhasParaMontar(c).length - linhas.length;
  if (!linhas.length) return { sucesso: false, erro: `Nenhuma emenda pronta para criar. ${conferencia.adiadas[0]?.motivo ?? "Confira a planilha."}` };
  const benef = await garantirBeneficiarios(linhas.map((l) => l.final));
  if (benef.erro) return { sucesso: false, erro: benef.erro };

  const db = await criarClienteEmendas();
  const nova = conferencia.cotaProvisoria;
  if (nova) {
    if (await emExecucao(ano)) return { sucesso: false, erro: `O exercício ${ano} já está em execução: a cota dele não é alterada por aqui. Informe a cota em Configurações, Exercício.` };
    const { data: ok, error: e0 } = await db.from("exercicios").update({ cota_por_vereador: nova.para }).eq("ano", ano).select("ano");
    if (e0 || !ok?.length) return { sucesso: false, erro: "A planilha passa da cota do ano anterior e não foi possível ajustar a cota. Informe a cota em Configurações, Exercício." };
  }
  const payload = linhas.map((l) => ({
    numero: l.final.numero, numero_vereador: l.final.numero_vereador, vereador_numero: l.final.vereador_numero, objeto: l.final.objeto, descricao: l.final.descricao, valor: l.final.valor,
    beneficiario: benef.nome(l.final.beneficiario), unidade_codigo: l.final.unidade_codigo, saude: l.final.saude, funcional: l.final.funcional, natureza: l.final.natureza,
    dotacao_texto: l.final.dotacao_texto, ficha: l.final.ficha, status_original: null, etapa: null, empenho: null, data_pagamento: null, remanejamento: remanejamentoDaLinha(l),
  }));
  const { data: r, error } = await db.rpc("importar", { p_ano: ano, p_emendas: payload });
  if (error || !r) {
    console.error("[montarExercicio]", error);
    return { sucesso: false, erro: traduzir(error) };
  }

  // Tipo de execução de cada emenda nova (a rotina do banco só conhece a modalidade).
  const { data: criadas } = await db.from("v_emendas").select("id,numero,tipo_execucao,empenhado,pago").eq("ano", ano);
  const idDe = new Map((criadas ?? []).map((e) => [e.numero, e]));
  const porTipo = new Map<TipoExecucao, string[]>();
  for (const l of linhas) {
    const e = idDe.get(l.numero);
    if (e && !e.tipo_execucao) porTipo.set(tipoDaLinha(l.final, ctx.beneficiarios), [...(porTipo.get(tipoDaLinha(l.final, ctx.beneficiarios)) ?? []), e.id]);
  }
  for (const [tipo, ids] of porTipo) await db.from("emendas").update({ tipo_execucao: tipo }).in("id", ids);

  // Consórcio e ente público não assinam termo de fomento: a emenda nova já nasce com o instrumento certo (o mesmo que o cadastro manual sugere).
  const novasIds = new Set([...porTipo.values()].flat());
  const comConvenio = (Object.keys(INFO_CATEGORIA) as CategoriaBeneficiario[]).filter((x) => sugestaoDaCategoria(x).instrumento === "convenio");
  const { data: deConvenio } = await db.from("v_emendas").select("id").eq("ano", ano).in("beneficiario_categoria", comConvenio);
  const semInstrumento = (deConvenio ?? []).filter((e) => novasIds.has(e.id)).map((e) => ({ id: e.id, instrumento: "convenio" as const }));
  if (semInstrumento.length) {
    const { error: e1 } = await db.from("execucao").upsert(semInstrumento, { ignoreDuplicates: true });
    if (e1) console.error("[montarExercicio] instrumento", e1);
  }

  // Impedimentos: só onde ainda não há um aberto, e nunca em emenda que já tem empenho ou pagamento (aí se registra na própria emenda).
  const semExecucao = (n: number) => { const e = idDe.get(n); return !!e && !(Number(e.empenhado) > 0) && !(Number(e.pago) > 0); };
  const impedidas = linhas.filter((l) => l.impedimento && semExecucao(l.numero));
  let abertas = 0;
  if (impedidas.length) {
    const ids = impedidas.map((l) => idDe.get(l.numero)!.id);
    const { data: ja } = await db.from("impedimentos").select("emenda_id").in("emenda_id", ids).is("resolvido_em", null);
    const tem = new Set((ja ?? []).map((i) => i.emenda_id));
    const hoje = new Date().toISOString().slice(0, 10);
    const novas = impedidas.filter((l) => !tem.has(idDe.get(l.numero)!.id));
    if (novas.length) {
      const { error: e2 } = await db.from("impedimentos").insert(novas.map((l) => ({ emenda_id: idDe.get(l.numero)!.id, tipo: "tecnico" as const, justificativa: (l.impedimento as string).padEnd(10, ".").slice(0, 4000), data: hoje, usuario_id: d.ctx.usuario.id })));
      if (e2) {
        console.error("[montarExercicio] impedimentos", e2);
        revalidatePath("/emendas", "layout");
        return { sucesso: false, erro: "As emendas foram criadas, mas os impedimentos não puderam ser registrados. Tente de novo: o que já existe não é duplicado." };
      }
      abertas = novas.length;
    }
  }
  revalidatePath("/emendas", "layout");
  return {
    sucesso: true,
    aviso: `${r.criadas} ${r.criadas === 1 ? "emenda criada" : "emendas criadas"} em ${ano}.${adiadas ? ` ${adiadas} ${adiadas === 1 ? "ficou" : "ficaram"} para depois.` : ""}${nova ? ` A cota provisória passou a ${brl(nova.para)}, até a LOA confirmar.` : ""}`,
    relatorio: { criadas: r.criadas, jaExistiam: r.ignoradas, remanejadas: r.remanejamentos, impedidas: abertas, beneficiarios: benef.criados },
  };
}
