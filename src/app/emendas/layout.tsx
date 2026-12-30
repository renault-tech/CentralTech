import * as React from "react";
import { redirect } from "next/navigation";

import { CabecalhoHub } from "@/components/layout/cabecalho-hub";
import Link from "next/link";

import { NavModulo } from "@/components/modulo/nav-modulo";
import { BarraLateral, type GrupoLateral, type NomeIcone } from "@/components/modulo/barra-lateral";
import { COOKIES_BARRA } from "@/lib/modulo/barra-cookie";
import { cookies } from "next/headers";
import { estiloModulo, LARGURA_MODULO } from "@/components/modulo/tema";
import { MODULOS } from "@/lib/modulos-info";
import { ProvedorCatalogo } from "@/components/emendas/catalogo-etapas";
import { medir } from "@/lib/emendas/tempo";
import { AjusteDeRolagem } from "@/components/modulo/ajuste-de-rolagem";
import { VoltarAoTopo } from "@/components/modulo/voltar-ao-topo";
import { ProvedorPrazo } from "@/components/emendas/prazo-contexto";
import { diasParaPrazoEmpenho, nivelDoPrazo, resumoDoPrazoEmpenho, type ResumoPrazoEmpenho } from "@/lib/emendas/prazo-empenho";
import { listarEmendasEmCache } from "@/lib/emendas/dados";
import { limiteDoEmpenho } from "@/lib/emendas/ciclo/regras-ano";
import type { Exercicio } from "@/types/emendas";
import { AvisoRestrito } from "@/components/modulo/aviso-restrito";
import { AvisoConexao } from "@/components/modulo/estados-tela";
import { AvisoExercicioEncerrado, SeletorExercicio } from "@/components/emendas/seletor-exercicio";
import { contarEnviosAguardando, contarPropostasPendentes, obterCatalogoEtapas, obterContextoEmendas, resolverExercicio } from "@/lib/emendas/dados";
import { COR_MODULO, ehGestor } from "@/lib/emendas/regras";
import { TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import { anosDoPortal, metaDoPortal, pacoteDoPortal } from "@/lib/emendas/portal";
import { contarPorGravidade, verificarPortal } from "@/lib/emendas/portal-verificacao";
import { CamadaNotas } from "@/components/emendas/notas/camada-notas";
import { AvisoEntrada } from "@/components/emendas/notas/aviso-entrada";
import { contarNotasAbertas } from "@/lib/emendas/anotacoes-dados";
import { carregarAcompanhamento } from "@/lib/emendas/acompanhamento-dados";
import { ehNovaNoAcompanhamento } from "@/lib/emendas/acompanhamento";

export const dynamic = "force-dynamic";

const ICONE_EMENDAS: Record<string, NomeIcone> = {
  "/emendas": "painel",
  "/emendas/lista": "emendas",
  "/emendas/pendencias": "pendencias",
  "/emendas/conformidade": "conformidade",
  "/emendas/panorama": "panorama",
  "/emendas/acompanhamento": "acompanhamento",
  "/emendas/preparacao": "preparacao",
  "/emendas/aprovacoes": "aprovacoes",
  "/emendas/notas": "notas",
  "/emendas/relatorios": "relatorios",
  "/emendas/portal": "portal",
  "/emendas/vereadores": "vereadores",
  "/emendas/secretarias": "secretarias",
  "/emendas/configuracoes": "configuracoes",
};
const GRUPOS_EMENDAS: { titulo: string; hrefs: string[] }[] = [
  { titulo: "Acompanhamento", hrefs: ["/emendas", "/emendas/lista", "/emendas/pendencias", "/emendas/conformidade", "/emendas/panorama", "/emendas/acompanhamento"] },
  { titulo: "Gestão", hrefs: ["/emendas/preparacao", "/emendas/notas", "/emendas/aprovacoes", "/emendas/relatorios", "/emendas/portal"] },
  { titulo: "Cadastros", hrefs: ["/emendas/vereadores", "/emendas/secretarias", "/emendas/configuracoes"] },
];
function gruposEmendas(itens: { href: string; rotulo: string; exato?: boolean; selo?: number }[]): GrupoLateral[] {
  return GRUPOS_EMENDAS.map((g) => ({
    titulo: g.titulo,
    itens: g.hrefs
      .map((h) => itens.find((i) => i.href === h))
      .filter((i): i is NonNullable<typeof i> => !!i)
      .map((i) => ({
        ...i,
        icone: ICONE_EMENDAS[i.href],
        selos: i.href === "/emendas/portal" ? ("alerta" as const) : undefined,
        // Tipos de execução como sub-itens de "Emendas" (a lista já filtra por `?t=`).
        filhos:
          i.href === "/emendas/lista"
            ? [
                { href: "/emendas/lista", rotulo: "Todas" },
                { href: "/emendas/lista?t=direta", rotulo: TIPOS_EXECUCAO.direta.nome },
                { href: "/emendas/lista?t=osc", rotulo: TIPOS_EXECUCAO.osc.nome },
                { href: "/emendas/lista?t=ente", rotulo: TIPOS_EXECUCAO.ente.nome },
              ]
            : undefined,
      })),
  }));
}


export const metadata = { title: "Emendas Impositivas · Central Cataguases" };

/**
 * Módulo Emendas Impositivas — o primeiro que roda DENTRO do Hub (mesma
 * sessão, mesmo deploy). O gate aqui só decide se a pessoa entra no
 * módulo; o que ela vê/edita lá dentro é decidido pela RLS do schema
 * `emendas` (permissão por secretaria).
 */
/** Alertas críticos do que está (ou vai) ao ar no portal público, para o selo do menu. Leituras em cache. */
async function criticosDoPortal(): Promise<number> {
  const [ano] = await anosDoPortal({ incluirNaoPublicados: true });
  if (!ano) return 0;
  const [pacote, meta] = await Promise.all([pacoteDoPortal(ano), metaDoPortal(ano)]);
  return meta ? contarPorGravidade(verificarPortal(pacote.linhas, meta)).critico : 0;
}

/** Conta do prazo de empenho (31/12): só busca as emendas quando o prazo está na janela de alerta. */
async function prazoDeEmpenho(ex: Exercicio): Promise<ResumoPrazoEmpenho | null> {
  const ano = ex.ano;
  const limite = limiteDoEmpenho(ex);
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }); // AAAA-MM-DD, dia em Brasília
  if (!nivelDoPrazo(diasParaPrazoEmpenho(hoje, ano, limite))) return null;
  const emendas = await listarEmendasEmCache(ano).catch(() => []);
  return resumoDoPrazoEmpenho(hoje, ano, emendas, limite);
}

export default async function LayoutEmendas({ children }: { children: React.ReactNode }) {
  // O catálogo de fases não depende do contexto: as duas buscas andam juntas.
  const promessaCatalogo = medir("layout:catalogo", () => obterCatalogoEtapas());
  // Leituras do menu e do exercício não dependem do contexto (a RLS decide o que cada pessoa vê): começam junto com ele.
  const promessasMenu = {
    propostas: contarPropostasPendentes().catch(() => 0),
    envios: contarEnviosAguardando().catch(() => 0),
    portal: criticosDoPortal().catch(() => 0),
    exercicio: resolverExercicio(null),
    acompanhamento: carregarAcompanhamento().then((l) => l.filter((x) => ehNovaNoAcompanhamento(x.encerradaEm, new Date().toISOString().slice(0, 10))).length).catch(() => 0),
    notas: contarNotasAbertas().catch(() => 0),
  };
  const ctx = await medir("layout:contexto", () => obterContextoEmendas());
  if (ctx.situacao === "sem_login") redirect("/login?proximo=%2Femendas");
  if (ctx.situacao === "inativo") redirect("/login?motivo=desativado");
  if (ctx.situacao === "sem_acesso") redirect("/solicitar-acesso?modulo=emendas");

  const modulo = { nome: "Emendas Impositivas", cor: COR_MODULO, app: "emendas" as const };

  if (ctx.situacao === "sem_perfil") {
    promessaCatalogo.catch(() => {});
    Object.values(promessasMenu).forEach((p) => p.catch(() => {}));
    return (
      <div className="min-h-dvh bg-slate-50" style={estiloModulo(MODULOS.emendas)}>
        <CabecalhoHub usuario={ctx.usuario} modulo={modulo} />
        <main id="conteudo" className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
          <h1 className="text-xl font-semibold text-cataguases-marinho">Seu acesso ainda não foi configurado</h1>
          <p className="mt-2 text-sm text-slate-600">
            O módulo Emendas está liberado para você na Central, mas falta definir o seu perfil e as secretarias
            que você acompanha. Peça ao administrador para concluir em Configurações → Usuários e acessos.
          </p>
          <Link href="/" className="mt-6 inline-block text-sm font-medium text-cataguases-azul hover:underline">
            Voltar para a Central
          </Link>
        </main>
      </div>
    );
  }

  const gestor = ehGestor(ctx.perfil);
  const [catalogo, propostasPendentes, enviosAguardando, alertasPortal, { exercicio: exercicioAtual, exercicios }, acompanhamentoNovas, notasAbertas] = await Promise.all([
    promessaCatalogo,
    promessasMenu.propostas,
    promessasMenu.envios,
    promessasMenu.portal,
    promessasMenu.exercicio,
    promessasMenu.acompanhamento,
    promessasMenu.notas,
  ]);
  const itens = [
    { href: "/emendas", rotulo: "Painel", exato: true },
    { href: "/emendas/lista", rotulo: "Emendas" },
    { href: "/emendas/pendencias", rotulo: "Pendências" },
    { href: "/emendas/conformidade", rotulo: "Conformidade" },
    { href: "/emendas/panorama", rotulo: "Panorama" },
    { href: "/emendas/acompanhamento", rotulo: "Acompanhamento", selo: acompanhamentoNovas },
    // Quem só consulta não propõe nada: o item só aparece para quem edita (propostas e envios) ou decide (gestão).
    ...(ctx.perfil === "consulta" ? [] : [{ href: "/emendas/aprovacoes", rotulo: gestor ? "Aprovações" : "Minhas propostas", selo: propostasPendentes + enviosAguardando }]),
    { href: "/emendas/preparacao", rotulo: "Preparação" },
    { href: "/emendas/notas", rotulo: "Notas e avisos", selo: notasAbertas },
    { href: "/emendas/relatorios", rotulo: "Relatórios" },
    { href: "/emendas/vereadores", rotulo: "Vereadores" },
    { href: "/emendas/secretarias", rotulo: "Secretarias" },
    ...(gestor ? [{ href: "/emendas/configuracoes", rotulo: "Configurações" }] : []),
    { href: "/emendas/portal", rotulo: "Portal público", selo: alertasPortal },
  ];

  const barraRecolhida = (await cookies()).get(COOKIES_BARRA.emendas)?.value === "1";
  const cabecalho = (
    <CabecalhoHub
      usuario={ctx.usuario}
      modulo={modulo}
      contexto={
        exercicioAtual && (
          <React.Suspense fallback={null}>
            <SeletorExercicio exercicios={exercicios.map((e) => ({ ano: e.ano, situacao: e.situacao }))} atual={exercicioAtual.ano} />
          </React.Suspense>
        )
      }
    />
  );
  const aviso = exercicioAtual && (
    <React.Suspense fallback={null}>
      <AvisoExercicioEncerrado exercicios={exercicios.map((e) => ({ ano: e.ano, situacao: e.situacao }))} atual={exercicioAtual.ano} />
    </React.Suspense>
  );

  return (
    <div className="emd min-h-dvh bg-slate-50 print:bg-white" style={estiloModulo(MODULOS.emendas)}>
      {cabecalho}
      {/* Telas estreitas: a faixa de abas de sempre. Telas largas: barra lateral (mesmos itens, agrupados). */}
      <div className="lg:hidden">
        <NavModulo contexto={exercicioAtual && <SeletorExercicio exercicios={exercicios.map((e) => ({ ano: e.ano, situacao: e.situacao }))} atual={exercicioAtual.ano} claro />} itens={itens} rotuloAria="Seções do módulo Emendas" largura={LARGURA_MODULO} />
      </div>
      <div className="mx-auto flex max-w-[110rem] gap-4 px-3 py-2 sm:px-5 sm:py-2.5 print:block print:max-w-none print:p-0">
        <BarraLateral
          modulo="emendas"
          grupos={gruposEmendas(itens)}
          rotuloAria="Seções do módulo Emendas"
          tour="nav-emendas"
          recolhidaInicial={barraRecolhida}
          atalhoExterno={{ href: "/transparencia/emendas?previa=1", rotulo: "Ver portal público", dica: "Ver o portal como o público vê" }}
        />
        <main id="conteudo" className="min-w-0 flex-1 print:max-w-none print:p-0">
          <AjusteDeRolagem />
          <VoltarAoTopo />
          <AvisoConexao />
          <AvisoRestrito />
          {aviso}
          <ProvedorCatalogo catalogo={catalogo}>
            {/* A faixa do prazo aparece na linha dos filtros de cada tela (TopoDaArea); no Painel, na faixa da meta legal. */}
            {exercicioAtual ? <ProvedorPrazo promessa={prazoDeEmpenho(exercicioAtual)} ano={exercicioAtual.ano}>{children}</ProvedorPrazo> : children}
          </ProvedorCatalogo>
        </main>
      </div>
      {/* Notas sobre a tela e aviso na entrada: camadas fixas, fora da grade (nunca empurram o conteúdo). */}
      <React.Suspense fallback={null}>
        <CamadaNotas />
      </React.Suspense>
      <AvisoEntrada />
    </div>
  );
}
