import { TituloTela } from "@/components/modulo/titulo-tela";
import { AreaAprovacoes } from "@/components/emendas/area-aprovacoes";
import { listarEnviosDecididos, listarEnviosPendentes } from "@/lib/emendas/dados-envios";
import { listarPropostas, obterContextoEmendas } from "@/lib/emendas/dados";
import { ehGestor } from "@/lib/emendas/regras";

export const dynamic = "force-dynamic";

export default async function PaginaAprovacoes() {
  const ctx = await obterContextoEmendas();
  const gestor = ctx.situacao === "ok" && ehGestor(ctx.perfil);
  const [pendentes, decididas, envios, decididos] = await Promise.all([listarPropostas("pendente"), listarPropostas("decididas"), listarEnviosPendentes(), listarEnviosDecididos()]);
  return (
    <div className="flex flex-col gap-3">
      <TituloTela titulo={gestor ? "Aprovações" : "Minhas propostas"} />
      <AreaAprovacoes envios={envios} decididos={decididos} pendentes={pendentes} decididas={decididas} gestor={gestor} admin={ctx.situacao === "ok" && !!ctx.usuario.admin_hub} />
    </div>
  );
}
