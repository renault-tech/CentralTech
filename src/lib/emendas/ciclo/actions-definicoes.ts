"use server";

import { z } from "zod";

import { baixarPdfDoDrive } from "@/lib/documentos/baixar-documento";
import type { Resultado } from "@/lib/emendas/actions";
import { lerEConfirmar, remarcarPrazos } from "@/lib/emendas/ciclo/confirmar";
import { emExecucao } from "@/lib/emendas/ciclo/dados";
import { CHAVES_APLICAVEIS, textoDoValor } from "@/lib/emendas/ciclo/definicoes";
import { lerDefinicoes, type Achado, type ChaveLida } from "@/lib/emendas/ciclo/leitor-leis";
import { textoDoPdf } from "@/lib/emendas/ciclo/texto-pdf";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { exigirDecisor } from "@/lib/emendas/master";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import type { Exercicio } from "@/types/emendas";

/**
 * O que uma lei ou um parecer define no exercício: usar o valor que a lei diz, ou dar como certo o que já está em uso. Nada disso é
 * exigido para seguir; é quem decide do exercício que confirma.
 */
const esquema = z.object({
  ano: z.number().int().min(2020).max(2100),
  chave: z.enum([...CHAVES_APLICAVEIS, "ppa"]),
  /** Nulo = o valor em uso está certo. */
  valor: z.union([z.number(), z.string().trim().max(80)]).nullable(),
});

const FAIXA: Partial<Record<ChaveLida, [number, number]>> = { cota: [0.01, 1e9], aprovado: [0.01, 1e11], dias_analise: [1, 365], dias_remanejamento: [1, 365], percentual_rcl: [0.01, 5], saude_min: [0, 100], restos_pct: [0, 5] };
const COLUNA: Partial<Record<ChaveLida, keyof Exercicio>> = { cota: "cota_por_vereador", aprovado: "aprovado_loa_valor", percentual_rcl: "percentual_rcl", saude_min: "percentual_saude_min", restos_pct: "restos_teto_pct", loa_publicacao: "loa_publicada_em", loa_numero: "numero_lei_loa" };

export async function aplicarDefinicao(dados: z.input<typeof esquema>): Promise<Resultado> {
  const a = esquema.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Dados inválidos" };
  const d = await exigirDecisor("configuram exercícios");
  if (d.erro !== undefined) return { sucesso: false, erro: d.erro };
  const { ano, chave, valor } = a.data;

  // Ano em execução não muda com um clique de "usar o que a lei diz": quem precisar corrige de propósito em Configurações.
  if (await emExecucao(ano)) return { sucesso: false, erro: `O exercício ${ano} já está em execução. Se um valor dele estiver errado, corrija em Configurações, Exercício.` };

  const mudanca: Record<string, unknown> = {};
  const regra: Record<string, unknown> = {};
  if (valor !== null) {
    if (chave === "ppa") return { sucesso: false, erro: "Dados inválidos" };
    const faixa = FAIXA[chave];
    if (faixa && !(typeof valor === "number" && valor >= faixa[0] && valor <= faixa[1])) return { sucesso: false, erro: "O valor está fora do intervalo aceito." };
    if (!faixa && typeof valor !== "string") return { sucesso: false, erro: "Dados inválidos" };
    if ((chave === "loa_publicacao" || chave === "limite_empenho") && !z.iso.date().safeParse(valor).success) return { sucesso: false, erro: "Data inválida." };
    if (chave === "limite_empenho" && !String(valor).startsWith(String(ano))) return { sucesso: false, erro: `O limite de empenho precisa ser uma data de ${ano}.` };
    if ((chave === "dias_analise" || chave === "dias_remanejamento") && !Number.isInteger(valor)) return { sucesso: false, erro: "Informe um número inteiro de dias." };
    const coluna = COLUNA[chave];
    if (coluna) mudanca[coluna] = valor;
    else regra[chave] = valor;
  }

  const db = await criarClienteEmendas();
  const { data: antes } = await db.from("exercicios").select("*").eq("ano", ano).maybeSingle();
  if (!antes) return { sucesso: false, erro: "O exercício não foi encontrado." };
  const { data, error } = await db
    .from("exercicios")
    .update({ ...mudanca, regras: { ...(antes.regras ?? {}), ...regra, ...lerEConfirmar(antes.regras, [chave]) } })
    .eq("ano", ano)
    .select("*");
  if (error || !data?.length) {
    if (error) console.error("[aplicarDefinicao]", error.code, error.message);
    return { sucesso: false, erro: "Não foi possível salvar. Tente novamente." };
  }
  const n = await remarcarPrazos(db, antes, data[0]);
  revalidatePath("/emendas", "layout");
  return { sucesso: true, aviso: valor === null || chave === "ppa" ? "Confirmado." : `Agora vale ${textoDoValor(chave, valor)}.${n ? ` ${n} ${n === 1 ? "prazo foi refeito" : "prazos foram refeitos"}.` : ""}` };
}

const MAX_PAGINAS = 250;
const MAX_ACHADOS = 12;
const chato = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Lê o PDF já anexado à norma e guarda, como artigos a conferir, os trechos que definem regras da plataforma. Não muda regra nenhuma:
 * o que for diferente do que está em uso aparece em destaque na Preparação.
 */
export async function lerNormaAnexada(id: string): Promise<Resultado> {
  if (!z.uuid().safeParse(id).success) return { sucesso: false, erro: "Dados inválidos" };
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) return { sucesso: false, erro: "Só gestores alteram a preparação do exercício." };
  const db = await criarClienteEmendas();
  const { data: norma } = await db.from("normas").select("id,tipo,drive_file_id").eq("id", id).maybeSingle();
  if (!norma?.drive_file_id) return { sucesso: false, erro: "Anexe o PDF da norma primeiro." };

  const r = await baixarPdfDoDrive({ drive_file_id: norma.drive_file_id, no_app: true });
  if ("erro" in r) return { sucesso: false, erro: "O PDF está anexado, mas não consegui abrir para ler. Inclua os artigos à mão." };
  let texto = "";
  try {
    texto = await textoDoPdf(r.bytes, MAX_PAGINAS);
  } catch (e) {
    console.error("[lerNormaAnexada]", e instanceof Error ? e.message : e);
    return { sucesso: false, erro: "O PDF está anexado, mas não consegui ler o texto. Inclua os artigos à mão." };
  }
  if (texto.replace(/\s/g, "").length < 200) return { sucesso: true, aviso: "PDF anexado. Ele é uma imagem, sem texto: inclua à mão os artigos que tratam das emendas." };

  const { data: atuais } = await db.from("norma_dispositivos").select("texto,ordem").eq("norma_id", id);
  const ja = new Set((atuais ?? []).map((d) => chato(d.texto)));
  const porTrecho = new Map<string, Achado>();
  for (const a of lerDefinicoes(texto, norma.tipo)) if (a.trecho.length >= 5 && !ja.has(chato(a.trecho)) && !porTrecho.has(a.trecho)) porTrecho.set(a.trecho, a);
  const novos = [...porTrecho.values()].slice(0, MAX_ACHADOS);
  if (!novos.length) return { sucesso: true, aviso: ja.size ? "PDF lido. Nada além dos artigos que já estão aqui." : "PDF lido. Não reconheci nenhum ponto que defina regras das emendas; se houver, inclua o artigo à mão." };
  const base = Math.max(-1, ...(atuais ?? []).map((d) => d.ordem)) + 1;
  const { error } = await db.from("norma_dispositivos").insert(novos.map((a, i) => ({ norma_id: id, referencia: a.referencia.slice(0, 80), texto: a.trecho, regras: [], ordem: base + i })));
  if (error) return { sucesso: false, erro: "Li o PDF, mas não foi possível guardar os trechos. Tente de novo." };
  revalidatePath("/emendas", "layout");
  return { sucesso: true, aviso: `PDF lido: ${novos.length} ${novos.length === 1 ? "trecho define regra" : "trechos definem regras"} das emendas. Confira aqui e veja na Preparação se algum valor mudou.` };
}
