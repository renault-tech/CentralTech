import { NextResponse, type NextRequest } from "next/server";

import { tokenDeAcesso } from "@/lib/documentos/config";
import { baixar } from "@/lib/documentos/google";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

export const dynamic = "force-dynamic";

const LIMITE = 25 * 1024 * 1024;

/**
 * Entrega ao navegador o PDF de um passo do impedimento (1 = documento, 2 = pedido de parecer, 3 = parecer), para que a tela
 * leia o texto (com OCR, se digitalizado) e monte o ofício. Só o gestor; sob a RLS; arquivos antigos (por link) e da plataforma.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const imp = req.nextUrl.searchParams.get("i") ?? "";
  const n = Number(req.nextUrl.searchParams.get("n"));
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(imp) || ![1, 2, 3].includes(n)) return new NextResponse("Pedido inválido.", { status: 400 });
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return new NextResponse("Entre na plataforma.", { status: 401 });
  if (!ehGestor(ctx.perfil)) return new NextResponse("Só o gestor lê estes documentos.", { status: 403 });

  const db = await criarClienteEmendas();
  const chave = `imp_${imp.replace(/-/g, "")}${n === 1 ? "" : `_p${n}`}`;
  const { data: d } = await db.from("documentos_drive").select("drive_file_id,no_app").eq("emenda_id", id).eq("tipo", "impedimento").eq("item_chave", chave).is("substituido_em", null).maybeSingle();
  if (!d?.drive_file_id) return new NextResponse("Documento não anexado.", { status: 404 });

  try {
    let r: Response;
    if (d.no_app) r = await baixar((await tokenDeAcesso()).token, d.drive_file_id as string);
    else {
      r = await fetch(`https://drive.google.com/uc?export=download&id=${encodeURIComponent(d.drive_file_id as string)}`, { cache: "no-store", redirect: "follow" });
      if (!r.ok || !(r.headers.get("content-type") ?? "").includes("pdf")) return new NextResponse("Arquivo indisponível.", { status: 502 });
    }
    const bytes = await r.arrayBuffer();
    if (bytes.byteLength > LIMITE) return new NextResponse("Arquivo grande demais.", { status: 413 });
    return new NextResponse(bytes, { headers: { "Content-Type": "application/pdf", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch (e) {
    console.error("[impedimento-doc]", e);
    return new NextResponse("Não foi possível abrir o documento agora.", { status: 502 });
  }
}
