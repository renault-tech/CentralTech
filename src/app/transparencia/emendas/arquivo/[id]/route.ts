import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { servirPublicado } from "@/lib/documentos/servir-publicado";
import { TIPOS_DRIVE_PUBLICOS } from "@/lib/emendas/documentos-drive";
import { anosDoPortal } from "@/lib/emendas/portal";
import { excedeuLimite, ipDoCliente } from "@/lib/seguranca/limite-requisicoes";
import { criarClienteAdminBruto } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Documento público guardado pela plataforma (termo, plano, extrato… tarjados), SEM login. Só entrega linha marcada como
 * pública e criada pelo app, de tipo liberado por lei, de emenda não cancelada e de exercício já publicado no portal.
 * O arquivo não tem link público no Google: passa sempre por aqui.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return NextResponse.json({ erro: "Documento inválido." }, { status: 404 });
  if (await excedeuLimite("portal-arquivo", await ipDoCliente(), 60, 60)) return NextResponse.json({ erro: "Muitas requisições." }, { status: 429 });

  const db = criarClienteAdminBruto().schema("emendas");
  const { data: doc } = await db.from("documentos_drive").select("tipo,titulo,drive_file_id,emenda_id,publico,no_app,substituido_em").eq("id", id).maybeSingle();
  if (!doc || doc.substituido_em || !doc.publico || !doc.no_app || !(TIPOS_DRIVE_PUBLICOS as readonly string[]).includes(doc.tipo as string)) return NextResponse.json({ erro: "Documento não encontrado." }, { status: 404 });
  const { data: emenda } = await db.from("emendas").select("situacao,ano").eq("id", doc.emenda_id as string).maybeSingle();
  const publicados = emenda ? await anosDoPortal() : [];
  if (!emenda || emenda.situacao === "cancelada" || !publicados.includes(emenda.ano as number)) return NextResponse.json({ erro: "Documento não encontrado." }, { status: 404 });
  return servirPublicado(doc.drive_file_id as string, doc.titulo as string);
}
