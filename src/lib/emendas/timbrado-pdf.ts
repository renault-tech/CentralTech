import "server-only";

import type { jsPDF } from "jspdf";

import { TIMBRADO_ADMINISTRACAO } from "@/lib/emendas/atesto-timbrado";
import { seguro } from "@/lib/emendas/pdf";

/** Papel timbrado da Secretaria de Administração (A4 retrato): área útil entre o brasão e a faixa azul do rodapé. */
export const TOPO_TIMBRADO = 48;
export const FIM_TIMBRADO = 262;

export function fundoTimbrado(doc: jsPDF): void {
  doc.addImage(TIMBRADO_ADMINISTRACAO, "JPEG", 0, 0, 210, 297);
  doc.setTextColor(255, 255, 255).setFont("helvetica", "normal").setFontSize(8.5);
  doc.text(seguro("Endereço: Praça Santa Rita, 462, Centro - Cataguases-MG"), 105, 283, { align: "center" });
  doc.text(seguro("Telefone: (32) 3422-1066   E-mail: administracao@cataguases.mg.gov.br"), 105, 288, { align: "center" });
  doc.setTextColor(20, 20, 30);
}
