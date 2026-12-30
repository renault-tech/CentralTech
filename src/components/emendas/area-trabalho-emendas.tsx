"use client";

import { TituloNoCabecalho } from "@/components/modulo/titulo-no-cabecalho";
import * as React from "react";
import { baseDeExecucao } from "@/lib/emendas/estado-financeiro";
import Link from "next/link";
import { Plus, SearchX } from "lucide-react";

import { BarraFases, macrosDoResumo } from "@/components/emendas/barra-fases";
import { useCatalogo } from "@/components/emendas/catalogo-etapas";
import { CategoriaSelo } from "@/components/emendas/categoria-selo";
import { categoriaRedundante } from "@/lib/emendas/categorias";
import { rotuloContagemNotas } from "@/lib/emendas/anotacoes";
import { SeloCumprida, SeloRestos } from "@/components/emendas/selo-cumprida";
import { HoverAndamento } from "@/components/emendas/hover-andamento";
import { MenuExportar } from "@/components/emendas/menu-exportar";
import { PREFERENCIA_PADRAO, comOpcoesExecutivo, type PreferenciaExportacao } from "@/lib/emendas/opcoes-exportacao";
import { EscolherColunas, comColunas, lerColunasGuardadas } from "@/components/emendas/escolher-colunas";
import { VoltarAoTopo } from "@/components/modulo/voltar-ao-topo";
import { CabecalhoLista } from "@/components/modulo/cabecalho-lista";
import { CLASSE_CAMPO } from "@/components/modulo/controles";
import { DoisGraficos } from "@/components/modulo/dois-graficos";
import { AbasDeTipo, TopoDaArea } from "@/components/emendas/topo-da-area";
import { EspacoTrabalho } from "@/components/modulo/espaco-trabalho";
import { PainelDetalheEmenda, preCarregarEmenda, type AtualizacaoEmenda } from "@/components/emendas/painel-detalhe-emenda";
import { FaixaIndicadores, GraficoFiltro } from "@/components/emendas/grafico-filtro";
import { chipsDosFiltros } from "@/components/emendas/painel-lista";
import { SeloPendencias, TipoSelo } from "@/components/emendas/tipo-selo";
import { Chip, SeloEtapa } from "@/components/emendas/ui";
import { useFiltrosUrl } from "@/components/modulo/use-filtros-url";
import { ORDEM_TIPOS, TIPOS_EXECUCAO, tipoDaEmenda } from "@/lib/emendas/fases";
import { ordenarEmendasLista } from "@/lib/emendas/ordenacao-lista";
import { filtrarEmendasLista, lerFiltrosLista, paramsDeExportacao } from "@/lib/emendas/painel-lista";
import { brl, etapasEmOrdem, numeroVereador } from "@/lib/emendas/regras";
import type { ResumoLinha } from "@/lib/emendas/resumo";
import { mostrarEscolhido } from "@/lib/modulo/mostrar-escolhido";
import { usePrimeiraLeva } from "@/lib/modulo/use-primeira-leva";
import { cn } from "@/lib/utils";
import type { EmendaResumo } from "@/types/emendas";
import { Valor } from "@/components/modulo/valor-exato";

/** Motivo do impedimento no selo da linha (o status "Impedida" já aparece acima): tipo, ou "N impedimentos" se há mais de um. */
function motivoDoSelo(tipos: string[] | undefined, quantidade: number): string {
  const unicos = Array.from(new Set(tipos ?? []));
  if (quantidade > 1 && unicos.length !== 1) return `${quantidade} impedimentos`;
  const nome: Record<string, string> = { tecnico: "Impedimento técnico", legal: "Impedimento legal", recusa: "Recusa da entidade" };
  return (unicos[0] && nome[unicos[0]]) || "Impedimento";
}

const SEM_ATUALIZACOES: Record<string, AtualizacaoEmenda> = {};

type PropsLinha = { notas: number; r: EmendaResumo; res: ResumoLinha | undefined; sel: boolean; primeiraSemSelecao: boolean; catalogo: ReturnType<typeof useCatalogo>; escolher: (id: string) => void };

/** Uma linha da lista. Memoizada: escolher uma emenda só refaz a linha que perdeu e a que ganhou a seleção, não as 200 e tantas. */
const LinhaEmenda = React.memo(function LinhaEmenda({ notas, r, res, sel, primeiraSemSelecao, catalogo, escolher }: PropsLinha) {
  const tipo = tipoDaEmenda(r);
  const cor = TIPOS_EXECUCAO[tipo].cor;
  return (
        <div
          key={r.id}
          id={`emenda-${r.id}`}
          data-id={r.id}
          role="option"
          aria-selected={sel}
          tabIndex={sel || primeiraSemSelecao ? 0 : -1}
          onPointerEnter={() => {
            // Pré-carga: parado sobre a linha por um instante, os detalhes já vêm antes do clique.
            if (sel) return;
            const t = setTimeout(() => preCarregarEmenda(r.id), 180);
            const cancelar = () => clearTimeout(t);
            document.getElementById(`emenda-${r.id}`)?.addEventListener("pointerleave", cancelar, { once: true });
          }}
          onClick={(ev) => {
            if ((ev.target as HTMLElement).closest("button,input,select")) return;
            const link = (ev.target as HTMLElement).closest("a");
            if (link && link.dataset.abrir !== "1") return;
            if (ev.metaKey || ev.ctrlKey) return window.open(`/emendas/${r.id}`, "_blank", "noopener");
            ev.preventDefault();
            escolher(r.id);
          }}
          onKeyDown={(ev) => {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              escolher(r.id);
            }
          }}
          style={{ ["--tipo" as string]: res?.cumprida ? "#059669" : res?.restos ? "#2563EB" : cor }}
          className={cn(res?.cumprida && "bg-gradient-to-r from-emerald-50/70 to-transparent", res?.restos && "bg-gradient-to-r from-blue-50/70 to-transparent", "emd-item group relative grid cursor-pointer grid-cols-[2.25rem_minmax(0,1fr)_auto] items-start gap-x-2.5 border-b border-slate-100 py-3 pl-4 pr-4 outline-none", sel && "emd-item-sel")}
        >
          <span aria-hidden className="emd-item-faixa absolute inset-y-2 left-0 w-1.5 rounded-r-full" style={{ backgroundColor: res?.cumprida ? "#059669" : res?.restos ? "#2563EB" : cor }} />
          <span className="pt-0.5 font-mono text-xs tabular-nums text-slate-500">{r.numero}</span>
          <div className="min-w-0">
            {res && res.total > 0 ? (
                  <HoverAndamento emenda={r} resumo={res} as="div">
                    <Link href={`/emendas/${r.id}`} data-abrir="1" tabIndex={-1} className="line-clamp-2 text-[0.875rem] font-medium leading-snug text-cataguases-marinho">
              {r.objeto}
            </Link>
                  </HoverAndamento>
                ) : (
                  <Link href={`/emendas/${r.id}`} data-abrir="1" tabIndex={-1} className="line-clamp-2 text-[0.875rem] font-medium leading-snug text-cataguases-marinho">
              {r.objeto}
            </Link>
                )}
            <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
              <TipoSelo tipo={tipo} texto />
              {r.beneficiario_categoria && !categoriaRedundante(tipo, r.beneficiario_categoria) && (
                <>
                  {" · "}
                  <CategoriaSelo categoria={r.beneficiario_categoria} tipo={tipo} texto />
                </>
              )}
              {r.saude && r.beneficiario_categoria !== "saude_sus" && (
                <>
                  {" · "}
                  <span className="font-semibold text-green-800">Saúde</span>
                </>
              )}
              {" · "}
              {r.beneficiario_nome ? `${r.beneficiario_nome} · ` : ""}
              {numeroVereador(r.vereador_numero)} {r.vereador_nome} · {r.secretaria_nome}
            </p>
            {res && res.total > 0 && (
              <HoverAndamento emenda={r} resumo={res} className="block max-w-full min-w-0">
                <BarraFases macros={macrosDoResumo(res)} cancelada={r.situacao === "cancelada"} encerrada={res.impedimentoConcluido} className="mt-1.5" />
              </HoverAndamento>
            )}
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {/* Tipo, categoria e Saúde viram texto colorido na linha de apoio; aqui ficam só as pílulas que pedem ação. */}
              {r.remanejada && <Chip tom="amarelo">Remanejada</Chip>}
              <SeloPendencias quantidade={res?.abertas ?? 0} gravidade={res?.gravidade ?? null} itens={res?.pendencias} />
              {notas > 0 && (
                <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[0.75rem] font-semibold text-amber-900" title="Há nota ou aviso nesta emenda">
                  <span aria-hidden>📝</span> {rotuloContagemNotas(notas)}
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5 self-stretch">
            <span className="whitespace-nowrap text-[0.875rem] font-semibold tabular-nums text-cataguases-marinho">{brl(r.valor)}</span>
            <SeloEtapa simples etapa={r.etapa} situacao={r.situacao} catalogo={catalogo} financeiro={{ valor: r.valor, empenhado: r.empenhado, pago: r.pago, regras: res?.regras }} />
            {/* No canto direito, na mesma linha dos selos da esquerda (fica no pé da coluna). */}
            <span className="mt-auto flex flex-col items-end gap-1">
              {r.impedimentos_abertos > 0 && res?.impedimentoConcluido && (
                <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[0.75rem] font-semibold text-emerald-900" title="Impedimento: o processo foi cumprido até a ciência do vereador (aba Documentos)">
                  <span aria-hidden>✓</span> Impedimento concluído
                </span>
              )}
              {r.impedimentos_abertos > 0 && !res?.impedimentoConcluido && (
                <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[0.75rem] font-semibold text-amber-900" title="Há impedimento em aberto, com documento justificando (aba Documentos)">
                  <span aria-hidden>⛔</span> {motivoDoSelo(res?.impedimentoTipos, r.impedimentos_abertos)}
                </span>
              )}
              <SeloRestos restos={res?.restos} />
              <SeloCumprida cumprida={res?.cumprida} />
            </span>
          </div>
        </div>
  );
});

/**
 * Área de trabalho da lista de Emendas (telas largas): a página não rola, cada painel rola por dentro.
 *   1. Sem emenda escolhida: gráficos e filtros à esquerda, lista à direita.
 *   2. Ao escolher uma emenda: os gráficos recolhem numa faixa, a lista desliza para o lugar deles e o resumo da emenda
 *      abre à direita. Os filtros continuam valendo (chips no topo da lista); a faixa devolve os gráficos.
 * Em telas estreitas vale o empilhado de sempre e tocar numa emenda abre a página dela.
 */
export function AreaTrabalhoEmendas({ emendas: emendasServidor, resumos: resumosServidor, ano, podeCriar, notasPorEmenda = {}, preferenciaExportacao = PREFERENCIA_PADRAO }: { preferenciaExportacao?: PreferenciaExportacao; emendas: EmendaResumo[]; resumos: Record<string, ResumoLinha>; ano: number; podeCriar: boolean; /** Notas abertas por emenda (etiqueta âmbar). */ notasPorEmenda?: Record<string, number> }) {
  // Depois de gravar, a emenda recalculada entra aqui na hora; quando o servidor devolve a lista nova (revalidação em segundo
  // plano) as atualizações locais são descartadas, porque a lista já as traz.
  const [locais, setLocais] = React.useState<{ base: EmendaResumo[]; mapa: Record<string, AtualizacaoEmenda> }>({ base: emendasServidor, mapa: {} });
  const mapaLocal = locais.base === emendasServidor ? locais.mapa : SEM_ATUALIZACOES;
  const temLocais = Object.keys(mapaLocal).length > 0;
  const emendas = React.useMemo(() => (temLocais ? emendasServidor.map((e) => mapaLocal[e.id]?.emenda ?? e) : emendasServidor), [emendasServidor, mapaLocal, temLocais]);
  const resumos = React.useMemo(() => {
    if (!temLocais) return resumosServidor;
    const r = { ...resumosServidor };
    for (const [id, a] of Object.entries(mapaLocal)) r[id] = a.resumo;
    return r;
  }, [resumosServidor, mapaLocal, temLocais]);
  const atualizarLinha = React.useCallback(
    (id: string, dados: AtualizacaoEmenda) => setLocais((ant) => ({ base: emendasServidor, mapa: { ...(ant.base === emendasServidor ? ant.mapa : {}), [id]: dados } })),
    [emendasServidor]
  );
  const catalogo = useCatalogo();
  const { params, definir: definirUrl } = useFiltrosUrl("emendas-lista", String(ano));
  const busca = params.get("q") ?? "";
  // Os filtros ganham uma identidade estável: escolher uma emenda (parâmetro `e`) não os muda, então gráficos e ordenação não são refeitos.
  const fTexto = JSON.stringify({ ...lerFiltrosLista((k) => params.get(k), busca), ordem: params.get("ordem") ?? "numero" });
  const f = JSON.parse(fTexto) as ReturnType<typeof lerFiltrosLista> & { ordem: string };
  const escolhidaId = params.get("e") ?? "";
  const escolhida = escolhidaId ? emendas.find((e) => e.id === escolhidaId) : undefined;
  const aberto = !!escolhida;
  // Painel expandido (ocupa a largura toda): guarda a emenda expandida, então trocar de emenda ou fechar volta ao normal.
  const [expandidaId, setExpandidaId] = React.useState("");
  const expandido = aberto && expandidaId === escolhidaId;

  const definir = React.useCallback((m: Record<string, string>) => definirUrl(m), [definirUrl]);

  // O compilador do React guarda estes cálculos pelas entradas: sem mudança de filtro ou de dados (ex.: só escolher uma emenda), nada é refeito.
  const filtradas = filtrarEmendasLista(emendas, resumos, f);
  const semTipo = filtrarEmendasLista(emendas, resumos, f, ["t"]);
  const todasEtapas = etapasEmOrdem(catalogo, new Set(emendas.map((r) => r.etapa)));
  const ordenadas = ordenarEmendasLista(filtradas, f.ordem, f.q, resumos, todasEtapas.map((e) => e.chave));
  const leva = usePrimeiraLeva(escolhidaId ? ordenadas.findIndex((e) => e.id === escolhidaId) : -1);
  const total = baseDeExecucao(filtradas);
  const chips = chipsDosFiltros(f, emendas, catalogo);
  const paineisDeGraficos = (
    <>
      <FaixaIndicadores emendas={emendas} resumos={resumos} filtros={f} definir={definir} />
      <DoisGraficos
        filtros={chips.length}
        aoLimpar={limparTudo}
        cima={<GraficoFiltro emendas={emendas} resumos={resumos} filtros={f} definir={definir} visaoInicial="tipo" />}
        baixo={<GraficoFiltro emendas={emendas} resumos={resumos} filtros={f} definir={definir} visaoInicial="vereador" />}
      />
    </>
  );

  // A altura da área é o que sobra da janela: nada de rolar a página para ver o resultado do filtro.
  const listaRef = React.useRef<HTMLDivElement>(null);

  const escolher = React.useCallback((id: string) => definir({ e: id }), [definir]);
  function fechar() {
    definir({ e: "" });
  }

  // A seleção rola até ficar visível na lista.
  React.useEffect(() => {
    if (!escolhidaId) return;
    return mostrarEscolhido(() => listaRef.current, escolhidaId);
  }, [escolhidaId]);

  function teclasDaLista(ev: React.KeyboardEvent) {
    if (ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return;
    const itens = Array.from(listaRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
    if (itens.length === 0) return;
    ev.preventDefault();
    const atual = itens.findIndex((i) => i === document.activeElement || i.dataset.id === escolhidaId);
    const prox = Math.min(itens.length - 1, Math.max(0, atual + (ev.key === "ArrowDown" ? 1 : -1)));
    const alvo = itens[prox];
    alvo.focus();
    alvo.scrollIntoView({ block: "nearest", behavior: "smooth" });
    if (aberto) definir({ e: alvo.dataset.id ?? "" });
  }

  // Mesma lista de filtros da tela (inclui pendência, ordem...): o arquivo sai com as MESMAS emendas da lista.
  const exportar = paramsDeExportacao((k) => params.get(k), ano, busca);
  const [pref, setPref] = React.useState<PreferenciaExportacao>(preferenciaExportacao);
  const colunas = pref.colunas;
  const setColunas = (c: string[] | null) => setPref((p) => ({ ...p, colunas: c }));
  const [escolhendoColunas, setEscolhendoColunas] = React.useState(false);
  React.useEffect(() => {
    // escolha antiga guardada só neste navegador: vale até a pessoa salvar na conta
    const antiga = lerColunasGuardadas();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (antiga && !preferenciaExportacao.colunas) setColunas(antiga);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function limparTudo() {
    definir({ v: "", s: "", etapa: "", p: "", situacao: "", fin: "", sd: "", cat: "", rem: "", pe: "", numeros: "", q: "" });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <TituloNoCabecalho titulo={`Emendas de ${ano}`} />
      <TopoDaArea>
        <AbasDeTipo valor={f.t} aoMudar={(t) => definir({ t })} contagens={{ "": semTipo.length, ...Object.fromEntries(ORDEM_TIPOS.map((t) => [t, semTipo.filter((r) => tipoDaEmenda(r) === t).length])) }} />
      </TopoDaArea>

      <EspacoTrabalho
        aberto={aberto}
        expandido={expandido}
        aoFechar={fechar}
        aoRecolher={() => setExpandidaId("")}
        aoExpandir={() => setExpandidaId(expandido ? "" : escolhidaId)}
        filtrosAtivos={chips.length}
        rotuloLista="Lista de emendas"
        rotuloDetalhe="Resumo da emenda"
        graficos={paineisDeGraficos}
        lista={
          <>
          <CabecalhoLista
            busca={busca}
            aoBuscar={(t) => definirUrl({ q: t }, true)}
            placeholder="Buscar objeto, beneficiário ou vereador"
            controles={
              <select aria-label="Ordenar por" title="Ordenar por" className={`${CLASSE_CAMPO} w-[9.5rem] shrink`} value={f.ordem} onChange={(e) => definir({ ordem: e.target.value === "numero" ? "" : e.target.value })}>
                <option value="numero">Ordem: número</option>
                <option value="valor">Maior valor</option>
                <option value="vereador">Vereador</option>
                <option value="etapa">Etapa (mais adiantadas)</option>
                <option value="andamento">Maior % de andamento</option>
                <option value="atrasadas">Menor % de andamento</option>
                <option value="parada">Mais tempo sem mudança</option>
              </select>
            }
            acoes={
              <>
                <MenuExportar
                  compacto
                  opcoes={[
                    { rotulo: "PDF com gráficos", detalhe: "Indicadores, gráficos e a lista do recorte atual", href: comOpcoesExecutivo(`/emendas/exportar?${exportar}&formato=executivo`, pref, pref.tabela) },
                    { rotulo: "PDF só gráficos", detalhe: "Para apresentar ao prefeito, sem a tabela", href: comOpcoesExecutivo(`/emendas/exportar?${exportar}&formato=executivo`, pref, false) },
                    { rotulo: "PDF da lista", detalhe: "Lista resumida para imprimir ou enviar", href: comColunas(`/emendas/exportar?${exportar}&formato=pdf`, colunas) },
                    { rotulo: "Excel (.xlsx)", detalhe: "Planilha completa, com execução e parceria", href: comColunas(`/emendas/exportar?${exportar}`, colunas) },
                    { rotulo: "Escolher o que exportar…", detalhe: colunas ? `${colunas.length} colunas escolhidas; também gráficos do PDF` : "Colunas do PDF da lista e do Excel, e gráficos do PDF", aoClicar: () => setEscolhendoColunas(true) },
                  ]}
                />
                {escolhendoColunas && <EscolherColunas inicial={pref} aoSalvar={(p) => { setPref(p); setEscolhendoColunas(false); }} aoFechar={() => setEscolhendoColunas(false)} />}
                {podeCriar && (
                  <Link href="/emendas/nova" title="Nova emenda" className="inline-flex min-h-10 items-center sm:min-h-7 gap-1 rounded-lg bg-[color:var(--modulo-texto)] px-2 text-[0.75rem] font-semibold text-white no-underline transition-colors hover:opacity-90">
                    <Plus className="h-3.5 w-3.5" aria-hidden />
                    <span className="max-2xl:sr-only">Nova emenda</span>
                  </Link>
                )}
              </>
            }
            contagem={
              <>
                <strong className="font-semibold text-cataguases-marinho">{ordenadas.length}</strong> de {emendas.length} emendas · <Valor v={total.valor} rotulo="Valor a executar" /> a executar{total.impedido > 0 && <span className="text-slate-500"> · {total.impedidas} impedida{total.impedidas > 1 ? "s" : ""} (<Valor v={total.impedido} rotulo="Fora da conta" />)</span>}
              </>
            }
            chips={chips}
            aoTirar={(c) => definir({ [c]: "" })}
            aoLimpar={limparTudo}
          />

          <div className="relative flex min-h-0 flex-1 flex-col">
          <div ref={listaRef} role="listbox" aria-label="Emendas" aria-activedescendant={escolhidaId ? `emenda-${escolhidaId}` : undefined} onKeyDown={teclasDaLista} className="emd-lista min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {ordenadas.length === 0 && (
              <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><SearchX className="h-5 w-5" aria-hidden /></span>
                <p className="text-sm font-medium text-cataguases-marinho">Nenhuma emenda encontrada com esses filtros.</p>
                <button type="button" onClick={limparTudo} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-cataguases-marinho hover:bg-slate-50">Limpar filtros</button>
              </div>
            )}
            {ordenadas.slice(0, leva).map((r) => (
              <LinhaEmenda key={r.id} notas={notasPorEmenda[r.id] ?? 0} r={r} res={resumos[r.id]} sel={r.id === escolhidaId} primeiraSemSelecao={!escolhidaId && r === ordenadas[0]} catalogo={catalogo} escolher={escolher} />
            ))}
          </div>
          <VoltarAoTopo alvoRef={listaRef} />
          </div>
          </>
        }
        detalhe={
          escolhida && (
            <PainelDetalheEmenda
              emendaId={escolhida.id}
              emenda={escolhida}
              resumo={resumos[escolhida.id]}
              aoFechar={fechar}
              expandido={expandido}
              aoExpandir={() => setExpandidaId(expandido ? "" : escolhida.id)}
              aoAtualizar={atualizarLinha}
            />
          )
        }
      />
    </div>
  );
}
