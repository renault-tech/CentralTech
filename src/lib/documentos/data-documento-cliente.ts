/**
 * Lê a data do documento no navegador: primeiro a camada de texto do PDF (rápido, sem OCR); se o PDF for digitalizado
 * (sem texto), OCR da primeira e da última página. O arquivo nunca sai do computador de quem envia. Só sugere: quem envia confirma.
 */
import type { MotivoDificuldade } from "@/lib/documentos/dificuldade-leitura";
import { extrairDataDocumento, type LeituraData } from "@/lib/documentos/data-documento";
import { abrirPdf, renderizarPagina } from "@/lib/documentos/pdf-cliente";

const hojeIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export async function lerDataDoArquivo(arquivo: File): Promise<LeituraData & { origem: "texto" | "ocr" | "nenhuma"; dificuldade?: MotivoDificuldade }> {
  try {
    const { doc, paginas } = await abrirPdf(await arquivo.arrayBuffer());
    const alvo = [...new Set([1, 2, paginas])].filter((n) => n >= 1 && n <= paginas);

    let texto = "";
    for (const n of alvo) {
      const page = await doc.getPage(n);
      const conteudo = await page.getTextContent();
      texto += ` ${conteudo.items.map((i) => ("str" in i ? i.str : "")).join(" ")}`;
    }
    if (texto.trim().length >= 40) {
      const r = extrairDataDocumento(texto, hojeIso());
      if (r.data) return { ...r, origem: "texto" };
    }

    // Digitalizado (ou sem data no texto): OCR da primeira e da última página.
    const { criarOcr } = await import("@/lib/documentos/ocr-cliente");
    const ocr = await criarOcr().catch(() => null);
    if (!ocr) return { data: null, confianca: "nenhuma", candidatas: [], origem: "nenhuma", dificuldade: "ocr_falhou" };
    try {
      let lido = "";
      for (const n of [...new Set([1, paginas])]) {
        const canvas = await renderizarPagina(doc, n, 150);
        const leitura = await ocr.lerPagina(canvas);
        lido += ` ${leitura.linhas.map((l) => l.palavras.map((p) => p.texto).join(" ")).join(" ")}`;
      }
      const r = extrairDataDocumento(lido, hojeIso());
      return { ...r, origem: r.data ? "ocr" : "nenhuma", dificuldade: r.data ? undefined : lido.trim().length < 40 ? "ocr_falhou" : "nao_achou" };
    } finally {
      await ocr.encerrar();
    }
  } catch {
    return { data: null, confianca: "nenhuma", candidatas: [], origem: "nenhuma", dificuldade: "erro" };
  }
}
