import { NextResponse, type NextRequest } from "next/server";

import { filtrosDaUrl } from "@/components/auditoria/painel-auditoria";
import { exigirAdminHub } from "@/lib/auth/exigir-admin";
import { tabelaDeAuditoria, textoDosFiltros } from "@/lib/auditoria/relatorio";
import { LIMITE_EXPORTACAO, listarAuditoria, listarPessoasAuditoria } from "@/lib/dados/auditoria";
import { montarPdfTabelas } from "@/lib/emendas/pdf";
import { tabelaParaCsv } from "@/lib/frotas/relatorios";
import { tabelasParaXlsx } from "@/lib/frotas/xlsx-saida";

export const dynamic = "force-dynamic";

/**
 * Relatório do histórico de alterações da plataforma: `?formato=xlsx|pdf|csv` mais os mesmos filtros da tela
 * (módulo, ação, pessoa, origem, tabela, de, até). Só o administrador da Central; sem o limite de 300 da tela
 * (até {@link LIMITE_EXPORTACAO} alterações mais recentes dentro dos filtros).
 */
export async function GET(request: NextRequest) {
  try {
    await exigirAdminHub();
  } catch {
    return NextResponse.json({ erro: "Acesso restrito a administradores." }, { status: 403 });
  }
  const q = request.nextUrl.searchParams;
  const formato = q.get("formato") ?? "xlsx";
  if (!["xlsx", "pdf", "csv"].includes(formato)) return NextResponse.json({ erro: "Formato inválido." }, { status: 400 });

  const f = filtrosDaUrl(Object.fromEntries(q.entries()));
  const [{ registros }, pessoas] = await Promise.all([listarAuditoria(f, LIMITE_EXPORTACAO), listarPessoasAuditoria()]);
  const tabela = tabelaDeAuditoria(registros);
  const filtros = textoDosFiltros(f, pessoas.find((p) => p.id === f.usuario)?.nome);
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const nome = (ext: string) => `historico-de-alteracoes-${f.modulo ?? "todos"}-${hoje}.${ext}`;
  const cab = { "Cache-Control": "private, no-store" };

  if (formato === "csv") {
    return new NextResponse(tabelaParaCsv(tabela), { headers: { ...cab, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${nome("csv")}"` } });
  }
  if (formato === "pdf") {
    const pdf = montarPdfTabelas({
      titulo: "Histórico de alterações",
      subtitulo: `${filtros} · ${registros.length} ${registros.length === 1 ? "alteração" : "alterações"}`,
      tabelas: [tabela],
      rodape: "Central Cataguases - Auditoria",
    });
    return new NextResponse(pdf as unknown as BodyInit, { headers: { ...cab, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${nome("pdf")}"` } });
  }
  const xlsx = await tabelasParaXlsx({
    criador: "Central Cataguases · Auditoria",
    tabelas: [tabela, { titulo: "Filtros aplicados", aba: "Filtros", colunas: ["Filtro", "Valor"], monetarias: [], linhas: [["Filtros", filtros], ["Alterações no arquivo", registros.length], ["Gerado em", hoje]] }],
  });
  return new NextResponse(xlsx as unknown as BodyInit, {
    headers: { ...cab, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${nome("xlsx")}"` },
  });
}
