import { tokenDeAcesso } from "@/lib/documentos/config";
import { baixar } from "@/lib/documentos/google";
import { tipoDaEmenda } from "@/lib/emendas/fases";
import { assinaturaDoTexto, declaraAlteracaoDeVigencia, lerCadastro, mesmaConta, TIPOS_QUE_ATUALIZAM_CADASTRO, type TipoLido } from "@/lib/emendas/leitor-cadastro";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

type ClienteEmendas = Awaited<ReturnType<typeof criarClienteEmendas>>;

const LIMITE_BYTES = 10 * 1024 * 1024;

const ROTULO: Record<string, string> = {
  conta_bancaria: "conta bancária",
  vigencia_inicio: "início da vigência",
  vigencia_fim: "fim da vigência",
  gestor_pmc: "gestor da Prefeitura",
  gestor_osc: "gestor da entidade",
  numero_termo: "nº do termo",
  data_publicacao_extrato: "data do extrato",
};

function texto(valor: unknown): string {
  return valor === null || valor === undefined ? "" : String(valor);
}

/**
 * Depois de ligar um termo, aditivo, plano ou extrato, lê o texto do PDF e atualiza o cadastro da parceria com o que o
 * documento mais recente diz (só campos lidos sem ambiguidade). Nunca falha a ligação: devolve uma frase para a mensagem
 * ao usuário (o que mudou e o que não foi possível ler) ou null quando o tipo não se aplica. Tudo fica na auditoria.
 */
export async function atualizarCadastroPeloDocumento(
  emendas: ClienteEmendas,
  p: { emendaId: string; tipo: string; driveFileId: string; usuarioId: string; textoLido?: string }
): Promise<string | null> {
  if (!(TIPOS_QUE_ATUALIZAM_CADASTRO as string[]).includes(p.tipo)) return null;
  try {
    const { token } = await tokenDeAcesso();
    const r = await baixar(token, p.driveFileId);
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > LIMITE_BYTES) return "Cadastro não atualizado: arquivo grande demais para ler. Confira a aba Parceria.";
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: true });
    const conteudo = Array.isArray(text) ? text.join("\n") : text;
    // PDF digitalizado: usa o texto que o OCR do navegador leu na tela de tratamento, quando veio.
    const semTexto = conteudo.replace(/\s/g, "").length < 40;
    const base = semTexto ? (p.textoLido ?? "") : conteudo;
    if (base.replace(/\s/g, "").length < 40) return "Cadastro não atualizado: o PDF não tem texto (digitalizado). Confira a aba Parceria.";

    const lido = lerCadastro(base, p.tipo as TipoLido);
    // Data de assinatura do termo/convênio: guardada no próprio documento e usada pelas regras no lugar da digitada no cadastro.
    let avisoAssinatura = "";
    if (p.tipo === "termo" || p.tipo === "convenio") {
      const ass = assinaturaDoTexto(base, new Date().toISOString().slice(0, 10));
      if (ass) {
        await emendas.from("documentos_drive").update({ data_documento: ass.data }).eq("emenda_id", p.emendaId).eq("tipo", p.tipo).is("substituido_em", null);
        const { data: ex } = await emendas.from("execucao").select("vigencia_inicio").eq("id", p.emendaId).maybeSingle();
        const cad = (ex?.vigencia_inicio as string | null)?.slice(0, 10);
        if (cad && cad !== ass.data) avisoAssinatura = ` O documento foi assinado em ${ass.data.split("-").reverse().join("/")} e o cadastro diz ${cad.split("-").reverse().join("/")}: vale o documento (atualize o cadastro na aba Parceria).`;
      }
    }
    const declaraAlteracao = declaraAlteracaoDeVigencia(base);
    const [{ data: atual }, { data: em }] = await Promise.all([
      emendas.from("execucao").select("*").eq("id", p.emendaId).maybeSingle(),
      emendas.from("v_emendas").select("tipo_execucao,modalidade").eq("id", p.emendaId).maybeSingle(),
    ]);
    const a = (atual ?? {}) as Record<string, unknown>;
    const candidatos: [string, string | null][] = [
      ["conta_bancaria", lido.contaBancaria],
      ["vigencia_inicio", lido.vigenciaInicio],
      ["vigencia_fim", lido.vigenciaFim],
      ["gestor_pmc", lido.gestorPmc],
      ["gestor_osc", lido.gestorOsc],
      ["numero_termo", lido.numeroTermo],
      ["data_publicacao_extrato", lido.dataPublicacaoExtrato],
    ];
    const mudancas: Record<string, string> = {};
    const frases: string[] = [];
    for (const [campo, novo] of candidatos) {
      if (!novo) continue;
      const antigo = texto(a[campo]);
      // A vigência é a do termo original: documento novo (inclusive aditivo) só a altera quando o PRÓPRIO texto declara
      // a alteração (prorrogação, nova vigência…). Sem essa declaração, só preenche vigência vazia. Regra do dono (10/12/2026).
      if ((campo === "vigencia_inicio" || campo === "vigencia_fim") && antigo && !declaraAlteracao) continue;
      const igual = campo === "conta_bancaria" ? mesmaConta(antigo, novo) : antigo.trim().toLowerCase() === novo.trim().toLowerCase();
      if (igual) continue;
      mudancas[campo] = novo;
      frases.push(antigo ? `${ROTULO[campo]} (era "${antigo}")` : `${ROTULO[campo]} (preenchido)`);
    }
    // Repasse: o cronograma previsto acompanha a vigência do termo (regra do dono); a execução direta tem cronograma próprio.
    const direta = em ? tipoDaEmenda({ tipo_execucao: em.tipo_execucao, modalidade: em.modalidade } as never) === "direta" : false;
    if (!direta) {
      if (mudancas.vigencia_inicio) mudancas.inicio_previsto = mudancas.vigencia_inicio;
      if (mudancas.vigencia_fim) mudancas.termino_previsto = mudancas.vigencia_fim;
    }
    if (!Object.keys(mudancas).length) return `Cadastro conferido com o documento: nada a atualizar.${avisoAssinatura}`;
    const { error } = await emendas.from("execucao").upsert({ id: p.emendaId, ...mudancas, atualizado_em: new Date().toISOString(), atualizado_por: p.usuarioId });
    if (error) {
      console.error("[atualizarCadastroPeloDocumento]", error);
      return "Não foi possível atualizar o cadastro pelo documento. Confira a aba Parceria.";
    }
    return `Cadastro atualizado pelo documento: ${frases.join("; ")}. Confira na aba Parceria.${avisoAssinatura}`;
  } catch (e) {
    console.error("[atualizarCadastroPeloDocumento]", e);
    return "Cadastro não atualizado: não consegui ler o documento. Confira a aba Parceria.";
  }
}
