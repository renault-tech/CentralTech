import "server-only";

import { jsPDF } from "jspdf";

import { seguro } from "@/lib/emendas/pdf";
import { numerarPaginas } from "@/lib/emendas/pdf-paginas";
import { FIM_TIMBRADO, TOPO_TIMBRADO, fundoTimbrado } from "@/lib/emendas/timbrado-pdf";
import type { ConteudoOficio } from "@/lib/emendas/oficio-impedimento";

/**
 * Ofício em PDF no papel timbrado da Administração (A4 retrato, letra 11). Se o texto passar de uma página, o último parágrafo
 * viaja junto com o fecho e a assinatura (a assinatura nunca fica sozinha) e as páginas são numeradas ("Página 1 de 2").
 */
type Disposicao = { esq: number; larg: number; linha: number; entre: number; assinatura: number };
const NORMAL: Disposicao = { esq: 30, larg: 150, linha: 5.4, entre: 3, assinatura: 26 };
const COMPACTO: Disposicao = { esq: 22, larg: 166, linha: 5.1, entre: 2.2, assinatura: 20 };

export function gerarPdfOficio(c: ConteudoOficio): Uint8Array {
  // Mesma letra nas duas disposições; a compacta (margem de 2,2 cm) só entra se evitar uma página a mais.
  const padrao = desenhar(c, NORMAL);
  if (padrao.paginas === 1) return padrao.bytes;
  const compacto = desenhar(c, COMPACTO);
  return compacto.paginas < padrao.paginas ? compacto.bytes : padrao.bytes;
}

function desenhar(c: ConteudoOficio, d: Disposicao): { bytes: Uint8Array; paginas: number } {
  const ESQ = d.esq;
  const LARG = d.larg;
  const LINHA = d.linha;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = TOPO_TIMBRADO;
  fundoTimbrado(doc);
  const nova = () => {
    doc.addPage();
    fundoTimbrado(doc);
    y = TOPO_TIMBRADO;
  };
  const garantir = (h: number) => {
    if (y + h > FIM_TIMBRADO) nova();
  };
  const linhasDe = (t: string, w = LARG) => doc.splitTextToSize(seguro(t), w) as string[];

  doc.setFont("helvetica", "bold").setFontSize(12);
  const tit = linhasDe(c.titulo);
  doc.text(tit, ESQ, y);
  y += tit.length * 5.8 + 3;
  doc.setFont("helvetica", "normal").setFontSize(11);
  doc.text(seguro(c.data), 210 - ESQ, y, { align: "right" });
  y += 9;

  for (const l of c.destinatario) {
    doc.text(seguro(l), ESQ, y);
    y += LINHA;
  }
  y += 3;
  doc.setFont("helvetica", "bold");
  const ass = linhasDe(c.assunto);
  garantir(ass.length * LINHA + 4);
  doc.text(ass, ESQ, y);
  y += ass.length * LINHA + 4;
  doc.setFont("helvetica", "normal");

  const paragrafo = (t: string) => {
    const ls = linhasDe(t);
    garantir(ls.length * LINHA + d.entre);
    doc.text(seguro(t), ESQ, y, { maxWidth: LARG, align: "justify" });
    y += ls.length * LINHA + d.entre;
  };
  paragrafo(c.abertura);

  // Dados da emenda: rótulo em negrito e valor ao lado
  for (const [rotulo, valor] of c.dados) {
    const ls = linhasDe(valor, LARG - 30);
    garantir(ls.length * LINHA + 1);
    doc.setFont("helvetica", "bold").text(seguro(`${rotulo}:`), ESQ + 4, y);
    doc.setFont("helvetica", "normal").text(ls, ESQ + 34, y);
    y += ls.length * LINHA + 1;
  }
  y += 3;

  const antes = c.paragrafos.slice(0, -1);
  const ultimo = c.paragrafos[c.paragrafos.length - 1];
  for (const p of antes) paragrafo(p);
  const hUltimo = ultimo ? linhasDe(ultimo).length * LINHA + d.entre : 0;
  // último parágrafo + fecho + assinatura ficam juntos
  garantir(hUltimo + 8 + d.assinatura + 14);
  if (ultimo) paragrafo(ultimo);
  y += 4;
  doc.text(seguro(c.fechamento), ESQ, y);
  y += d.assinatura;
  doc.setDrawColor(40, 40, 60).line(65, y, 145, y);
  doc.setFont("helvetica", "bold").setFontSize(10.5);
  const cargo = linhasDe(c.cargo, 100);
  doc.text(cargo, 105, y + 5.5, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text(seguro(c.setor), 105, y + 5.5 + cargo.length * 4.6, { align: "center" });

  numerarPaginas(doc, { x: 210 - ESQ, y: 276 });
  return { bytes: new Uint8Array(doc.output("arraybuffer")), paginas: doc.getNumberOfPages() };
}
