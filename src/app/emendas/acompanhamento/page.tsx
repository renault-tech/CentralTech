import { Suspense } from "react";
import { Hourglass } from "lucide-react";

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
    <div className="flex flex-col gap-4">
      <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-cataguases-marinho">
        <Hourglass className="h-6 w-6 text-[color:var(--modulo-tinta)]" aria-hidden /> Acompanhamento das parcerias
      </h1>
      <Suspense>
        <AreaTrabalhoAcompanhamento linhas={linhas} />
      </Suspense>
    </div>
  );
}
