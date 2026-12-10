import { redirect } from "next/navigation";

import { GradeConfiguracoes, MenuConfiguracoes } from "@/components/layout/menu-configuracoes";
import { TituloTela } from "@/components/modulo/titulo-tela";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { ehGestor } from "@/lib/emendas/regras";

export const dynamic = "force-dynamic";

/** Configurações do módulo: só o administrador do Hub e o gestor (todo
 * acesso e toda regra passam por eles). */
export default async function LayoutConfiguracoesEmendas({ children }: { children: React.ReactNode }) {
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") redirect("/emendas");
  if (!ehGestor(ctx.perfil)) redirect("/emendas");


  return (
    <div className="flex flex-col gap-5">
      <TituloTela titulo="Configurações de Emendas" />
      <GradeConfiguracoes menu={<MenuConfiguracoes area="emendas" />}>{children}</GradeConfiguracoes>
    </div>
  );
}
