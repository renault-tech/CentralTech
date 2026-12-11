import { EditorParecerJuridico } from "@/components/emendas/config/parecer-juridico";
import { EditorPareceres } from "@/components/emendas/config/exequibilidade";
import { Vazio } from "@/components/emendas/ui";
import { permissoesDocumentos } from "@/lib/documentos/permissoes";
import { listarEmendas, listarPareceres, listarSecretarias, obterContextoEmendas, resolverExercicio } from "@/lib/emendas/dados";

export const dynamic = "force-dynamic";

export default async function PaginaExequibilidade({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { ano } = await searchParams;
  const { exercicio, exercicios } = await resolverExercicio(ano);
  if (!exercicio) return <Vazio>Cadastre um exercício primeiro.</Vazio>;
  const [secretarias, pareceres, emendas] = await Promise.all([listarSecretarias(), listarPareceres(exercicio.ano), listarEmendas(exercicio.ano)]);
  const emendasPorSecretaria: Record<string, number> = {};
  for (const e of emendas) emendasPorSecretaria[e.secretaria_id] = (emendasPorSecretaria[e.secretaria_id] ?? 0) + 1;
  const emendasDaSecretaria: Record<string, { id: string; numero: number; objeto: string; valor: number; impedida: boolean }[]> = {};
  for (const e of emendas) {
    (emendasDaSecretaria[e.secretaria_id] ??= []).push({ id: e.id, numero: e.numero, objeto: e.objeto, valor: e.valor, impedida: e.impedimentos_abertos > 0 });
  }
  const ctx = await obterContextoEmendas();
  const podeExcluir = ctx.situacao === "ok" ? (await permissoesDocumentos(ctx.usuario.id, ctx.perfil)).excluir : false;
  return (
    <div className="flex flex-col gap-5">
    <EditorParecerJuridico exercicio={exercicio} podeExcluir={podeExcluir} />
    <EditorPareceres
      ano={exercicio.ano}
      anos={exercicios.map((e) => e.ano)}
      prazo={exercicio.prazo_exequibilidade}
      secretarias={secretarias.filter((s) => s.ativo && emendasPorSecretaria[s.id])}
      pareceres={pareceres}
      emendasPorSecretaria={emendasPorSecretaria}
      emendasDaSecretaria={emendasDaSecretaria}
    />
    </div>
  );
}
