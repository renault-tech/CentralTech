import { criarOcr } from "@/lib/documentos/ocr-cliente";
import { abrirPdf, renderizarPagina } from "@/lib/documentos/pdf-cliente";
import { lerNotaFiscalDoTexto, type NotaLida } from "@/lib/emendas/nota-fiscal";

/**
 * Nota escaneada (PDF sem texto): lê a primeira página por reconhecimento de imagem (OCR) no navegador e propõe os campos com a
 * mesma regra da leitura de texto. Pode errar dígitos: quem confere deve olhar cada campo. O arquivo não sai do computador.
 */
export async function lerNotaPorOcr(urlDoArquivo: string): Promise<NotaLida | null> {
  const r = await fetch(urlDoArquivo, { credentials: "same-origin" });
  if (!r.ok) return null;
  const pdf = await abrirPdf(new Uint8Array(await r.arrayBuffer()));
  const ocr = await criarOcr().catch(() => null);
  if (!ocr) return null;
  try {
    const canvas = await renderizarPagina(pdf.doc, 1, 220);
    const leitura = await ocr.lerPagina(canvas, "auto");
    canvas.width = 0;
    canvas.height = 0;
    const texto = leitura.linhas.map((l) => l.palavras.map((p) => p.texto).join(" ")).join("\n");
    return lerNotaFiscalDoTexto(texto);
  } finally {
    await ocr.encerrar();
  }
}
