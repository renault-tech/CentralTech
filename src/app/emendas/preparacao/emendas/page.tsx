import { redirect } from "next/navigation";

import { AreaPlanilha } from "@/components/emendas/ciclo/area-planilha";
import { carregarPreparacao } from "@/lib/emendas/ciclo/carregar";
import type { AreaApontamento } from "@/lib/emendas/ciclo/pre-avaliacao";
import { obterContextoEmendas, podeEditarSecretaria, resolverExercicio } from "@/lib/emendas/dados";
import { ehGestor } from "@/lib/emendas/regras";

export const metadata = { title: "Planilha da Câmara · Emendas" };

export default async function EmendasDaPlanilha({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { ano } = await searchParams;
  const [ctx, { exercicio }] = await Promise.all([obterContextoEmendas(), resolverExercicio(ano)]);
  if (ctx.situacao !== "ok" || !exercicio) redirect("/emendas");
  const p = await carregarPreparacao(exercicio);
  if (!p) redirect(`/emendas/preparacao?ano=${exercicio.ano}`);
  const gestor = ehGestor(ctx.perfil);
  const aberto = exercicio.situacao === "aberto";
  const areas: AreaApontamento[] = !aberto || ctx.perfil === "consulta" ? [] : gestor ? ["secretarias", "procuradoria", "controle_interno", "contabilidade"] : ["secretarias"];
  // Nulo = todas; senão, só as secretarias em que a pessoa edita (a RLS confere de novo na gravação).
  const secretarias = gestor ? null : [...new Set(p.linhas.map((l) => l.secretariaId))].filter((s) => podeEditarSecretaria(ctx, s));
  return <AreaPlanilha key={p.camara.id} camaraId={p.camara.id} linhas={p.linhas} ano={exercicio.ano} areas={areas} secretarias={secretarias} />;
}
