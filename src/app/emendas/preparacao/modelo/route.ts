import { NextResponse, type NextRequest } from "next/server";

import { carregarPreparacao } from "@/lib/emendas/ciclo/carregar";
import { NOME_RESULTADO } from "@/lib/emendas/ciclo/cruzamento";
import { marcaDaPlanilha } from "@/lib/emendas/ciclo/planilha-em-uso";
import { NOME_AREA } from "@/lib/emendas/ciclo/prazos";
import { NOME_GRAVIDADE_PRE } from "@/lib/emendas/ciclo/pre-avaliacao";
import { obterContextoEmendas, resolverExercicio } from "@/lib/emendas/dados";

export const dynamic = "force-dynamic";

const COR = { alta: "FFFDE2E1", media: "FFFEF3C7", baixa: "FFEFF6FF" } as const;

/**
 * Planilha para a Prefeitura completar e devolver: as mesmas colunas que a Câmara usa (a plataforma relê por elas), com os
 * apontamentos e as avaliações das áreas, e as colunas Impedimento e Justificativa para preencher.
 */
export async function GET(req: NextRequest) {
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return new NextResponse("Entre na plataforma para baixar a planilha.", { status: 401 });
  const { exercicio } = await resolverExercicio(req.nextUrl.searchParams.get("ano"));
  const p = exercicio && (await carregarPreparacao(exercicio));
  if (!p) return new NextResponse("Não há planilha da Câmara neste exercício.", { status: 404 });

  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Central";
  wb.created = new Date();
  // Diz de qual planilha da Câmara esta saiu: se a Câmara mandar outra no meio do caminho, o envio desta é recusado.
  wb.keywords = marcaDaPlanilha(p.camara.id);
  const ws = wb.addWorksheet(`Devolutiva ${exercicio.ano}`, { views: [{ state: "frozen", ySplit: 1, xSplit: 1 }] });
  const colunas: [string, number][] = [
    ["Emenda", 9], ["ID", 6], ["Vereador", 26], ["Descrição", 60], ["Valor", 15], ["Destinação", 30], ["Dotação a acrescentar", 34], ["Nova dotação", 26], ["Secretaria", 26], ["Saúde", 8],
    ["Impedimento", 13], ["Justificativa", 50], ["Apontamentos da plataforma", 60], ["Avaliação das áreas", 50],
  ];
  ws.columns = colunas.map(([header, width]) => ({ header, width }));
  const porNumero = new Map(p.linhas.map((l) => [l.numero, l]));
  const usadas = p.cruzamento.linhas.filter((l) => l.situacao !== "retirada");
  for (const c of usadas) {
    const f = c.final;
    const l = porNumero.get(c.numero);
    const row = ws.addRow([
      f.numero, f.numero_vereador, `${String(f.vereador_numero).padStart(2, "0")} - ${f.vereador_nome}`, f.descricao, f.valor, f.beneficiario, f.dotacao_texto ?? "", f.ficha ?? "", `${f.unidade_codigo} - ${f.unidade_nome}`, f.saude ? "Sim" : "Não",
      c.impedimento ? "Sim" : "", c.impedimento ?? "",
      (l?.apontamentos ?? []).map((a) => `${NOME_GRAVIDADE_PRE[a.gravidade]}: ${a.titulo}. ${a.detalhe}`).join("\n"),
      (l?.avaliacoes ?? []).map((a) => `${NOME_AREA[a.area]}: ${NOME_RESULTADO[a.resultado]}${a.texto ? `. ${a.texto}` : ""}`).join("\n"),
    ]);
    row.alignment = { vertical: "top", wrapText: true };
    if (l?.pior) row.getCell(13).fill = { type: "pattern", pattern: "solid", fgColor: { argb: COR[l.pior] } };
    row.getCell(11).dataValidation = { type: "list", allowBlank: true, formulae: ['"Sim,Não"'] };
    for (const n of [11, 12]) row.getCell(n).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5F3FF" } };
  }
  ws.getColumn(5).numFmt = '"R$" #,##0.00';
  const cab = ws.getRow(1);
  cab.font = { bold: true, color: { argb: "FFFFFFFF" } };
  cab.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0C1D33" } };
  cab.alignment = { vertical: "middle", wrapText: true };
  cab.height = 30;
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: colunas.length } };

  return new NextResponse((await wb.xlsx.writeBuffer()) as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="devolutiva-emendas-${exercicio.ano}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
