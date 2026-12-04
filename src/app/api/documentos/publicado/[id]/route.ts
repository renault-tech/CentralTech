import { NextResponse, type NextRequest } from "next/server";

import { obterUsuarioAtual } from "@/lib/auth/perfil";
import { servirPublicado } from "@/lib/documentos/servir-publicado";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

/** Cópia publicada de uma emenda, para quem está na plataforma. A RLS de `documentos_drive` decide quem a enxerga. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Documento inválido", { status: 400 });
  const usuario = await obterUsuarioAtual();
  if (!usuario?.ativo) return new NextResponse("Entre na plataforma para abrir o documento.", { status: 401 });
  const emendas = await criarClienteEmendas();
  const { data: doc } = await emendas.from("documentos_drive").select("drive_file_id,titulo,no_app").eq("id", id).maybeSingle();
  if (!doc || !doc.no_app) return new NextResponse("Documento não encontrado.", { status: 404 });
  return servirPublicado(doc.drive_file_id, doc.titulo);
}
