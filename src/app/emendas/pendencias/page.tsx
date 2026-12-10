import Link from "next/link";
import { Plus } from "lucide-react";
import { Suspense } from "react";

import { ListaPendencias } from "@/components/emendas/lista-pendencias";
import { Vazio } from "@/components/emendas/ui";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { ehGestor } from "@/lib/emendas/regras";
import { carregarPendencias } from "@/lib/emendas/pendencias-dados";

export const dynamic = "force-dynamic";

export default async function PaginaPendencias({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { ano } = await searchParams;
  const [dados, ctx] = await Promise.all([carregarPendencias(ano), obterContextoEmendas()]);
  const gestor = ctx.situacao === "ok" && ehGestor(ctx.perfil);
  if (!dados) return <Vazio>Nenhum exercício cadastrado ainda.</Vazio>;
  const { exercicio, linhas, docs, emendas, secretarias } = dados;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-cataguases-marinho">Pendências de {exercicio.ano}</h1>
        </div>
        {gestor && (
          <Link href="/emendas/nova" className="inline-flex h-7 items-center gap-1 rounded-lg bg-[color:var(--modulo-texto)] px-2 text-[0.6875rem] font-semibold text-white no-underline transition-colors hover:opacity-90 print:hidden">
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Nova emenda
          </Link>
        )}
      </div>
      <Suspense>
        <ListaPendencias linhas={linhas} docs={docs} emendas={emendas} secretarias={secretarias} ano={exercicio.ano} />
      </Suspense>
    </div>
  );
}
