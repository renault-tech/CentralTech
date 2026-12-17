import "server-only";

import { tokenDeAcesso } from "@/lib/documentos/config";
import { baixar } from "@/lib/documentos/google";
import { lerChaveDoPasso, type TipoImpedimento } from "@/lib/emendas/impedimentos";
import { enquadramentoPadrao } from "@/lib/emendas/oficio-camara";
import { autorDoDocumento, conclusaoDoParecer, incisosDaLdo, montarFundamento, motivosDoOficio, numeroDeDocumento, pedidoDeDesistencia, respostaDoTexto, type DocumentoCitado, type RespostaEntidade } from "@/lib/emendas/oficio-fundamento";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

type Cliente = Awaited<ReturnType<typeof criarClienteEmendas>>;

const LIMITE_BYTES = 10 * 1024 * 1024;

/** Texto do PDF (só se tiver camada de texto; digitalizado volta vazio e o ofício usa o que está cadastrado). Nunca lança. */
async function textoDoDocumento(d: { drive_file_id: string; no_app: boolean }, token: { v: string | null }): Promise<string> {
  try {
    let resp: Response;
    if (d.no_app) {
      token.v ??= (await tokenDeAcesso()).token;
      resp = await baixar(token.v, d.drive_file_id);
    } else {
      resp = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(d.drive_file_id)}`, { cache: "no-store", redirect: "follow" });
      if (!resp.ok || !(resp.headers.get("content-type") ?? "").includes("pdf")) return "";
    }
    const bytes = new Uint8Array(await resp.arrayBuffer());
    if (bytes.length > LIMITE_BYTES) return "";
    const { extractText, getDocumentProxy } = await import("unpdf");
    const { text } = await extractText(await getDocumentProxy(bytes), { mergePages: true });
    return Array.isArray(text) ? text.join("\n") : text;
  } catch (e) {
    console.error("[oficio-dados] leitura do documento", e);
    return "";
  }
}

export type TextosLidos = { p1?: string; p2?: string; p3?: string };
export type DadosAutomaticosOficio = { fundamento: string; enquadramento: string; vereadora: boolean; avisos: string[] };

const semTexto = (t: string | undefined) => (t ?? "").replace(/\s/g, "").length < 80;

/**
 * Reúne tudo o que a plataforma sabe do impedimento (cadastro, diligências, documentos dos passos 1 e 3 e o que o texto deles
 * diz) e devolve o fundamento, o enquadramento e o tratamento do vereador prontos. Nenhum dado digitado na hora.
 */
export async function reunirDadosOficio(db: Cliente, emendaId: string, impedimentoId: string, lidos: TextosLidos = {}): Promise<DadosAutomaticosOficio | null> {
  const [{ data: imp }, { data: em }, { data: dils }, { data: docs }] = await Promise.all([
    db.from("impedimentos").select("tipo,justificativa,nao_regularizado_motivo").eq("id", impedimentoId).eq("emenda_id", emendaId).maybeSingle(),
    db.from("v_emendas").select("ano,vereador_id,beneficiario_nome,secretaria_nome").eq("id", emendaId).maybeSingle(),
    db.from("impedimento_diligencias").select("data,descricao").eq("impedimento_id", impedimentoId).order("data"),
    db.from("documentos_drive").select("item_chave,drive_file_id,no_app,data_documento").eq("emenda_id", emendaId).eq("tipo", "impedimento").is("substituido_em", null).like("item_chave", `imp_${impedimentoId.replace(/-/g, "")}%`),
  ]);
  if (!imp || !em) return null;

  const porPasso = new Map<number, { drive_file_id: string; no_app: boolean; data_documento: string | null }>();
  for (const d of docs ?? []) {
    const k = lerChaveDoPasso(d.item_chave as string | null);
    if (k && d.drive_file_id) porPasso.set(k.n, { drive_file_id: d.drive_file_id as string, no_app: Boolean(d.no_app), data_documento: (d.data_documento as string | null) ?? null });
  }
  const token = { v: null as string | null };
  // Texto lido no navegador (com OCR, para PDF digitalizado) tem prioridade; sem ele, tenta a camada de texto do PDF no servidor.
  const [t1, t3] = await Promise.all([
    semTexto(lidos.p1) ? (porPasso.get(1) ? textoDoDocumento(porPasso.get(1)!, token) : "") : lidos.p1!,
    semTexto(lidos.p3) ? (porPasso.get(3) ? textoDoDocumento(porPasso.get(3)!, token) : "") : lidos.p3!,
  ]);
  const t2 = lidos.p2 ?? "";
  const avisos: string[] = [];
  if (porPasso.get(1) && semTexto(t1)) avisos.push("não consegui ler o documento do passo 1 (ofício da secretaria ou manifestação da entidade); usei só o cadastro do impedimento");
  if (porPasso.get(3) && semTexto(t3)) avisos.push("não consegui ler o parecer da Procuradoria (passo 3); citei só a data cadastrada");

  const ref = (n: number, texto: string, tipos: ("oficio" | "memorando" | "parecer")[]): DocumentoCitado | null => {
    const d = porPasso.get(n);
    if (!d) return null;
    const num = texto ? numeroDeDocumento(texto, tipos) : null;
    return { data: d.data_documento, numero: num?.numero ?? null, rotulo: num?.rotulo ?? null };
  };

  const tipo = imp.tipo as TipoImpedimento;
  // Resposta da entidade: o cadastro (justificativa e motivo) e o texto do documento do passo 1 dizem o mesmo; vale o que disser algo.
  const resposta: RespostaEntidade = respostaDoTexto(`${imp.justificativa ?? ""}\n${imp.nao_regularizado_motivo ?? ""}`) ?? respostaDoTexto(t3) ?? respostaDoTexto(t1);

  const fundamento = montarFundamento({
    tipo,
    secretaria: (em.secretaria_nome as string | null) ?? null,
    entidade: (em.beneficiario_nome as string | null) ?? null,
    justificativa: String(imp.justificativa ?? ""),
    motivoNaoRegularizado: (imp.nao_regularizado_motivo as string | null) ?? null,
    diligencias: (dils ?? []).map((d) => ({ data: String(d.data), descricao: String(d.descricao) })),
    documento: ref(1, `${t1}\n${imp.justificativa ?? ""}`, ["oficio", "memorando"]),
    parecer: ref(3, t3, ["parecer"]),
    resposta,
    autor: autorDoDocumento(t1),
    motivos: motivosDoOficio(t1),
    pediuDesistencia: pedidoDeDesistencia(t1),
    conclusaoParecer: conclusaoDoParecer(t3),
  });

  const { data: ver } = await db.from("vereadores").select("tratamento").eq("id", em.vereador_id as string).maybeSingle();
  // Enquadramento: o padrão do tipo, com os incisos da LDO que os próprios documentos citam (art. 48, § 2º).
  const ano = Number(em.ano);
  let enquadramento = enquadramentoPadrao(tipo, ano);
  const incisos = incisosDaLdo(`${t1}\n${t2}\n${t3}`);
  if (incisos) enquadramento = enquadramento.replace(/art\. 48, § 2º, [IVX, e]+\./, `art. 48, § 2º, ${incisos}.`);
  return { fundamento, enquadramento, vereadora: ver?.tratamento === "vereadora", avisos };
}
