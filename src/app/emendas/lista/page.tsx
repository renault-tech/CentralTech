import { Suspense } from "react";

import { AreaTrabalhoEmendas } from "@/components/emendas/area-trabalho-emendas";
import { Vazio } from "@/components/emendas/ui";
import { medir } from "@/lib/emendas/tempo";
import { calcularEmendasDoExercicio } from "@/lib/emendas/calculos";
import { contarNotasPorEmenda } from "@/lib/emendas/anotacoes-dados";
import { resumoDaLinha, type ResumoLinha } from "@/lib/emendas/resumo";
import { listarEmendasEmCache, obterContextoEmendas, resolverExercicio } from "@/lib/emendas/dados";
import { lerPreferenciaExportacao } from "@/lib/emendas/preferencias-exportacao-dados";
import { ehGestor } from "@/lib/emendas/regras";

export const dynamic = "force-dynamic";

export default async function PaginaListaEmendas({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { ano } = await searchParams;
  // Contexto e notas não dependem do exercício: começam junto com ele.
  const promessaCtx = obterContextoEmendas();
  const promessaNotas = contarNotasPorEmenda().catch(() => ({}));
  const promessaPref = lerPreferenciaExportacao();
  const { exercicio } = await medir("lista:exercicio", () => resolverExercicio(ano));
  if (!exercicio) return <Vazio>Nenhum exercício cadastrado ainda.</Vazio>;

  const [emendas, ctx, notasPorEmenda] = await medir("lista:emendas", () => Promise.all([listarEmendasEmCache(exercicio.ano), promessaCtx, promessaNotas]));

  const calculos = await medir("lista:calculos", () => calcularEmendasDoExercicio(emendas, exercicio));
  const resumos: Record<string, ResumoLinha> = {};
  for (const [id, c] of calculos) resumos[id] = resumoDaLinha(c);

  return (
    <Suspense>
      <AreaTrabalhoEmendas
        emendas={emendas}
        resumos={resumos}
        ano={exercicio.ano}
        podeCriar={ctx.situacao === "ok" && ehGestor(ctx.perfil)}
        notasPorEmenda={notasPorEmenda}
        preferenciaExportacao={await promessaPref}
      />
    </Suspense>
  );
}
