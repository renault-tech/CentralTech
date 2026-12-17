import "server-only";

import { jsPDF } from "jspdf";

import { seguro } from "@/lib/emendas/pdf";
import { FIM_TIMBRADO, TOPO_TIMBRADO, fundoTimbrado } from "@/lib/emendas/timbrado-pdf";
import type { ConteudoOficioCamara } from "@/lib/emendas/oficio-camara";

/**
 * Ofício final do impedimento em PDF, no papel timbrado da Secretaria de Administração (A4 retrato, letra 11). O bloco de
 * ciência do vereador fica sempre inteiro na mesma página; se o texto crescer e passar de uma página, usa margens menores
 * antes de abrir outra.
 */
type Disposicao = { esq: number; larg: number; linha: number; entre: number; assinatura: number };
const NORMAL: Disposicao = { esq: 30, larg: 150, linha: 5.2, entre: 2.6, assinatura: 18 };
const COMPACTO: Disposicao = { esq: 22, larg: 166, linha: 5.0, entre: 2.2, assinatura: 14 };

export function gerarPdfOficioCamara(c: ConteudoOficioCamara): Uint8Array {
  const padrao = desenhar(c, NORMAL);
  if (padrao.paginas === 1) return padrao.bytes;
  const compacto = desenhar(c, COMPACTO);
  return compacto.paginas < padrao.paginas ? compacto.bytes : padrao.bytes;
}

function desenhar(c: ConteudoOficioCamara, d: Disposicao): { bytes: Uint8Array; paginas: number } {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = TOPO_TIMBRADO;
  fundoTimbrado(doc);
  const garantir = (h: number) => {
    if (y + h > FIM_TIMBRADO) {
      doc.addPage();
      fundoTimbrado(doc);
      y = TOPO_TIMBRADO;
    }
  };
  const linhasDe = (t: string, w = d.larg) => doc.splitTextToSize(seguro(t), w) as string[];
  const centro = 105;

  doc.setFont("helvetica", "bold").setFontSize(11);
  doc.text(seguro(`Ofício nº ${c.numero}`), d.esq, y);
  y += d.linha;
  doc.setFont("helvetica", "normal");
  doc.text(seguro(c.data), d.esq, y);
  y += d.linha + 5;

  for (const l of c.destinatario) {
    doc.text(seguro(l), d.esq, y);
    y += d.linha;
  }
  y += 4;
  doc.setFont("helvetica", "bold");
  const ass = linhasDe(c.assunto);
  doc.text(ass, d.esq, y);
  y += ass.length * d.linha + 4;
  doc.setFont("helvetica", "normal");

  for (const p of c.paragrafos) {
    const ls = linhasDe(p);
    garantir(ls.length * d.linha + d.entre);
    doc.text(seguro(p), d.esq, y, { maxWidth: d.larg, align: "justify" });
    y += ls.length * d.linha + d.entre;
  }

  // fecho + assinatura + ciência do vereador ficam juntos
  const m = c.manifestacao;
  const altManifest = 6 + 2 * d.linha + 8 + 16 + 10;
  garantir(d.linha + 4 + d.assinatura + 12 + 10 + altManifest);
  y += 2;
  doc.text(seguro(c.fechamento), d.esq, y);
  y += d.assinatura;
  doc.setDrawColor(40, 40, 60).setLineWidth(0.2).line(65, y, 145, y);
  doc.setFont("helvetica", "bold").setFontSize(10.5);
  doc.text(seguro(c.assinatura.nome), centro, y + 5, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text(seguro(c.assinatura.cargo), centro, y + 9.5, { align: "center" });
  y += 17;

  doc.setDrawColor(40, 40, 60).setLineWidth(0.3).line(d.esq, y, 210 - d.esq, y);
  y += 6;
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold").text(seguro(m.titulo), d.esq, y);
  y += d.linha + 1;

  // "( )  Aceito e de acordo com o ..." com a opção em negrito, quebrando linha à mão
  const palavras: { t: string; b: boolean }[] = [
    { t: "(   )", b: false },
    ...m.opcao.split(" ").map((t) => ({ t, b: true })),
    ...m.texto.split(" ").filter(Boolean).map((t) => ({ t, b: false })),
  ];
  let x = d.esq;
  const espaco = doc.getTextWidth(" ") + 0.6;
  for (const w of palavras) {
    doc.setFont("helvetica", w.b ? "bold" : "normal");
    const larg = doc.getTextWidth(seguro(w.t));
    if (x + larg > d.esq + d.larg && x > d.esq) {
      x = d.esq;
      y += d.linha;
    }
    doc.text(seguro(w.t), x, y);
    x += larg + espaco + (w.t === "(   )" ? 1.5 : 0);
  }
  y += d.linha + 6;
  doc.setFont("helvetica", "normal");
  doc.text(seguro(m.data), d.esq, y);
  y += 15;
  doc.setDrawColor(40, 40, 60).setLineWidth(0.2).line(65, y, 145, y);
  doc.setFont("helvetica", "bold").setFontSize(10.5);
  doc.text(seguro(m.vereador), centro, y + 5, { align: "center" });

  return { bytes: new Uint8Array(doc.output("arraybuffer")), paginas: doc.getNumberOfPages() };
}
