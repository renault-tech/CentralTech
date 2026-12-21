"use client";

import { baseCurta } from "@/lib/emendas/base-legal";
import { CaixaInfo, CaixaNota, CaixaTitulo } from "@/components/modulo/caixa-info";
import * as React from "react";

import { CabecalhoLista } from "@/components/modulo/cabecalho-lista";
import { CLASSE_CAMPO } from "@/components/modulo/controles";
import { AbasDeTipo, TopoDaArea } from "@/components/emendas/topo-da-area";
import { EspacoTrabalho } from "@/components/modulo/espaco-trabalho";
import { MenuExportar } from "@/components/emendas/menu-exportar";
import { DialogoColunas } from "@/components/modulo/dialogo-colunas";
import { useColunasLocais } from "@/components/modulo/use-colunas-locais";
import { CHAVE_COLUNAS_PENDENCIAS, COLUNAS_PENDENCIAS } from "@/lib/emendas/colunas-listas";
import { PainelDetalheEmenda } from "@/components/emendas/painel-detalhe-emenda";
import { PainelPendencias, chipsDePendencias, removerFiltroPendencia } from "@/components/emendas/painel-pendencias";
import { VoltarAoTopo } from "@/components/modulo/voltar-ao-topo";
import { TipoSelo } from "@/components/emendas/tipo-selo";
import { useFiltrosUrl } from "@/components/modulo/use-filtros-url";
import { normalizarTexto, pontuarBusca } from "@/lib/emendas/painel-lista";
import { abaDaRegra, docsDoFiltro, filtrarPendencias, lerFiltros, textoDaLinha, type EmendaPainel, type LinhaDocFaltando, type LinhaPendencia } from "@/lib/emendas/painel-pendencias";
import { ORDEM_TIPOS } from "@/lib/emendas/fases";
import { NOME_GRAVIDADE, type Gravidade } from "@/lib/emendas/pendencias";
import { brl, dataBr } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";

export type { LinhaPendencia };

const COR: Record<Gravidade, string> = { alta: "#B91C1C", media: "#B45309", baixa: "#64748B" };
const POR_PAGINA = 40;

/**
 * Pendências no padrão da área de trabalho: o painel de gráficos filtra, a lista responde ao lado e, ao escolher uma pendência,
 * a emenda abre à direita (na aba Pendências) sem sair da lista.
 */
export function ListaPendencias({ linhas, docs, emendas, secretarias, vereadores = [], ano }: { linhas: LinhaPendencia[]; docs: LinhaDocFaltando[]; emendas: EmendaPainel[]; secretarias: { id: string; nome: string }[]; vereadores?: { id: string; nome: string }[]; ano: number }) {
  const { params, definir: definirUrl } = useFiltrosUrl("emendas-pendencias", String(ano));
  const [limite, setLimite] = React.useState(POR_PAGINA);
  const [expandidaId, setExpandidaId] = React.useState("");
  const listaRef = React.useRef<HTMLUListElement>(null);
  const busca = params.get("q") ?? "";
  // Identidade estável enquanto os filtros não mudam: escolher uma emenda (`e`) não refaz gráficos nem a lista.
  const fTexto = JSON.stringify(lerFiltros((k) => params.get(k)));
  const f = JSON.parse(fTexto) as ReturnType<typeof lerFiltros>;
  const escolhidaId = params.get("e") ?? "";
  // Pendência clicada: define a aba que a emenda abre (documento → Documentos, financeira → Financeiro…).
  const [regraEscolhida, setRegraEscolhida] = React.useState("");
  const aberto = !!escolhidaId;
  const expandido = aberto && expandidaId === escolhidaId;
  const definir = (m: Record<string, string>) => {
    setLimite(POR_PAGINA);
    definirUrl(m);
  };

  const totalJustificadas = linhas.filter((l) => l.justificativa).length;
  const achadas = filtrarPendencias(linhas, { ...f, q: busca });
  // Com texto na busca, a emenda cujo número é o digitado vem primeiro, depois as mais parecidas; sem busca, a ordem de sempre.
  const textoBusca = normalizarTexto(busca.trim());
  const filtradas = textoBusca
    ? achadas
        .map((l, i) => ({ l, i, p: pontuarBusca({ numero: l.numero, objeto: l.objeto, outros: [l.secretaria, l.vereador ?? "", textoDaLinha(l)] }, textoBusca) }))
        .sort((a, b) => b.p - a.p || a.i - b.i)
        .map((x) => x.l)
    : achadas;
  const { ocultas: ocultasCol, guardar: guardarCol, sem: semCol } = useColunasLocais(CHAVE_COLUNAS_PENDENCIAS, COLUNAS_PENDENCIAS);
  const [escolhendo, setEscolhendo] = React.useState(false);
  const consultaExcel = (() => {
    const p = new URLSearchParams(params.toString());
    p.delete("e");
    p.set("ano", String(ano));
    if (busca.trim()) p.set("q", busca.trim());
    return p.toString();
  })();
  const chips = chipsDePendencias({ ...f, q: busca }, linhas, secretarias, docs, vereadores);
  const limparTudo = () => definir({ t: "", g: "", s: "", r: "", a: "", m: "", j: "", q: "", d: "", v: "" });
  // Com um documento faltando escolhido, a lista passa a ser das emendas que ainda não o têm (uma linha por emenda).
  const modoDoc = !!f.d;
  const abaInicial = modoDoc ? "documentacao" : regraEscolhida ? abaDaRegra(regraEscolhida) : "pendencias";
  const semDoc = docsDoFiltro(docs, { ...f, q: busca });
  const rotuloDoc = docs.find((x) => x.doc === f.d)?.rotulo ?? f.d;
  const total = modoDoc ? semDoc.length : filtradas.length;

  const semTipo = modoDoc ? docsDoFiltro(docs, { ...f, t: "", q: busca }) : filtrarPendencias(linhas, { ...f, q: busca }, ["t"]);

  return (
    <div className="flex flex-col gap-1.5">
    <TopoDaArea>
      <AbasDeTipo valor={f.t} aoMudar={(t) => definir({ t })} contagens={{ "": semTipo.length, ...Object.fromEntries(ORDEM_TIPOS.map((t) => [t, semTipo.filter((l) => l.tipo === t).length])) }} />
    </TopoDaArea>
    <EspacoTrabalho
      aberto={aberto}
      expandido={expandido}
      aoFechar={() => definirUrl({ e: "" })}
      aoRecolher={() => setExpandidaId("")}
      aoExpandir={() => setExpandidaId(expandido ? "" : escolhidaId)}
      filtrosAtivos={chips.length}
      rotuloLista="Lista de pendências"
      rotuloDetalhe="Emenda escolhida"
      graficos={<PainelPendencias linhas={linhas} docs={docs} emendas={emendas} secretarias={secretarias} filtros={{ ...f, q: busca }} definir={definir} ano={ano} qtdFiltros={chips.length} aoLimpar={limparTudo} />}
      lista={
        <>
          <CabecalhoLista
            busca={busca}
            aoBuscar={(t) => {
              setLimite(POR_PAGINA);
              definirUrl({ q: t }, true);
            }}
            placeholder="Buscar nº, objeto, vereador ou secretaria"
            controles={
              vereadores.length > 0 && (
                <select aria-label="Filtrar por vereador" value={f.v ?? ""} onChange={(e) => definir({ v: e.target.value })} className={`${CLASSE_CAMPO} w-[10.5rem] shrink`}>
                  <option value="">Todos os vereadores</option>
                  {vereadores.map((v) => (
                    <option key={v.id} value={v.id}>{v.nome}</option>
                  ))}
                </select>
              )
            }
            acoes={
              <>
              <MenuExportar
                opcoes={[
                  { rotulo: "Excel (.xlsx)", detalhe: modoDoc ? "Totais por corte e as emendas sem o documento" : "Totais por corte e a lista, com os filtros atuais", href: `/emendas/pendencias/exportar?${consultaExcel}${semCol}` },
                  { rotulo: "PDF", detalhe: modoDoc ? "As emendas sem o documento, com os filtros atuais" : "A lista de pendências, com os filtros atuais", href: `/emendas/pendencias/exportar?${consultaExcel}&formato=pdf${semCol}` },
                  { rotulo: "Escolher colunas…", detalhe: "Colunas da lista no Excel e no PDF", aoClicar: () => setEscolhendo(true) },
                  { rotulo: "Imprimir o painel", detalhe: "Gráficos e filtros, pela impressão do navegador", imprimir: true },
                ]}
              />
              {escolhendo && (
                <DialogoColunas
                  relatorios={[{ id: "pendencias", rotulo: "Lista de pendências / emendas sem o documento", colunas: COLUNAS_PENDENCIAS }]}
                  ocultas={{ pendencias: ocultasCol }}
                  alterar={(_, l) => guardarCol(l)}
                  limparTudo={() => guardarCol([])}
                  fechar={() => setEscolhendo(false)}
                  guardadoEm="neste navegador"
                />
              )}
              </>
            }
            contagem={
              <>
                <strong className="font-semibold text-cataguases-marinho">{total}</strong> {modoDoc ? `emendas sem ${rotuloDoc.toLowerCase()}` : "pendências"}
                {!modoDoc && totalJustificadas > 0 && (
                  <label className="ml-2 inline-flex cursor-pointer items-center gap-1" title="Mostrar também as pendências já justificadas">
                    <input type="checkbox" className="h-3.5 w-3.5 accent-[color:var(--modulo)]" checked={f.j === "1"} onChange={(e) => definir({ j: e.target.checked ? "1" : "" })} />
                    com justificadas ({totalJustificadas})
                  </label>
                )}
              </>
            }
            chips={chips.filter((c) => c.chave !== "j")}
            aoTirar={(c) => definir(removerFiltroPendencia(c))}
            aoLimpar={limparTudo}
          />

          <div className="relative flex min-h-0 flex-1 flex-col">
          <ul ref={listaRef} className="emd-lista min-h-0 flex-1 overflow-y-auto overscroll-contain print:hidden" aria-label="Pendências">
            {modoDoc &&
              semDoc.slice(0, limite).map((d) => {
                const sel = d.emendaId === escolhidaId;
                return (
                  <li key={`${d.emendaId}:${d.doc}`} className="border-b border-slate-100">
                    <button
                      type="button"
                      aria-pressed={sel}
                      onClick={() => definirUrl({ e: sel ? "" : d.emendaId })}
                      className={cn("emd-item relative block w-full py-3 pl-5 pr-4 text-left outline-none", sel && "emd-item-sel")}
                      style={{ ["--tipo" as string]: COR.media }}
                    >
                      <span aria-hidden className="emd-item-faixa absolute inset-y-2 left-0 w-1.5 rounded-r-full" style={{ backgroundColor: COR.media }} />
                      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                        <strong className="text-[0.875rem] text-cataguases-marinho">Emenda nº {d.numero}</strong>
                        <span className="text-xs font-medium text-amber-700">Falta: {d.rotulo}</span>
                        <span className="ml-auto text-xs tabular-nums text-slate-600">{brl(d.valor)}</span>
                      </span>
                      <span className="mt-0.5 block text-[0.8125rem] text-slate-700">{d.objeto}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-600">
                        <TipoSelo tipo={d.tipo} />
                        <span>{d.secretaria}</span>
                        {d.vereador && <span>· {d.vereador}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            {modoDoc && semDoc.length === 0 && <li className="p-8 text-center text-sm text-slate-600">Nenhuma emenda sem este documento com esses filtros.</li>}
            {modoDoc && semDoc.length > limite && (
              <li className="p-3 text-center">
                <button type="button" onClick={() => setLimite((x) => x + POR_PAGINA)} className="min-h-9 rounded-lg border border-slate-300 bg-white px-4 py-1 text-sm text-cataguases-marinho hover:bg-slate-50">
                  Mostrar mais {POR_PAGINA}
                </button>
              </li>
            )}
            {!modoDoc && filtradas.slice(0, limite).map((l) => {
              const sel = l.emendaId === escolhidaId && (!regraEscolhida || l.regra === regraEscolhida);
              return (
                <li key={`${l.emendaId}:${l.regra}`} className="border-b border-slate-100">
                  <button
                    type="button"
                    aria-pressed={sel}
                    onClick={() => {
                      setRegraEscolhida(sel ? "" : l.regra);
                      definirUrl({ e: sel ? "" : l.emendaId });
                    }}
                    className={cn("emd-item relative block w-full py-3 pl-5 pr-4 text-left outline-none", sel && "emd-item-sel")}
                    style={{ ["--tipo" as string]: COR[l.gravidade] }}
                  >
                    <span aria-hidden className="emd-item-faixa absolute inset-y-2 left-0 w-1.5 rounded-r-full" style={{ backgroundColor: COR[l.gravidade] }} />
                    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <strong className="text-[0.875rem] text-cataguases-marinho">{l.titulo}</strong>
                      <span className="text-xs font-medium" style={{ color: COR[l.gravidade] }}>{NOME_GRAVIDADE[l.gravidade]}</span>
                      <span className="ml-auto text-xs tabular-nums text-slate-600">{brl(l.valor)}</span>
                    </span>
                    {!!l.motivos?.length && (
                      <span className="mt-1 flex flex-wrap gap-1.5">
                        {l.motivos.map((m) => (
                          <span key={m.chave} className="rounded-full border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs text-slate-700">{m.rotulo}</span>
                        ))}
                      </span>
                    )}
                    <span className="mt-0.5 block text-[0.8125rem] text-slate-700">{l.detalhe}</span>
                    {l.justificativa && (
                      <span className="mt-1 block rounded bg-slate-50 px-2 py-1 text-xs text-slate-600">
                        <strong>Justificada{l.justificadaEm ? ` em ${dataBr(l.justificadaEm.slice(0, 10))}` : ""}:</strong> {l.justificativa}
                      </span>
                    )}
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                      <span className="font-mono">nº {l.numero}</span>
                      <TipoSelo tipo={l.tipo} />
                      <span>{l.secretaria}</span>
                      {l.vereador && <span>· {l.vereador}</span>}
                      <span className="min-w-0 max-w-full truncate">{l.objeto}</span>
                      {l.base && (
                        <CaixaInfo as="span" conteudo={<><CaixaTitulo rotulo="Base legal" /><CaixaNota>{l.base}</CaixaNota></>}>
                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs text-slate-700">{baseCurta(l.base)} ⓘ</span>
                        </CaixaInfo>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
            {!modoDoc && filtradas.length === 0 && <li className="p-8 text-center text-sm text-slate-600">Nenhuma pendência com esses filtros.</li>}
            {!modoDoc && filtradas.length > limite && (
              <li className="p-3 text-center">
                <button type="button" onClick={() => setLimite((x) => x + POR_PAGINA)} className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-sm text-cataguases-marinho hover:bg-slate-50">
                  Mostrar mais {POR_PAGINA}
                </button>
              </li>
            )}
          </ul>
          <VoltarAoTopo alvoRef={listaRef} />
          </div>
        </>
      }
      detalhe={
        aberto && (
          <PainelDetalheEmenda
            key={`${escolhidaId}:${abaInicial}`}
            emendaId={escolhidaId}
            abaInicial={abaInicial}
            aoFechar={() => definirUrl({ e: "" })}
            expandido={expandido}
            aoExpandir={() => setExpandidaId(expandido ? "" : escolhidaId)}
          />
        )
      }
    />
    </div>
  );
}
