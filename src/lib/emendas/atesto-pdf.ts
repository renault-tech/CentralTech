import "server-only";

import { jsPDF } from "jspdf";

import { seguro } from "@/lib/emendas/pdf";
import { TIMBRADO_ADMINISTRACAO } from "@/lib/emendas/atesto-timbrado";
import type { ConteudoAtesto } from "@/lib/emendas/atesto";

/** Atesto em PDF no papel timbrado da Administração, pronto para assinatura (A4 retrato, só a fonte padrão do PDF). */

const ESQ = 30; // margem de 3 cm, como o papel timbrado
const LARG = 150;
const TOPO = 48; // abaixo do brasão
const FIM = 262; // acima da faixa azul do rodapé
const COLUNAS = [22, 22, 48, 34, 24];

export function gerarPdfAtesto(c: ConteudoAtesto): Uint8Array {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  let y = TOPO;

  const fundo = () => {
    doc.addImage(TIMBRADO_ADMINISTRACAO, "JPEG", 0, 0, 210, 297);
    doc.setTextColor(255, 255, 255).setFont("helvetica", "normal").setFontSize(8.5);
    doc.text(seguro("Endereço: Praça Santa Rita, 462, Centro - Cataguases-MG"), 105, 283, { align: "center" });
    doc.text(seguro("Telefone: (32) 3422-1066   E-mail: administracao@cataguases.mg.gov.br"), 105, 288, { align: "center" });
    doc.setTextColor(20, 20, 30);
  };
  const novaPagina = () => {
    doc.addPage();
    fundo();
    y = TOPO;
  };
  const garantir = (altura: number) => {
    if (y + altura > FIM) novaPagina();
  };

  fundo();
  doc.setFont("helvetica", "bold").setFontSize(13);
  const titulo = doc.splitTextToSize(seguro(c.titulo), LARG) as string[];
  doc.text(titulo, 105, y, { align: "center" });
  y += titulo.length * 6 + 6;

  doc.setFont("helvetica", "normal").setFontSize(11);
  const paragrafo = (texto: string) => {
    const linhas = doc.splitTextToSize(seguro(texto), LARG) as string[];
    garantir(linhas.length * 5.4 + 3);
    doc.text(seguro(texto), ESQ, y, { maxWidth: LARG, align: "justify" });
    y += linhas.length * 5.4 + 3;
  };

  paragrafo(c.abertura);

  // Tabela das notas fiscais
  doc.setFontSize(9);
  const celula = (texto: string, x: number, w: number, yy: number, negrito = false) => {
    doc.setFont("helvetica", negrito ? "bold" : "normal");
    const linhas = doc.splitTextToSize(seguro(texto), w - 3) as string[];
    doc.text(linhas, x + 1.5, yy + 4);
    return linhas.length * 4 + 3;
  };
  const linhaTabela = (cols: string[], negrito: boolean) => {
    let altura = 0;
    let x = ESQ;
    doc.setFontSize(9);
    cols.forEach((t, i) => {
      doc.setFont("helvetica", negrito ? "bold" : "normal");
      altura = Math.max(altura, (doc.splitTextToSize(seguro(t), COLUNAS[i] - 3) as string[]).length * 4 + 3);
      x += COLUNAS[i];
    });
    garantir(altura);
    if (negrito) {
      doc.setFillColor(232, 234, 244);
      doc.rect(ESQ, y, LARG, altura, "F");
    }
    x = ESQ;
    cols.forEach((t, i) => {
      doc.setDrawColor(150, 150, 170).rect(x, y, COLUNAS[i], altura);
      celula(t, x, COLUNAS[i], y, negrito);
      x += COLUNAS[i];
    });
    y += altura;
  };
  linhaTabela(c.tabela.cabecalho, true);
  for (const l of c.tabela.linhas) linhaTabela(l, false);
  y += 7;

  doc.setFont("helvetica", "bold").setFontSize(11);
  garantir(8);
  doc.text(seguro(c.total), ESQ, y);
  y += 8;
  doc.setFont("helvetica", "normal");
  for (const p of c.complementos) paragrafo(p);

  garantir(70);
  y += 4;
  doc.setFontSize(11);
  doc.text(seguro(c.local), ESQ, y);
  y += 30; // espaço para a assinatura e o carimbo
  doc.setDrawColor(40, 40, 60).line(65, y, 145, y);
  doc.setFont("helvetica", "bold").setFontSize(10.5);
  doc.text(seguro(c.cargo), 105, y + 5.5, { align: "center" });

  return new Uint8Array(doc.output("arraybuffer"));
}
