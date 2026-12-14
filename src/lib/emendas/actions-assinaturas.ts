"use server";

import { z } from "zod";

import { tokenDeAcesso } from "@/lib/documentos/config";
import { baixar } from "@/lib/documentos/google";
import { assinaturaDoTexto } from "@/lib/emendas/leitor-cadastro";
import { exigirDecisor } from "@/lib/emendas/master";
import { revalidarCaminho as revalidatePath } from "@/lib/emendas/invalidar";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

const LIMITE_BYTES = 10 * 1024 * 1024;
const POR_RODADA = 6;

export type ResultadoConferencia = {
  sucesso: boolean;
  erro?: string;
  /** Quantos ainda faltam ser lidos (sem data de assinatura gravada e ainda não tentados nesta conferência). */
  restantes: number;
  lidos: number;
  semTexto: number;
  falhas: number;
  /** Termos cuja assinatura difere do início da vigência do cadastro. */
  divergentes: { numero: number; assinadoEm: string; cadastro: string }[];
  /** Ids dos documentos vistos nesta rodada: a tela os repassa em `ignorar` para não repetir os que ficaram sem data. */
  tentados: string[];
};

async function textoDoPdf(bytes: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  const { text } = await extractText(pdf, { mergePages: true });
  return Array.isArray(text) ? text.join("\n") : text;
}

/**
 * Lê, nos termos e convênios JÁ ligados, a data de assinatura escrita no próprio PDF e a guarda no documento (as regras passam a usar
 * essa data no lugar da digitada no cadastro). Em rodadas pequenas, chamadas em sequência pela tela. Nunca altera o cadastro: só lê e
 * lista as divergências (a pessoa decide no botão "Atualizar pela assinatura do termo" de cada emenda). Documento que não abre ou é
 * digitalizado fica sem data e é contado à parte.
 */
export async function conferirAssinaturasDosTermos(dados: { ano: number; ignorar: string[] }): Promise<ResultadoConferencia> {
  const a = z.object({ ano: z.number().int(), ignorar: z.array(z.string()).max(2000) }).safeParse(dados);
  const vazio: ResultadoConferencia = { sucesso: false, restantes: 0, lidos: 0, semTexto: 0, falhas: 0, divergentes: [], tentados: [] };
  if (!a.success) return { ...vazio, erro: "Dados inválidos" };
  const decisor = await exigirDecisor("conferem os termos anexados");
  if ("erro" in decisor) return { ...vazio, erro: decisor.erro };
  const emendas = await criarClienteEmendas();

  const { data: docs, error } = await emendas
    .from("documentos_drive")
    .select("id,emenda_id,tipo,drive_file_id,no_app,emendas!inner(numero,ano)")
    .in("tipo", ["termo", "convenio"])
    .is("substituido_em", null)
    .is("data_documento", null)
    .eq("emendas.ano", a.data.ano);
  if (error) return { ...vazio, erro: "Não consegui listar os termos anexados." };
  const pendentes = (docs ?? []).filter((d) => !a.data.ignorar.includes(d.id as string));
  const rodada = pendentes.slice(0, POR_RODADA);
  const hoje = new Date().toISOString().slice(0, 10);

  let token: string | null = null;
  const out = { ...vazio, sucesso: true, restantes: Math.max(0, pendentes.length - rodada.length) };
  for (const d of rodada) {
    out.tentados.push(d.id as string);
    try {
      let resp: Response;
      if (d.no_app) {
        token ??= (await tokenDeAcesso()).token;
        resp = await baixar(token, d.drive_file_id as string);
      } else {
        // Documentos antigos estão numa conta que o app não enxerga, mas foram compartilhados por link: baixa pelo link público.
        resp = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(d.drive_file_id as string)}`, { cache: "no-store", redirect: "follow" });
        if (!resp.ok || !(resp.headers.get("content-type") ?? "").includes("pdf")) throw new Error("arquivo indisponível");
      }
      const bytes = new Uint8Array(await resp.arrayBuffer());
      if (bytes.length > LIMITE_BYTES) throw new Error("arquivo grande demais");
      const ass = assinaturaDoTexto(await textoDoPdf(bytes), hoje);
      if (!ass) {
        out.semTexto++;
        continue;
      }
      const { error: e2 } = await emendas.from("documentos_drive").update({ data_documento: ass.data }).eq("id", d.id as string);
      if (e2) throw e2;
      out.lidos++;
      const { data: ex } = await emendas.from("execucao").select("vigencia_inicio").eq("id", d.emenda_id as string).maybeSingle();
      const cad = (ex?.vigencia_inicio as string | null)?.slice(0, 10);
      if (cad && cad !== ass.data) out.divergentes.push({ numero: (d.emendas as unknown as { numero: number }).numero, assinadoEm: ass.data, cadastro: cad });
    } catch (e) {
      console.error("[conferirAssinaturasDosTermos]", d.id, e);
      out.falhas++;
    }
  }
  revalidatePath("/emendas", "layout");
  return out;
}
