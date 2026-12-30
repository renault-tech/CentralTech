import { AberturaDeExercicio } from "@/components/emendas/config/assistente-exercicio";
import { ConferirTermos } from "@/components/emendas/config/conferir-termos";
import { EditorCotaESaude } from "@/components/emendas/config/cota-e-saude";
import { EditorDadosPublicacao, EditorDatasExercicio, EditorPermissaoLancamentos } from "@/components/emendas/config/exequibilidade";
import { EditorLimitesLegais } from "@/components/emendas/config/limites-legais";
import { EditorRegrasDoAno } from "@/components/emendas/config/regras-do-ano";
import { EditorExercicios } from "@/components/emendas/config/editores";
import { LembreteADefinir } from "@/components/emendas/ciclo/lembrete-a-definir";
import { SubAbas } from "@/components/layout/sub-abas";
import { listarEntendimentos, listarNormas } from "@/lib/emendas/ciclo/dados";
import { definicoesDoExercicio } from "@/lib/emendas/ciclo/definicoes";
import { listarEmendasEmCache, listarVereadores, resolverExercicio } from "@/lib/emendas/dados";
import { calcularLimites } from "@/lib/emendas/limites-exercicio";
import { carregarPanorama } from "@/lib/emendas/panorama-dados";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import type { Exercicio } from "@/types/emendas";

export const dynamic = "force-dynamic";

const ABAS = [
  { chave: "regras", rotulo: "Regras e datas" },
  { chave: "limites", rotulo: "Cota e limites" },
  { chave: "publicacao", rotulo: "Publicação" },
  { chave: "abertura", rotulo: "Abrir e encerrar" },
];

/** Um assunto por vez: cada seção só carrega o que mostra. */
export default async function PaginaExercicios({ searchParams }: { searchParams: Promise<{ ano?: string; s?: string }> }) {
  const { ano, s } = await searchParams;
  const { exercicio, exercicios } = await resolverExercicio(ano);
  if (!exercicio) return <EditorExercicios exercicios={exercicios} />;
  const [normas, entendimentos] = await Promise.all([listarNormas(exercicio.ano), listarEntendimentos(exercicio.ano)]);
  const aDefinir = definicoesDoExercicio({ ex: exercicio, normas, entendimentos, hoje: new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }) });
  const aba = ABAS.some((a) => a.chave === s) ? (s as string) : "regras";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4">
        <SubAbas base="/emendas/configuracoes/exercicio" params={{ ano }} abas={ABAS} ativa={aba} rotulo="Seções do exercício" />
        <p className="py-1.5 text-sm font-semibold text-cataguases-marinho">Exercício {exercicio.ano}</p>
      </div>
      {(aba === "regras" || aba === "limites") && <LembreteADefinir ano={exercicio.ano} secao={aba} grupos={aDefinir} />}
      {aba === "regras" && (
        <>
          <EditorRegrasDoAno key={`r${exercicio.ano}`} exercicio={exercicio} />
          <EditorDatasExercicio key={`d${exercicio.ano}`} exercicio={exercicio} />
          <EditorPermissaoLancamentos key={`p${exercicio.ano}`} exercicio={exercicio} />
        </>
      )}
      {aba === "limites" && <SecaoLimites exercicio={exercicio} />}
      {aba === "publicacao" && <SecaoPublicacao exercicio={exercicio} />}
      {aba === "abertura" && <SecaoAbertura exercicio={exercicio} exercicios={exercicios} />}
    </div>
  );
}

async function SecaoLimites({ exercicio }: { exercicio: Exercicio }) {
  const [emendas, vereadores] = await Promise.all([listarEmendasEmCache(exercicio.ano), listarVereadores()]);
  const somaEmendas = emendas.filter((e) => e.situacao !== "cancelada").reduce((t, e) => t + Number(e.valor), 0);
  const { tetoValor } = calcularLimites({ rcl: exercicio.rcl, rclRestos: exercicio.rcl_restos, percentualTeto: exercicio.percentual_rcl, percentualRestos: exercicio.restos_teto_pct, restosValorManual: exercicio.restos_teto_valor, aprovadoLoa: null, somaEmendas });
  return (
    <>
      <EditorCotaESaude key={`c${exercicio.ano}`} exercicio={exercicio} vereadoresAtivos={vereadores.filter((v) => v.ativo).length} teto={tetoValor} />
      <EditorLimitesLegais key={`l${exercicio.ano}`} exercicio={exercicio} somaEmendas={somaEmendas} />
    </>
  );
}

async function SecaoPublicacao({ exercicio }: { exercicio: Exercicio }) {
  const db = await criarClienteEmendas();
  const { count } = await db.from("documentos_drive").select("id,emendas!inner(ano)", { count: "exact", head: true }).in("tipo", ["termo", "convenio"]).is("substituido_em", null).is("data_documento", null).eq("emendas.ano", exercicio.ano);
  return (
    <>
      <EditorDadosPublicacao key={`pub${exercicio.ano}`} exercicio={exercicio} />
      <ConferirTermos ano={exercicio.ano} faltando={count ?? 0} />
    </>
  );
}

async function SecaoAbertura({ exercicio, exercicios }: { exercicio: Exercicio; exercicios: Exercicio[] }) {
  const { linhas } = await carregarPanorama(exercicio.ano);
  return (
    <AberturaDeExercicio
      key={exercicio.ano}
      dados={{
        ano: exercicio.ano,
        situacao: exercicio.situacao,
        anosExistentes: exercicios.map((e) => e.ano).sort((a, b) => a - b),
        exercicios: exercicios.map((e) => ({ ano: e.ano, situacao: e.situacao })),
        anterior: {
          ano: exercicio.ano,
          situacao: exercicio.situacao,
          semSituacao: linhas.filter((l) => !l.encerramento).length,
          restosAPagar: linhas.filter((l) => l.encerramento === "restos_a_pagar" && l.aPagar > 0.005).length,
        },
      }}
    />
  );
}
