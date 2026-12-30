import { EditorEntendimentos } from "@/components/emendas/ciclo/editor-entendimentos";
import { Mensagem } from "@/components/modulo/ui";
import { cicloDisponivel, listarEntendimentos } from "@/lib/emendas/ciclo/dados";
import { emendasPorRegra } from "@/lib/emendas/ciclo/contagem-regras";
import { resolverExercicio } from "@/lib/emendas/dados";

export const metadata = { title: "Entendimentos · Emendas" };
export const dynamic = "force-dynamic";

export default async function PaginaEntendimentos({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { ano } = await searchParams;
  const [{ exercicio, exercicios }, disponivel] = await Promise.all([resolverExercicio(ano), cicloDisponivel()]);
  if (!exercicio || !disponivel) return <Mensagem tipo="aviso">{exercicio ? "Esta tela depende de uma atualização do banco de dados que ainda não foi aplicada." : "Cadastre um exercício primeiro."}</Mensagem>;
  const [lista, contagem] = await Promise.all([listarEntendimentos(exercicio.ano), emendasPorRegra(exercicio)]);
  return <EditorEntendimentos key={exercicio.ano} ano={exercicio.ano} lista={lista} contagem={contagem} temAnterior={exercicios.some((e) => e.ano === exercicio.ano - 1)} />;
}
