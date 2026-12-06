import type { jsPDF } from "jspdf";

/**
 * Numeração discreta de páginas ("Página 2 de 3") no canto inferior direito. Rodar depois que o documento terminou
 * (só então se sabe o total). Serve a todo PDF oficial gerado pela plataforma (atesto, ofícios…).
 */
export function numerarPaginas(doc: jsPDF, opcoes: { x: number; y: number; cor?: [number, number, number] }): void {
  const total = doc.getNumberOfPages();
  const cor = opcoes.cor ?? [110, 110, 125];
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(cor[0], cor[1], cor[2]);
    doc.text(`Página ${p} de ${total}`, opcoes.x, opcoes.y, { align: "right" });
  }
}
