/**
 * Comprime no navegador o PDF de habilitação antes do envio (só passa de 5 MB). Redesenha cada página como imagem JPEG e escolhe o
 * primeiro passo (do mais nítido ao menor) que cabe em 5 MB. Se não ficar menor que o original, o original é enviado.
 */
import { ALVO_HABILITACAO_BYTES, MAX_ORIGINAL_BYTES, PASSOS_HABILITACAO, escolherResultado, formatarMB, pdfTemTexto, precisaComprimir } from "@/lib/documentos/compressao";
import { abrirPdf, gerarPdfTratado } from "@/lib/documentos/pdf-cliente";

export type ResultadoCompressao = { arquivo: File; comprimiu: boolean; antes: number; depois: number; perdeuTexto: boolean; acimaDoAlvo: boolean; mensagem: string | null };

export async function comprimirParaHabilitacao(original: File, aoProgresso?: (texto: string) => void): Promise<ResultadoCompressao> {
  const semMudanca: ResultadoCompressao = { arquivo: original, comprimiu: false, antes: original.size, depois: original.size, perdeuTexto: false, acimaDoAlvo: false, mensagem: null };
  if (!precisaComprimir(original.size)) return semMudanca;
  if (original.size > MAX_ORIGINAL_BYTES) return { ...semMudanca, mensagem: "O arquivo é grande demais para comprimir aqui; ele será enviado como está." };

  try {
    aoProgresso?.("Lendo o PDF…");
    const pdf = await abrirPdf(await original.arrayBuffer());
    const itens: number[] = [];
    for (let n = 1; n <= Math.min(pdf.paginas, 4); n++) itens.push((await (await pdf.doc.getPage(n)).getTextContent()).items.length);
    const temTexto = pdfTemTexto(itens);

    const r = await gerarPdfTratado(pdf, [], { alvoBytes: ALVO_HABILITACAO_BYTES, passos: PASSOS_HABILITACAO, aoProgresso });
    const decisao = escolherResultado(original.size, r.tamanho);
    if (decisao.usar === "original") return { ...semMudanca, mensagem: "O PDF não ficou menor ao comprimir; foi enviado como está." };

    const arquivo = new File([r.bytes as BlobPart], original.name, { type: "application/pdf" });
    return {
      arquivo,
      comprimiu: true,
      antes: original.size,
      depois: r.tamanho,
      perdeuTexto: temTexto,
      acimaDoAlvo: r.acimaDoAlvo,
      mensagem: `Comprimido de ${formatarMB(original.size)} para ${formatarMB(r.tamanho)}${r.acimaDoAlvo ? " (ainda acima de 5 MB)" : ""}${temTexto ? ". O texto deixou de ser selecionável." : "."}`,
    };
  } catch (e) {
    console.error("[comprimirParaHabilitacao]", e);
    return { ...semMudanca, mensagem: "Não foi possível comprimir; o PDF foi enviado como está." };
  }
}
