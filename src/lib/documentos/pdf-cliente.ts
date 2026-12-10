/**
 * PDF no navegador: ler as páginas, desenhar as tarjas e gerar o PDF tratado. Só roda no navegador (canvas, worker).
 * A tarja é gravada nos PIXELS da página e o PDF final é feito só de imagens: não sobra texto nem camada por baixo
 * da caixa preta (a "tarja" que só cobre o texto, sem apagá-lo, é o erro mais comum e o mais perigoso).
 */
import type { PDFDocumentProxy } from "pdfjs-dist";

import { ALVO_BYTES, PASSOS_COMPRESSAO, type PassoCompressao, type Tarja } from "@/lib/documentos/tarja";

type PdfJs = typeof import("pdfjs-dist");
let carga: Promise<PdfJs> | null = null;

function pdfjs(): Promise<PdfJs> {
  carga ??= import("pdfjs-dist").then((m) => {
    m.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    return m;
  });
  return carga;
}

export type PdfAberto = { doc: PDFDocumentProxy; paginas: number };

export async function abrirPdf(bytes: ArrayBuffer | Uint8Array): Promise<PdfAberto> {
  const m = await pdfjs();
  // O leitor consome o buffer: passa uma cópia para o arquivo original continuar inteiro.
  const copia = bytes instanceof Uint8Array ? bytes.slice() : new Uint8Array(bytes.slice(0));
  const doc = await m.getDocument({ data: copia, wasmUrl: "/pdfjs-wasm/" }).promise;
  return { doc, paginas: doc.numPages };
}

/** Tamanho da página em pontos (1/72 pol). */
export async function tamanhoDaPagina(doc: PDFDocumentProxy, numero: number): Promise<{ largura: number; altura: number }> {
  const p = await doc.getPage(numero);
  const v = p.getViewport({ scale: 1 });
  return { largura: v.width, altura: v.height };
}

export async function renderizarPagina(doc: PDFDocumentProxy, numero: number, dpi: number): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(numero);
  const viewport = page.getViewport({ scale: dpi / 72 });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("O navegador não conseguiu preparar a página.");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  return canvas;
}

function aplicarTarjas(canvas: HTMLCanvasElement, tarjas: Tarja[]) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#000";
  for (const t of tarjas) ctx.fillRect(Math.floor(t.caixa.x * canvas.width), Math.floor(t.caixa.y * canvas.height), Math.ceil(t.caixa.w * canvas.width), Math.ceil(t.caixa.h * canvas.height));
}

export type ResultadoPdf = { bytes: Uint8Array; tamanho: number; dpi: number; qualidade: number; acimaDoAlvo: boolean };

/**
 * Gera o PDF tratado: cada página vira uma imagem JPEG com as tarjas ativas desenhadas por cima. Tenta qualidades e
 * resoluções cada vez menores até caber em `alvoBytes`; se nenhuma couber, devolve a menor e avisa (`acimaDoAlvo`).
 */
export async function gerarPdfTratado(
  pdf: PdfAberto,
  tarjas: Tarja[],
  opcoes: { alvoBytes?: number; passos?: PassoCompressao[]; aoProgresso?: (texto: string) => void } = {}
): Promise<ResultadoPdf> {
  const alvo = opcoes.alvoBytes ?? ALVO_BYTES;
  const PASSOS = opcoes.passos ?? PASSOS_COMPRESSAO;
  const { jsPDF } = await import("jspdf");
  const ativas = tarjas.filter((t) => t.ativa);
  let menor: ResultadoPdf | null = null;

  // Cada passo refaz todas as páginas (o que demora). Em vez de tentar um por um, depois do primeiro resultado estima-se o tamanho dos
  // próximos (proporcional a dpi² × qualidade) e pula direto para o primeiro que deve caber.
  let i = 0;
  while (i < PASSOS.length) {
    const passo = PASSOS[i];
    let saida: InstanceType<typeof jsPDF> | null = null;
    for (let n = 1; n <= pdf.paginas; n++) {
      opcoes.aoProgresso?.(`Gerando página ${n} de ${pdf.paginas}${i > 0 ? " (reduzindo o tamanho)" : ""}…`);
      const { largura, altura } = await tamanhoDaPagina(pdf.doc, n);
      const canvas = await renderizarPagina(pdf.doc, n, passo.dpi);
      aplicarTarjas(canvas, ativas.filter((t) => t.pagina === n));
      const imagem = canvas.toDataURL("image/jpeg", passo.qualidade);
      const orient = largura > altura ? "landscape" : "portrait";
      if (!saida) saida = new jsPDF({ unit: "pt", format: [largura, altura], orientation: orient, compress: true });
      else saida.addPage([largura, altura], orient);
      saida.addImage(imagem, "JPEG", 0, 0, largura, altura, undefined, "FAST");
      canvas.width = 0;
      canvas.height = 0;
    }
    if (!saida) throw new Error("O PDF não tem páginas.");
    const bytes = new Uint8Array(saida.output("arraybuffer"));
    const r: ResultadoPdf = { bytes, tamanho: bytes.length, dpi: passo.dpi, qualidade: passo.qualidade, acimaDoAlvo: bytes.length > alvo };
    if (!menor || r.tamanho < menor.tamanho) menor = r;
    if (!r.acimaDoAlvo || i === PASSOS.length - 1) break;
    let proximo = PASSOS.length - 1;
    for (let k = i + 1; k < PASSOS.length; k++) {
      const estimado = r.tamanho * (PASSOS[k].dpi / passo.dpi) ** 2 * (PASSOS[k].qualidade / passo.qualidade);
      if (estimado <= alvo * 0.95) {
        proximo = k;
        break;
      }
    }
    i = proximo;
  }
  return menor as ResultadoPdf;
}
