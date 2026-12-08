import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { AnaliseDocumento } from "@/components/emendas/analise-documento";
import { permissoesDocumentos } from "@/lib/documentos/permissoes";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { ROTULO_DRIVE, TIPOS_DRIVE_PUBLICOS } from "@/lib/emendas/documentos-drive";
import { ehGestor } from "@/lib/emendas/regras";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";

export const dynamic = "force-dynamic";

/** Tratamento (tarja e compressão) e publicação de um documento enviado pela secretaria. Só gestor com a permissão de analisar. */
export default async function PaginaAnalisar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok" || !ehGestor(ctx.perfil)) redirect("/emendas/aprovacoes");
  const perms = await permissoesDocumentos(ctx.usuario.id, ctx.perfil);
  if (!perms.analisar) redirect("/emendas/aprovacoes");

  const emendas = await criarClienteEmendas();
  const { data: env } = await emendas.from("documentos_enviados").select("id,emenda_id,tipo,pasta,status,nome").eq("id", id).maybeSingle();
  if (!env || env.pasta !== "originais" || env.status !== "aguardando" || !(TIPOS_DRIVE_PUBLICOS as readonly string[]).includes(env.tipo)) redirect("/emendas/aprovacoes");
  const [{ data: emenda }, { data: atuais }] = await Promise.all([
    emendas.from("v_emendas").select("numero").eq("id", env.emenda_id).maybeSingle(),
    emendas.from("documentos_drive").select("id,titulo").eq("emenda_id", env.emenda_id).eq("tipo", env.tipo).eq("publico", true).is("substituido_em", null).order("titulo"),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link href="/emendas/aprovacoes" className="text-xs font-medium text-[#5B3FA8] hover:underline">
          ← Aprovações
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-cataguases-marinho">
          Tratar e publicar · {ROTULO_DRIVE[env.tipo]} · emenda nº {emenda?.numero ?? "—"}
        </h1>
        <p className="mt-0.5 break-all text-xs text-slate-500" title={env.nome}>
          Arquivo enviado: {env.nome}
        </p>
      </div>
      <AnaliseDocumento
        envioId={env.id}
        rotuloTipo={ROTULO_DRIVE[env.tipo]}
        emendaNumero={emenda?.numero ?? 0}
        extrato={env.tipo === "extrato"}
        nomeArquivo={env.nome}
        existentes={(atuais ?? []).map((d) => ({ id: d.id, titulo: d.titulo }))}
        podeSubstituir={ctx.usuario.admin_hub}
        voltarHref="/emendas/aprovacoes"
      />
    </div>
  );
}
