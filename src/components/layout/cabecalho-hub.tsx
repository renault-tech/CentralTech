import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Inbox, LogOut, Settings, Sparkles } from "lucide-react";

import { Brasao } from "@/components/brasao";
import { AlternarTema } from "@/components/layout/alternar-tema";
import { ControleZoom } from "@/components/layout/controle-zoom";
import { BotaoAjuda } from "@/components/ajuda/botao-ajuda";
import { sair } from "@/lib/actions/auth";
import { contarSolicitacoesPendentes } from "@/lib/dados/solicitacoes";
import { contarFeedbackNovos, podeGerirFeedback } from "@/lib/dados/feedback";
import { BotaoFeedback } from "@/components/feedback/botao-feedback";
import { SinoNotificacoes } from "@/components/notificacoes/sino";
import { CLASSE_CONTADOR_CABECALHO, CLASSE_LINK_CABECALHO } from "@/components/layout/cabecalho-estilos";
import { BoasVindasDesign } from "@/components/ajuda/boas-vindas-design";
import { AvisoNovidade } from "@/components/ajuda/aviso-novidade";
import { EspacoDoTitulo } from "@/components/modulo/titulo-no-cabecalho";
import { SincronizarPreferencias } from "@/components/layout/sincronizar-preferencias";
import { lerPreferencias } from "@/lib/dados/preferencias";
import type { UsuarioHub } from "@/types/database";
import { palavra, qtd } from "@/lib/plural";

/**
 * Cabeçalho do Hub — usado em TODAS as telas autenticadas (Início, Configurações, Novidades e os
 * módulos). Padrão único: faixa de 3 px na cor do módulo, brasão, "← Central" e o nome do módulo à
 * esquerda; à direita, nesta ordem: Novidades, Configurações, Feedback (gestão) · sino, megafone,
 * ajuda · usuário, Sair. Todos os controles saem de `cabecalho-estilos.ts`. Antes cada página inventava
 * a própria navegação (ou não tinha nenhuma: Configurações não tinha
 * nenhum jeito de voltar sem o botão "Voltar" do navegador — achado real
 * testando como usuário). Clicar no brasão/nome sempre leva à Início
 * (mesmo padrão já aplicado dentro de cada módulo).
 */
function iniciais(nome: string) {
  const p = nome.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}

export async function CabecalhoHub({
  usuario,
  modulo,
  contexto,
}: {
  usuario: UsuarioHub;
  /** Controle do contexto do módulo (ex.: exercício), à direita do nome dele. */
  contexto?: ReactNode;
  /** Módulo interno (Emendas, Frotas): faixa do topo na cor dele e o nome do módulo ao lado de
   * "← Central" — mesmo padrão de header de todos os apps (faixa de 3px na cor do app). */
  modulo?: { nome: string; cor: string; app?: "emendas" | "frotas" | "imoveis" };
}) {
  // Pedido do usuário: "preciso ser avisado no hub que há pedido pendente". O selo fica no próprio
  // link de Configurações (visível em toda tela) e o link leva direto à lista de pedidos.
  // Quem não é admin do Hub pode gerir feedback (admin/diretor do Compras), então a contagem de
  // feedback roda junto e é descartada para quem não gerencia.
  const [pendentes, gerenciaFeedback, feedbackContado, preferencias] = await Promise.all([
    usuario.admin_hub ? contarSolicitacoesPendentes() : Promise.resolve(0),
    podeGerirFeedback(),
    contarFeedbackNovos(),
    lerPreferencias(),
  ]);
  return (
    <>
      <SincronizarPreferencias salvas={preferencias} />
      <BoasVindasDesign app="hub" jaVisto={!!preferencias?.boasVindasVistas} />
      <AvisoNovidade vistos={preferencias?.avisosVistos ?? []} boasVindasVistas={!!preferencias?.boasVindasVistas} />
      <CabecalhoVisual
        usuario={usuario}
        modulo={modulo}
        contexto={contexto}
        pendentes={pendentes}
        gerenciaFeedback={gerenciaFeedback}
        feedbackNovos={gerenciaFeedback ? feedbackContado : 0}
      />
    </>
  );
}

/** A parte visual do cabeçalho, sem acesso a dados (por isso dá para renderizá-la em teste de tela). */
export function CabecalhoVisual({
  usuario,
  modulo,
  contexto,
  pendentes,
  gerenciaFeedback,
  feedbackNovos,
}: {
  usuario: Pick<UsuarioHub, "id" | "nome" | "admin_hub">;
  modulo?: { nome: string; cor: string; app?: "emendas" | "frotas" | "imoveis" };
  contexto?: ReactNode;
  pendentes: number;
  gerenciaFeedback: boolean;
  feedbackNovos: number;
}) {
  return (
    <header
      className="cabecalho-escuro tema-fixo relative border-b border-t-[3px] border-b-slate-200 border-t-[#E9A63B] bg-cataguases-marinho text-white print:hidden"
      style={modulo ? { borderTopColor: modulo.cor } : undefined}
    >
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-cataguases-marinho"
      >
        Pular para o conteúdo
      </a>
      {/* Só existe nas telas com lista (CSS `.pular-lista`): vai direto a ela, sem passar pelo menu e pelos gráficos. */}
      <div className="pular-lista">
        <a
          href="#lista"
          className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-cataguases-marinho"
        >
          Ir para a lista
        </a>
      </div>
      <div className="flex flex-nowrap items-center justify-between gap-x-3 px-4 py-1.5 sm:px-6 sm:py-1">
        {modulo ? (
          /* Dentro de um módulo: brasão, "← Central" (volta à Central) e o nome do módulo com a cor dele. */
          <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-x-2 sm:gap-x-3">
            <Link href="/" aria-label="Central Cataguases, início" className="hidden rounded-lg p-0.5 transition-opacity duration-200 hover:opacity-85 sm:block" data-tour="marca-hub">
              <Brasao tamanho={32} />
            </Link>
            <Link href="/" aria-label="Voltar para a Central" className={`${CLASSE_LINK_CABECALHO} border border-white/20 pl-2.5`}>
              <ArrowLeft className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Central</span>
            </Link>
            <span aria-hidden className="hidden h-6 w-px bg-white/20 sm:block" />
            <p className="flex min-w-0 flex-1 items-center gap-2 text-base font-semibold leading-tight sm:flex-none">
              <span aria-hidden className="h-2.5 w-2.5 flex-none rounded-full" style={{ backgroundColor: modulo.cor }} />
              <span className="truncate max-sm:sr-only">{modulo.nome}</span>
            </p>
            {contexto && (
              <>
                <span aria-hidden className="hidden h-6 w-px bg-white/20 lg:block" />
                {/* Abaixo de 1024 px ele vai para a linha das seções (NavModulo): aqui ficava por baixo dos ícones. */}
                <div className="hidden lg:contents">{contexto}</div>
              </>
            )}
            {/* Título da tela (levado até aqui por <TituloNoCabecalho>), sem gastar uma faixa na página. */}
            <EspacoDoTitulo />
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-3">
          <Link href="/" aria-label="Central Cataguases, início" className="flex flex-none items-center gap-3 rounded-lg transition-opacity duration-200 hover:opacity-85" data-tour="marca-hub">
            <Brasao tamanho={32} />
            <div className="hidden sm:block">
              <p className="text-sm font-semibold leading-tight">Central Cataguases</p>
              <p className="text-[0.75rem] leading-tight text-slate-300">Prefeitura de Cataguases</p>
            </div>
          </Link>
          <EspacoDoTitulo />
          </div>
        )}

        <nav aria-label="Avisos e conta" className="flex flex-none flex-nowrap items-center justify-end gap-0.5 sm:gap-1">
          <Link href="/novidades" data-tour="link-novidades" className={`${CLASSE_LINK_CABECALHO} hidden sm:inline-flex`} title="Novidades">
            <Sparkles className="h-5 w-5 2xl:hidden" aria-hidden strokeWidth={1.8} />
            <span className="sr-only 2xl:not-sr-only">Novidades</span>
          </Link>
          {usuario.admin_hub && (
            <Link
              href={pendentes > 0 ? "/configuracoes/solicitacoes" : "/configuracoes"}
              className={CLASSE_LINK_CABECALHO}
              title={pendentes > 0 ? `${qtd(pendentes, "pedido")} de acesso aguardando decisão` : undefined}
            >
              <Settings className="h-5 w-5 2xl:hidden" aria-hidden strokeWidth={1.8} />
              <span className="sr-only 2xl:not-sr-only">Configurações</span>
              {pendentes > 0 && (
                <span className={CLASSE_CONTADOR_CABECALHO}>
                  {pendentes}
                  <span className="sr-only"> {palavra(pendentes, "pedido de acesso pendente", "pedidos de acesso pendentes")}</span>
                </span>
              )}
            </Link>
          )}
          {gerenciaFeedback && (
            <Link
              href="/feedback"
              className={`${CLASSE_LINK_CABECALHO} hidden sm:inline-flex`}
              title={feedbackNovos > 0 ? `${qtd(feedbackNovos, "feedback novo", "feedbacks novos")}` : undefined}
            >
              <Inbox className="h-5 w-5 2xl:hidden" aria-hidden strokeWidth={1.8} />
              <span className="sr-only 2xl:not-sr-only">Feedback</span>
              {feedbackNovos > 0 && (
                <span className={CLASSE_CONTADOR_CABECALHO}>
                  {feedbackNovos}
                  <span className="sr-only"> {palavra(feedbackNovos, "feedback novo", "feedbacks novos")}</span>
                </span>
              )}
            </Link>
          )}
          <span aria-hidden className="mx-1 hidden h-6 w-px bg-white/15 sm:block" />
          <SinoNotificacoes usuarioId={usuario.id} />
          <BotaoFeedback appInicial={modulo?.app ?? "hub"} />
          <BotaoAjuda />
          <span className="hidden sm:contents">
            <AlternarTema />
            <ControleZoom />
          </span>
          <span aria-hidden className="mx-1 hidden h-6 w-px bg-white/15 sm:block" />
          <Link href="/conta" className={`${CLASSE_LINK_CABECALHO} max-w-[14rem]`} title={`Minha conta · ${usuario.nome}`}>
            <span className="truncate 2xl:hidden" aria-hidden>{iniciais(usuario.nome)}</span>
            <span className="sr-only truncate 2xl:not-sr-only">{usuario.nome}</span>
          </Link>
          <form action={sair}>
            <button type="submit" className={CLASSE_LINK_CABECALHO}>
              <LogOut className="h-5 w-5 2xl:hidden" aria-hidden strokeWidth={1.8} />
              <span className="sr-only 2xl:not-sr-only">Sair</span>
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
