import { PainelRelatorios } from "@/components/emendas/painel-relatorios";
import { Vazio } from "@/components/emendas/ui";
import { resolverExercicio } from "@/lib/emendas/dados";
import { RELATORIOS, montarRelatorio } from "@/lib/emendas/relatorios-dados";

export const dynamic = "force-dynamic";

export default async function PaginaRelatorios({ searchParams }: { searchParams: Promise<{ ano?: string; r?: string }> }) {
  const { ano, r } = await searchParams;
  const { exercicio } = await resolverExercicio(ano);
  if (!exercicio) return <Vazio>Nenhum exercício cadastrado ainda.</Vazio>;
  const tabelas = await Promise.all(RELATORIOS.map((rel) => montarRelatorio(rel, exercicio.ano)));
  return <PainelRelatorios ano={exercicio.ano} chaves={[...RELATORIOS]} tabelas={tabelas} inicial={r ?? RELATORIOS[0]} />;
}
