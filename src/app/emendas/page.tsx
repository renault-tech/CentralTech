import { Suspense } from "react";

import { TituloTela } from "@/components/modulo/titulo-tela";
import { PainelAbertura } from "@/components/emendas/painel-abertura";
import { lerComCache } from "@/lib/emendas/cache-dados";
import { medir } from "@/lib/emendas/tempo";
import { calcularEmendasDoExercicio } from "@/lib/emendas/calculos";
import { resumoDaLinha, type ResumoLinha } from "@/lib/emendas/resumo";
import { Vazio } from "@/components/emendas/ui";
import {
  contarEnviosAguardando,
  contarPropostasPendentes,
  listarEmendasEmCache,
  listarExecucoes,
  listarMovimentos,
  listarVereadores,
  obterAlcance,
  obterCatalogoEtapas,
  obterContextoEmendas,
  resolverExercicio,
} from "@/lib/emendas/dados";
import { alertas as calcularAlertas } from "@/lib/emendas/regras";
import { diasEntre, montarPainel } from "@/lib/emendas/painel-abertura";
import { listarEntendimentos, listarNormas, listarPrazos } from "@/lib/emendas/ciclo/dados";
import { contarDefinicoes, definicoesDoExercicio, vigiarDefinicoes } from "@/lib/emendas/ciclo/definicoes";
import { NOME_AREA } from "@/lib/emendas/ciclo/prazos";
import { antesDaExecucao, inicioDaExecucao, limiteDoEmpenho } from "@/lib/emendas/ciclo/regras-ano";
import { calcularLimites } from "@/lib/emendas/limites-exercicio";
import { carregarPanorama } from "@/lib/emendas/panorama-dados";
import { ehGestor } from "@/lib/emendas/regras";
import { dataNoFuso } from "@/lib/fuso";
import { ComparacaoExercicios } from "@/components/emendas/comparacao-exercicios";
import { anoParaComparar, curvaPercentual, pagoAte, totaisDoExercicio } from "@/lib/emendas/comparacao";
import type { MovimentoResumo } from "@/lib/emendas/dados";
import type { EmendaResumo, Exercicio } from "@/types/emendas";
import { tipoDaEmenda } from "@/lib/emendas/fases";
import { RitmoPendencias } from "@/components/emendas/ritmo-pendencias";
import { gravarRetratoDoDia, lerHistoricoPendencias, montarRetrato } from "@/lib/emendas/historico-pendencias-dados";

type TipoVisao = "todas" | "direta" | "repasse";
const NOME_VISAO: Record<Exclude<TipoVisao, "todas">, string> = { direta: "Execução direta", repasse: "Repasse (OSC e ente)" };

export const dynamic = "force-dynamic";

export default async function PaginaPainelEmendas({
  searchParams,
}: {
  searchParams: Promise<{ ano?: string; comparar?: string; tipo?: string }>;
}) {
  const { ano, comparar, tipo } = await searchParams;
  const { exercicio, exercicios } = await medir("painel:exercicio", () => resolverExercicio(ano));

  if (!exercicio) {
    return (
      <div className="flex flex-col gap-5">
        <TituloTela
          titulo="Emendas impositivas"
          subtitulo="Nenhum exercício cadastrado ainda."
        />
        <Vazio>
          Cadastre o exercício (ano e cota por vereador) em Configurações →
          Exercício para começar.
        </Vazio>
      </div>
    );
  }

  const [emendas, vereadores, ctx, catalogo, propostasPendentes, documentosAguardando, prazosDoAno, alcance] = await medir("painel:emendas+cadastros", () =>
    Promise.all([listarEmendasEmCache(exercicio.ano), listarVereadores(), obterContextoEmendas(), obterCatalogoEtapas(), contarPropostasPendentes().catch(() => 0), contarEnviosAguardando().catch(() => 0), listarPrazos(exercicio.ano), obterAlcance()])
  );
  const ids = emendas.map((e) => e.id);
  const movimentos = await medir("painel:movimentos", () => lerComCache("movimentos", String(exercicio.ano), () => listarMovimentos(ids)));
  const [calculos, execucoes, panorama] = await medir("painel:calculos", () =>
    Promise.all([
      calcularEmendasDoExercicio(emendas, exercicio, movimentos),
      lerComCache("execucoes", String(exercicio.ano), () => listarExecucoes(ids)),
      carregarPanorama(exercicio.ano),
    ])
  );
  const resumos: Record<string, ResumoLinha> = {};
  for (const [id, c] of calculos) resumos[id] = resumoDaLinha(c);
  const hoje = dataNoFuso(new Date());
  const vereadoresAtivos = vereadores.filter((v) => v.ativo || emendas.some((e) => e.vereador_id === v.id));

  const ativas = emendas.filter((e) => e.situacao !== "cancelada");
  const executadasIncompletas = ativas.filter((e) => (e.empenhado > 0 || e.pago > 0) && (calculos.get(e.id)?.conformidadeEmFalta.length ?? 0) > 0).length;
  const relatoriosGestao = [...calculos.values()].reduce((t, c) => t + c.pendencias.filter((p) => p.regra.startsWith("relatorio_gestao") && !p.justificativa).length, 0);
  const paradas = calcularAlertas(emendas, movimentos, { hoje: new Date(`${hoje}T12:00:00`), ano: exercicio.ano, diasParado: 30, catalogo }).find((a) => a.chave === "paradas")?.quantidade ?? 0;
  const admin = ctx.situacao === "ok" && ctx.usuario.admin_hub;

  const limites = calcularLimites({
    rcl: exercicio.rcl == null ? null : Number(exercicio.rcl),
    rclRestos: exercicio.rcl_restos == null ? null : Number(exercicio.rcl_restos),
    percentualTeto: exercicio.percentual_rcl == null ? null : Number(exercicio.percentual_rcl),
    percentualRestos: exercicio.restos_teto_pct == null ? null : Number(exercicio.restos_teto_pct),
    restosValorManual: exercicio.restos_teto_valor == null ? null : Number(exercicio.restos_teto_valor),
    aprovadoLoa: exercicio.aprovado_loa_valor == null ? null : Number(exercicio.aprovado_loa_valor),
    somaEmendas: ativas.reduce((t, e) => t + e.valor, 0),
  });
  // Visão por tipo de execução: só as emendas daquele tipo. Os limites legais (teto e restos) são do município
  // inteiro, então não se aplicam a uma visão parcial e saem da conta.
  const tipoSel: TipoVisao = tipo === "direta" || tipo === "repasse" ? tipo : "todas";
  const pertence = (e: EmendaResumo) => (tipoSel === "direta" ? tipoDaEmenda(e) === "direta" : tipoSel === "repasse" ? tipoDaEmenda(e) !== "direta" : true);
  const visao = tipoSel === "todas" ? emendas : emendas.filter(pertence);
  const idsVisao = new Set(visao.map((e) => e.id));
  const movimentosVisao = tipoSel === "todas" ? movimentos : movimentos.filter((m) => idsVisao.has(m.emenda_id));
  // Quem só acompanha algumas secretarias também tem visão parcial: a meta do município não se compara com as emendas de uma pasta.
  const parcial = tipoSel !== "todas" || !alcance.tudo;
  const nomesAlcance = alcance.tudo ? null : alcance.nomes.length <= 3 ? alcance.nomes.join(", ") : `${alcance.nomes.length} secretarias`;
  // A situação de encerramento só se decide na reta final do ano: antes disso, cobrar uma por emenda seria ruído.
  const retaFinal = diasEntre(hoje, limiteDoEmpenho(exercicio)) <= 90;
  // Leis e pareceres que não chegaram nunca travam: só um lembrete para o gestor, até o ano estar decidido.
  let definicoes = { total: 0, diferentes: 0 };
  if (ctx.situacao === "ok" && ehGestor(ctx.perfil) && vigiarDefinicoes(exercicio, hoje)) {
    const [normas, entendimentos] = await Promise.all([listarNormas(exercicio.ano), listarEntendimentos(exercicio.ano)]);
    definicoes = contarDefinicoes(definicoesDoExercicio({ ex: exercicio, normas, entendimentos, hoje }));
  }
  const painel = montarPainel({
    ano: exercicio.ano,
    hoje,
    emendas: visao,
    resumos,
    movimentos: movimentosVisao,
    escopo: [nomesAlcance, tipoSel === "todas" ? null : NOME_VISAO[tipoSel]].filter(Boolean).join(" · ") || null,
    municipioEmTodas: alcance.tudo,
    vereadores: vereadoresAtivos,
    cotaPorVereador: exercicio.cota_por_vereador,
    saudeMinimoPct: exercicio.percentual_saude_min,
    tetoRestos: parcial ? null : limites.restosTeto,
    tetoRestosDescricao: parcial ? null : limites.restosDescricao,
    tetoValor: parcial ? null : limites.tetoValor,
    tetoDescricao: parcial ? null : limites.tetoDescricao,
    aprovadoInformado: parcial ? null : exercicio.aprovado_loa_valor == null ? null : Number(exercicio.aprovado_loa_valor),
    prazoExequibilidade: exercicio.prazo_exequibilidade,
    prazosDoAno: prazosDoAno.filter((p) => !p.concluido_em).map((p) => ({ titulo: p.titulo, area: NOME_AREA[p.area], fim: p.fim })),
    limiteEmpenho: limiteDoEmpenho(exercicio),
    inicioExecucao: antesDaExecucao(exercicio, hoje) ? inicioDaExecucao(exercicio) : null,
    execucoes: execucoes.filter((x) => idsVisao.has(x.id)).map((x) => ({ emenda_id: x.id, vigencia_fim: x.vigencia_fim })),
    contagens: { aDefinir: definicoes.total - definicoes.diferentes, leisDiferentes: definicoes.diferentes, propostasPendentes, documentosAguardando, executadasIncompletas, relatoriosGestao, pendencias: alcance.tudo ? 0 : visao.filter((e) => (resumos[e.id]?.abertas ?? 0) > 0).length, semSituacao: retaFinal ? panorama.linhas.filter((l) => l.empenhado > 0.005 && !l.encerramento && l.situacao !== "impedida").length : 0, paradas },
    portalPublicado: admin ? Boolean(exercicio.portal_publicado_em) : null,
    gestor: ctx.situacao === "ok" && ehGestor(ctx.perfil),
  });

  // Histórico das pendências: só quem vê TODAS as emendas (gestor/admin) grava e lê; nunca em visão parcial.
  const veTudo = ctx.situacao === "ok" && (admin || ehGestor(ctx.perfil));
  let retratos: Awaited<ReturnType<typeof lerHistoricoPendencias>> = [];
  if (veTudo && tipoSel === "todas") {
    retratos = await lerHistoricoPendencias(exercicio.ano);
    if (exercicio.situacao !== "encerrado" || retratos.length === 0) {
      const novo = montarRetrato(hoje, emendas.map((e) => ({ numero: e.numero, situacao: e.situacao, pendencias: calculos.get(e.id)?.pendencias ?? [] })));
      if (await gravarRetratoDoDia(exercicio.ano, novo, retratos)) retratos = [...retratos.filter((r) => r.data !== novo.data), { ...novo, exercicio: exercicio.ano, gravado_em: new Date().toISOString() }];
    }
  }

  const fuso = "America/Sao_Paulo";
  const hora = Number(new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  const nome = ctx.situacao === "ok" ? ctx.usuario.nome.trim().split(/\s+/)[0] : "";
  const saudacao = `${hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite"}${nome ? `, ${nome}` : ""}.`;
  const dataExtenso = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const diasFim = diasEntre(hoje, `${exercicio.ano}-12-31`);

  return (
    <div className="flex flex-col gap-4">
      {emendas.length === 0 ? (
        <Vazio>
          Nenhuma emenda de {exercicio.ano} visível para você. Gestores cadastram em “Nova emenda” ou importam a planilha em Configurações → Importar.
        </Vazio>
      ) : (
        <>
          <PainelAbertura painel={painel} ano={exercicio.ano} saudacao={saudacao} dataExtenso={dataExtenso} diasFim={diasFim} tipoSel={tipoSel} />
          <Suspense>
            <CartaoComparacao exercicio={exercicio} emendas={emendas} movimentos={movimentos} anos={exercicios.map((e) => e.ano)} comparar={comparar} hoje={hoje} />
          </Suspense>
          {veTudo && tipoSel === "todas" && <RitmoPendencias retratos={retratos} ano={exercicio.ano} />}
        </>
      )}
    </div>
  );
}

/** Comparação com outro exercício. Sem outro ano cadastrado mostra o estado de espera; com ele, calcula e compara sozinha. */
async function CartaoComparacao({
  exercicio,
  emendas,
  movimentos,
  anos,
  comparar,
  hoje,
}: {
  exercicio: Exercicio;
  emendas: EmendaResumo[];
  movimentos: MovimentoResumo[];
  anos: number[];
  comparar?: string;
  hoje: string;
}) {
  const alvo = anoParaComparar(exercicio.ano, anos, comparar);
  const outros = anos.filter((a) => a !== exercicio.ano).sort((a, b) => b - a);
  if (alvo === null) return <ComparacaoExercicios ano={exercicio.ano} dados={null} outros={[]} hrefBase={() => "#"} />;

  const emendasAnt = await listarEmendasEmCache(alvo);
  const movAnt = await lerComCache("movimentos", String(alvo), () => listarMovimentos(emendasAnt.map((e) => e.id)));
  const pagamentos = (m: MovimentoResumo[]) => m.filter((x) => x.tipo === "pagamento").map((x) => ({ data: x.data, valor: Number(x.valor) }));
  const atual = totaisDoExercicio(exercicio.ano, emendas);
  const anterior = totaisDoExercicio(alvo, emendasAnt);
  const pagAtual = pagamentos(movimentos);
  const pagAnt = pagamentos(movAnt);
  // Ano em curso: compara até hoje; ano já passado: o exercício inteiro (31/12).
  const mesDia = hoje.startsWith(`${exercicio.ano}-`) ? hoje.slice(5) : "12-31";
  const [mm, dd] = mesDia.split("-");
  return (
    <ComparacaoExercicios
      ano={exercicio.ano}
      outros={outros}
      hrefBase={(a) => `/emendas?ano=${exercicio.ano}&comparar=${a}`}
      dados={{
        atual,
        anterior,
        curvaAtual: curvaPercentual(pagAtual, exercicio.ano, atual.aExecutar),
        curvaAnterior: curvaPercentual(pagAnt, alvo, anterior.aExecutar),
        mesmoPeriodo: { rotuloData: `${dd}/${mm}`, atual: pagoAte(pagAtual, exercicio.ano, mesDia), anterior: pagoAte(pagAnt, alvo, mesDia) },
        mesAtual: hoje.startsWith(`${exercicio.ano}-`) ? Number(mm) : null,
      }}
    />
  );
}
