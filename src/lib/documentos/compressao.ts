import type { PassoCompressao } from "@/lib/documentos/tarja";

/**
 * Compressão dos PDFs de habilitação (documentos internos, sem tarja) antes de irem para o Drive: o objetivo é gastar pouco espaço
 * da conta do Google sem perder a leitura. Puro e testado; o trabalho com páginas fica em `compressao-cliente.ts` (navegador).
 */
export const ALVO_HABILITACAO_BYTES = 5 * 1024 * 1024;

/** Maior arquivo que se tenta comprimir no navegador (acima disso a memória da aba não aguenta). */
export const MAX_ORIGINAL_BYTES = 60 * 1024 * 1024;

/** Do mais nítido ao menor: o primeiro que couber em 5 MB é o escolhido (começa acima do padrão do app, que mira 3 MB). */
export const PASSOS_HABILITACAO: PassoCompressao[] = [
  { dpi: 200, qualidade: 0.82 },
  { dpi: 170, qualidade: 0.78 },
  { dpi: 150, qualidade: 0.75 },
  { dpi: 130, qualidade: 0.68 },
  { dpi: 110, qualidade: 0.6 },
  { dpi: 96, qualidade: 0.5 },
];

/** Só se comprime o que passa do alvo: arquivo que já cabe sobe como está (e mantém o texto selecionável). */
export function precisaComprimir(tamanhoBytes: number): boolean {
  return tamanhoBytes > ALVO_HABILITACAO_BYTES;
}

export type DecisaoCompressao = { usar: "original" | "comprimido"; economia: number };

/** Usa o comprimido só se for MENOR que o original; a economia vem em bytes. */
export function escolherResultado(original: number, comprimido: number | null): DecisaoCompressao {
  if (comprimido === null || comprimido >= original) return { usar: "original", economia: 0 };
  return { usar: "comprimido", economia: original - comprimido };
}

export function formatarMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/** Página com texto de verdade (PDF digital), não imagem escaneada. */
export function pdfTemTexto(itensPorPagina: number[]): boolean {
  if (itensPorPagina.length === 0) return false;
  return itensPorPagina.filter((n) => n >= 20).length >= Math.ceil(itensPorPagina.length / 2);
}
