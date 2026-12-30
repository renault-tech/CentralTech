import { EditorLeis } from "@/components/emendas/ciclo/editor-leis";
import { Mensagem } from "@/components/modulo/ui";
import { cicloDisponivel, listarNormas } from "@/lib/emendas/ciclo/dados";
import { emendasPorRegra } from "@/lib/emendas/ciclo/contagem-regras";
import { resolverExercicio } from "@/lib/emendas/dados";

export const metadata = { title: "Leis e normas · Emendas" };
export const dynamic = "force-dynamic";

export default async function PaginaLeis({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { ano } = await searchParams;
  const [{ exercicio, exercicios }, disponivel] = await Promise.all([resolverExercicio(ano), cicloDisponivel()]);
  if (!exercicio || !disponivel) return <Mensagem tipo="aviso">{exercicio ? "Esta tela depende de uma atualização do banco de dados que ainda não foi aplicada." : "Cadastre um exercício primeiro."}</Mensagem>;
  const [normas, contagem] = await Promise.all([listarNormas(exercicio.ano), emendasPorRegra(exercicio)]);
  return <EditorLeis key={exercicio.ano} ano={exercicio.ano} normas={normas} contagem={contagem} temAnterior={exercicios.some((e) => e.ano === exercicio.ano - 1)} />;
}
