import { NextResponse, type NextRequest } from "next/server";

import { obterUsuarioAtual } from "@/lib/auth/perfil";
import { tokenDeAcesso } from "@/lib/documentos/config";
import { baixar } from "@/lib/documentos/google";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

const TABELA = { norma: "normas", entendimento: "entendimentos" } as const;

/** Abre a lei ou o parecer anexado à preparação do exercício. A RLS decide: só quem tem perfil no módulo lê a linha. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ alvo: string; id: string }> }) {
  const { alvo, id } = await params;
  if ((alvo !== "norma" && alvo !== "entendimento") || !/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Documento inválido.", { status: 400 });
  const usuario = await obterUsuarioAtual();
  if (!usuario?.ativo) return new NextResponse("Entre na plataforma para abrir o documento.", { status: 401 });
  const db = await criarClienteEmendas();
  const { data } = await db.from(TABELA[alvo]).select("drive_file_id,arquivo_nome,conta_email").eq("id", id).maybeSingle();
  if (!data?.drive_file_id) return new NextResponse("Documento não encontrado.", { status: 404 });
  try {
    const { token, cfg } = await tokenDeAcesso();
    if (data.conta_email && cfg.conta_email && data.conta_email !== cfg.conta_email) return new NextResponse(`Este arquivo está na conta anterior do Drive (${data.conta_email}).`, { status: 409 });
    const r = await baixar(token, data.drive_file_id);
    return new NextResponse(r.body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(data.arquivo_nome ?? "documento.pdf")}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[documentos:ciclo]", e);
    return new NextResponse("Não foi possível abrir o documento agora.", { status: 502 });
  }
}
