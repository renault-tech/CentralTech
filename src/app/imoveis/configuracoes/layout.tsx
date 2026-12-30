import { redirect } from "next/navigation";

import { GradeConfiguracoes } from "@/components/layout/menu-configuracoes";
import { TituloConfiguracoes } from "@/components/layout/titulo-configuracoes";
import { obterContextoImoveis } from "@/lib/imoveis/dados";

export const dynamic = "force-dynamic";

/** Configurações do módulo: mesmo desenho das outras áreas (cabeçalho, faixa de abas e índice de cards). Só o Setor de Imóveis. */
export default async function LayoutConfiguracoesImoveis({ children }: { children: React.ReactNode }) {
  const ctx = await obterContextoImoveis();
  if (ctx.situacao !== "ok" || !ctx.gestor) redirect("/imoveis?aviso=restrito");
  return (
    <div className="flex flex-col gap-3">
      <TituloConfiguracoes area="imoveis" />
      <GradeConfiguracoes area="imoveis">{children}</GradeConfiguracoes>
    </div>
  );
}
