import { redirect } from "next/navigation";

import { GradeConfiguracoes, MenuConfiguracoes } from "@/components/layout/menu-configuracoes";
import { CabecalhoPagina } from "@/components/layout/cabecalho-pagina";
import { obterContextoImoveis } from "@/lib/imoveis/dados";

export const dynamic = "force-dynamic";

/** Configurações do módulo: mesmo desenho das outras áreas (cabeçalho, faixa de abas e índice de cards). Só o Setor de Imóveis. */
export default async function LayoutConfiguracoesImoveis({ children }: { children: React.ReactNode }) {
  const ctx = await obterContextoImoveis();
  if (ctx.situacao !== "ok" || !ctx.gestor) redirect("/imoveis");
  return (
    <div className="flex flex-col gap-5">
      <CabecalhoPagina titulo="Configurações de Imóveis e Consumo" />
      <GradeConfiguracoes menu={<MenuConfiguracoes area="imoveis" />}>{children}</GradeConfiguracoes>
    </div>
  );
}
