import { redirect } from "next/navigation";

import { AbrirProximo } from "@/components/emendas/ciclo/abrir-proximo";
import { AndamentoPreparacao, type DadosAndamento, type ResumoRemessa } from "@/components/emendas/ciclo/andamento";
import { PrazosPorArea } from "@/components/emendas/ciclo/prazos-por-area";
import { TituloTela } from "@/components/modulo/titulo-tela";
import { Mensagem } from "@/components/modulo/ui";
import { carregarPreparacao } from "@/lib/emendas/ciclo/carregar";
import { cicloDisponivel, listarEntendimentos, listarNormas, listarPrazos, type RemessaCompleta } from "@/lib/emendas/ciclo/dados";
import { definicoesDoExercicio } from "@/lib/emendas/ciclo/definicoes";
import { andamentoPorArea } from "@/lib/emendas/ciclo/linhas";
import { listarEmendasEmCache, obterContextoEmendas, resolverExercicio } from "@/lib/emendas/dados";
import { exigirDecisor } from "@/lib/emendas/master";
import { ehGestor } from "@/lib/emendas/regras";

export const metadata = { title: "Preparação do exercício · Emendas" };

const resumoDe = (r: RemessaCompleta | null | undefined): ResumoRemessa | null => (r ? { id: r.id, arquivo: r.arquivo_nome, em: r.criado_em, quantidade: r.quantidade, total: r.total, avisos: r.avisos, documento: r.documento } : null);

export default async function PreparacaoDoExercicio({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { ano } = await searchParams;
  const [ctx, { exercicio, exercicios }, disponivel] = await Promise.all([obterContextoEmendas(), resolverExercicio(ano), cicloDisponivel()]);
  if (ctx.situacao !== "ok" || !exercicio) redirect("/emendas");
  const gestor = ehGestor(ctx.perfil);
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const proximo = Math.max(...exercicios.map((e) => e.ano)) + 1;

  if (!disponivel)
    return (
      <>
        <TituloTela titulo="Preparação do exercício" />
        <Mensagem tipo="aviso">A preparação do exercício ainda não foi ativada no banco de dados. Assim que a atualização for aplicada, esta tela passa a funcionar.</Mensagem>
      </>
    );

  const [p, prazos, normas, entendimentos, emendas, podeDecidir] = await Promise.all([carregarPreparacao(exercicio), listarPrazos(exercicio.ano), listarNormas(exercicio.ano), listarEntendimentos(exercicio.ano), listarEmendasEmCache(exercicio.ano), exigirDecisor("configuram exercícios").then((d) => d.erro === undefined)]);
  // Quantas emendas da planilha dependem de cada ponto que a Procuradoria ou o Controle Interno ainda não definiu.
  const porRegra: Record<string, number> = {};
  for (const l of p?.linhas ?? []) for (const r of new Set(l.apontamentos.map((a) => a.regra))) porRegra[r] = (porRegra[r] ?? 0) + 1;
  const aDefinir = definicoesDoExercicio({ ex: exercicio, normas, entendimentos, porRegra, hoje });
  const { areas, porSecretaria } = p ? andamentoPorArea(p.linhas) : { areas: [], porSecretaria: [] };

  const dados: DadosAndamento = {
    ano: exercicio.ano,
    gestor,
    encerrado: exercicio.situacao === "encerrado",
    emExecucao: emendas.some((e) => Number(e.empenhado) > 0 || Number(e.pago) > 0),
    aDefinir,
    podeDecidir,
    normas: { total: normas.length, aConferir: normas.filter((n) => !n.conferida_em).length },
    entendimentos: { vigentes: entendimentos.filter((e) => e.situacao === "vigente").length, rascunhos: entendimentos.filter((e) => e.situacao === "rascunho").length },
    camara: resumoDe(p?.camara),
    gerais: gestor ? p?.pre.gerais ?? [] : [],
    contagem: p?.pre.contagem ?? null,
    areas,
    porSecretaria,
    devolutiva: resumoDe(p?.devolutiva),
    trocada: p?.trocada ?? false,
    aRefazer: { devolutiva: p?.aRefazer.devolutiva ? { arquivo: p.aRefazer.devolutiva.arquivo_nome, em: p.aRefazer.devolutiva.criado_em } : null, avaliacoes: p?.aRefazer.avaliacoes ?? 0 },
    cruzamento: p ? { contagem: p.cruzamento.contagem, totalCamara: p.cruzamento.totalCamara, totalFinal: p.cruzamento.totalFinal, totalImpedido: p.cruzamento.totalImpedido, saudeCamara: p.cruzamento.saudeCamara, saudeFinal: p.cruzamento.saudeFinal, porVereador: p.cruzamento.porVereador } : null,
    adiadas: p?.conferencia.adiadas ?? [],
    cotaProvisoria: p?.conferencia.cotaProvisoria ?? null,
    beneficiariosNovos: p?.conferencia.novosBeneficiarios.length ?? 0,
    peloCnpj: p?.conferencia.peloCnpj ?? [],
    emendasNoCadastro: emendas.length,
  };

  return (
    <div className="flex flex-col gap-3">
      <TituloTela titulo={`Preparação de ${exercicio.ano}`} subtitulo="Da planilha da Câmara às emendas prontas para executar." />
      {/* Só convida para o ano seguinte ao de hoje: abrir 2029 estando em 2027 seria ruído. */}
      {gestor && proximo <= Number(hoje.slice(0, 4)) + 1 && emendas.length > 0 && !exercicios.some((e) => e.ano > exercicio.ano) && <AbrirProximo ano={proximo} copiarDe={proximo - 1} />}
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)]">
        <AndamentoPreparacao key={exercicio.ano} d={dados} />
        <PrazosPorArea ano={exercicio.ano} prazos={prazos} hoje={hoje} gestor={gestor} temLoa={!!exercicio.loa_publicada_em} areaInicial={gestor ? null : "secretarias"} />
      </div>
    </div>
  );
}
