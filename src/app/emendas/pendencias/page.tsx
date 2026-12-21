import { TituloNoCabecalho } from "@/components/modulo/titulo-no-cabecalho";
import { Suspense } from "react";

import { ListaPendencias } from "@/components/emendas/lista-pendencias";
import { Vazio } from "@/components/emendas/ui";
import { carregarPendencias } from "@/lib/emendas/pendencias-dados";

export const dynamic = "force-dynamic";

export default async function PaginaPendencias({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { ano } = await searchParams;
  const dados = await carregarPendencias(ano);
  if (!dados) return <Vazio>Nenhum exercício cadastrado ainda.</Vazio>;
  const { exercicio, linhas, docs, emendas, secretarias, vereadores } = dados;

  return (
    <div className="flex flex-col gap-1.5">
      <TituloNoCabecalho titulo={`Pendências de ${exercicio.ano}`} />
      <Suspense>
        <ListaPendencias linhas={linhas} docs={docs} emendas={emendas} secretarias={secretarias} vereadores={vereadores} ano={exercicio.ano} />
      </Suspense>
    </div>
  );
}
