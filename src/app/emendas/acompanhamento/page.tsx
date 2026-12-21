import { TituloNoCabecalho } from "@/components/modulo/titulo-no-cabecalho";
import { Suspense } from "react";

import { AreaTrabalhoAcompanhamento } from "@/components/emendas/area-trabalho-acompanhamento";
import { carregarAcompanhamento } from "@/lib/emendas/acompanhamento-dados";

export const dynamic = "force-dynamic";

/**
 * Parcerias de repasse que já foram encerradas no financeiro mas seguem com execução, monitoramento e prestação de contas em aberto.
 * Vale para qualquer exercício: as emendas de 2026 continuam aqui em 2027, sem se misturar com as emendas novas do ano.
 */
export default async function PaginaAcompanhamento() {
  const linhas = await carregarAcompanhamento();
  return (
    <div className="flex flex-col gap-1.5">
      <TituloNoCabecalho titulo="Acompanhamento das parcerias" />
      <Suspense>
        <AreaTrabalhoAcompanhamento linhas={linhas} />
      </Suspense>
    </div>
  );
}
