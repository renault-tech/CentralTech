import { NextResponse, type NextRequest } from "next/server";

import { obterUsuarioAtual } from "@/lib/auth/perfil";
import { tokenDeAcesso } from "@/lib/documentos/config";
import { baixar } from "@/lib/documentos/google";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

/** Abre o parecer jurídico único do exercício (fluxo a partir do Drive). Quem lê o exercício (qualquer pessoa com perfil no módulo) abre. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ ano: string }> }) {
  const { ano } = await params;
  if (!/^\d{4}$/.test(ano)) return new NextResponse("Exercício inválido", { status: 400 });
  const usuario = await obterUsuarioAtual();
  if (!usuario?.ativo) return new NextResponse("Entre na plataforma para abrir o documento.", { status: 401 });
  const emendas = await criarClienteEmendas();
  const { data: ex } = await emendas.from("exercicios").select("parecer_juridico_drive_id,parecer_juridico_nome,parecer_juridico_conta_email").eq("ano", Number(ano)).maybeSingle();
  if (!ex?.parecer_juridico_drive_id) return new NextResponse("Documento não encontrado.", { status: 404 });
  try {
    const { token, cfg } = await tokenDeAcesso();
    if (ex.parecer_juridico_conta_email && cfg.conta_email && ex.parecer_juridico_conta_email !== cfg.conta_email) {
      return new NextResponse(`Este arquivo está na conta anterior do Drive (${ex.parecer_juridico_conta_email}).`, { status: 409 });
    }
    const r = await baixar(token, ex.parecer_juridico_drive_id);
    return new NextResponse(r.body, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(ex.parecer_juridico_nome ?? "parecer-juridico.pdf")}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[documentos:parecer-juridico]", e);
    return new NextResponse("Não foi possível abrir o documento agora.", { status: 502 });
  }
}
