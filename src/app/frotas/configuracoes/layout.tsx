import { redirect } from "next/navigation";

import { GradeConfiguracoes, MenuConfiguracoes } from "@/components/layout/menu-configuracoes";
import { CabecalhoPagina } from "@/components/layout/cabecalho-pagina";
import { obterContextoFrotas } from "@/lib/frotas/dados";

export const dynamic = "force-dynamic";

/** Configurações do módulo: mesmo desenho das outras áreas (cabeçalho, faixa de abas e índice de cards). Só o Setor de Frotas. */
export default async function LayoutConfiguracoesFrotas({ children }: { children: React.ReactNode }) {
  const ctx = await obterContextoFrotas();
  if (ctx.situacao !== "ok" || !ctx.gestor) redirect("/frotas");


  return (
    <div className="flex flex-col gap-5">
      <CabecalhoPagina titulo="Configurações de Frotas" />
      <GradeConfiguracoes menu={<MenuConfiguracoes area="frotas" />}>{children}</GradeConfiguracoes>
    </div>
  );
}
