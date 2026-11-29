/**
 * OCR no navegador (tesseract.js), com os arquivos servidos pela própria plataforma em /ocr (copiados por
 * scripts/copiar-ocr.mjs): não depende de CDN e funciona atrás de proxy. O PDF nunca sai do computador de quem analisa.
 */
import type { LinhaOcr } from "@/lib/documentos/tarja";

export type LeituraPagina = { linhas: LinhaOcr[]; largura: number; altura: number };

/** "auto" = leitura normal de página; "esparso" = acha texto solto (formulários em grade e tabelas, onde a leitura normal perde campos). */
export type ModoOcr = "auto" | "esparso";
export type Ocr = { lerPagina: (canvas: HTMLCanvasElement, modo?: ModoOcr) => Promise<LeituraPagina>; encerrar: () => Promise<void> };

type PalavraTess = { text?: string; bbox?: { x0: number; y0: number; x1: number; y1: number } };
type LinhaTess = { words?: PalavraTess[] };
type ParagrafoTess = { lines?: LinhaTess[] };
type BlocoTess = { paragraphs?: ParagrafoTess[] };

export async function criarOcr(): Promise<Ocr> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("por", 1, { workerPath: "/ocr/worker.min.js", corePath: "/ocr", langPath: "/ocr/lang", gzip: true });
  return {
    async lerPagina(canvas, modo = "auto") {
      await worker.setParameters({ tessedit_pageseg_mode: (modo === "esparso" ? "11" : "3") as never });
      const r = await worker.recognize(canvas, {}, { blocks: true });
      const blocos = ((r.data as unknown as { blocks?: BlocoTess[] }).blocks ?? []) as BlocoTess[];
      const linhas: LinhaOcr[] = [];
      for (const b of blocos)
        for (const p of b.paragraphs ?? [])
          for (const l of p.lines ?? []) {
            const palavras = (l.words ?? [])
              .filter((w) => w.text && w.bbox)
              .map((w) => ({ texto: String(w.text), x0: w.bbox!.x0, y0: w.bbox!.y0, x1: w.bbox!.x1, y1: w.bbox!.y1 }));
            if (palavras.length > 0) linhas.push({ palavras });
          }
      return { linhas, largura: canvas.width, altura: canvas.height };
    },
    async encerrar() {
      await worker.terminate();
    },
  };
}
