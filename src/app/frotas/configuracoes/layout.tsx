import { redirect } from "next/navigation";

import { GradeConfiguracoes } from "@/components/layout/menu-configuracoes";
import { TituloConfiguracoes } from "@/components/layout/titulo-configuracoes";
import { obterContextoFrotas } from "@/lib/frotas/dados";

export const dynamic = "force-dynamic";

/** Configurações do módulo: mesmo desenho das outras áreas (cabeçalho, faixa de abas e índice de cards). Só o Setor de Frotas. */
export default async function LayoutConfiguracoesFrotas({ children }: { children: React.ReactNode }) {
  const ctx = await obterContextoFrotas();
  if (ctx.situacao !== "ok" || !ctx.gestor) redirect("/frotas?aviso=restrito");

  return (
    <div className="flex flex-col gap-3">
      <TituloConfiguracoes area="frotas" />
      <GradeConfiguracoes area="frotas">{children}</GradeConfiguracoes>
    </div>
  );
}
