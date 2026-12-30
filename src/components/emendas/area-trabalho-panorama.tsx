"use client";

import * as React from "react";

import { CaixaInfo, CaixaLinhas, CaixaNota, CaixaTitulo } from "@/components/modulo/caixa-info";
import { CabecalhoLista } from "@/components/modulo/cabecalho-lista";
import { ALTURA_CONTROLE, CLASSE_CAMPO } from "@/components/modulo/controles";
import { AbasDeTipo, TopoDaArea } from "@/components/emendas/topo-da-area";
import { EspacoTrabalho } from "@/components/modulo/espaco-trabalho";
import { MenuExportar } from "@/components/emendas/menu-exportar";
import { useColunasLocais } from "@/components/modulo/use-colunas-locais";
import { DialogoColunas } from "@/components/modulo/dialogo-colunas";
import { CHAVE_COLUNAS_PANORAMA, COLUNAS_PANORAMA } from "@/lib/emendas/colunas-panorama";
import { VoltarAoTopo } from "@/components/modulo/voltar-ao-topo";
import { PainelDetalheEmenda } from "@/components/emendas/painel-detalhe-emenda";
import { useFiltrosUrl } from "@/components/modulo/use-filtros-url";
import { COR_SITUACAO, CARTOES, agrupar, pertenceAoCartao, rotuloSituacao, totaisPorCartao, type Cartao, type LinhaPanorama } from "@/lib/emendas/encerramento";
import type { RestoAnterior } from "@/lib/emendas/panorama-dados";
import { COR_DINHEIRO } from "@/lib/emendas/cores-financeiras";
import { classeFinanceira } from "@/lib/emendas/painel-lista";
import { brl, dataBr } from "@/lib/emendas/regras";
import { usePrimeiraLeva } from "@/lib/modulo/use-primeira-leva";
import { cn } from "@/lib/utils";
import { Valor } from "@/components/modulo/valor-exato";
import { palavra, qtd } from "@/lib/plural";

type Grupo = { titulo: string; itens: { c: Cartao; nome: string; apoio: string; tom?: "alerta" | "ok" | "info" | "neutro" }[] };

const GRUPOS: Grupo[] = [
  {
    titulo: "Visão geral",
    itens: [
      { c: "a_executar", nome: "A executar", apoio: "indicado menos as impedidas: a obrigação do exercício" },
      { c: "empenhadas", nome: "Empenhado", apoio: "emendas com empenho" },
      { c: "pagas", nome: "Pago", apoio: "emendas com pagamento" },
      { c: "todas", nome: "Indicado", apoio: "todas as emendas, com as impedidas" },
      { c: "impedidas", nome: "Impedidas", apoio: "fora da conta; se o impedimento for resolvido, a emenda volta" },
    ],
  },
  {
    titulo: "O que falta executar",
    itens: [
      { c: "a_pagar", nome: "Empenho não pago", apoio: "empenhado − pago", tom: "alerta" },
      { c: "sem_empenho_andamento", nome: "Falta empenhar", apoio: "nada ou só parte empenhada; impedidas não entram", tom: "alerta" },
      { c: "sem_empenho_encerrada", nome: "Saldo não empenhado (economia)", apoio: "saldo registrado ou emenda encerrada; volta ao caixa" },
    ],
  },
  {
    titulo: "Situação das emendas",
    itens: [
      { c: "cumprida", nome: "Cumpridas", apoio: "objeto entregue", tom: "ok" },
      { c: "cumprida_economia", nome: "Cumpridas com economia ou devolução", apoio: "entregues gastando menos", tom: "ok" },
      { c: "nao_cumprida", nome: "Não cumpridas", apoio: "impedimento ou desistência", tom: "alerta" },
      { c: "restos_a_pagar", nome: "Em restos a pagar", apoio: "empenho que passa ao próximo exercício", tom: "info" },
      { c: "sem_situacao", nome: "Sem situação definida", apoio: "falta o gestor encerrar", tom: "neutro" },
    ],
  },
  {
    titulo: "Conciliação com o IPM",
    itens: [
      { c: "anular", nome: "Empenho a anular", apoio: "emenda encerrada com empenho sem pagar", tom: "alerta" },
      { c: "devolucao", nome: "Devoluções de repasse", apoio: "saldo devolvido pela entidade", tom: "info" },
      { c: "excesso", nome: "Acima do valor da emenda", apoio: "exige a fonte de recurso", tom: "alerta" },
    ],
  },
];

const VISOES = [
  { chave: "emendas", rotulo: "Emendas" },
  { chave: "secretaria", rotulo: "Por secretaria" },
  { chave: "vereador", rotulo: "Por vereador" },
  { chave: "tipo", rotulo: "Por tipo" },
  { chave: "restos", rotulo: "Restos anteriores" },
] as const;
type Visao = (typeof VISOES)[number]["chave"];

const NOME_CARTAO = Object.fromEntries(GRUPOS.flatMap((g) => g.itens.map((i) => [i.c, i.nome]))) as Record<Cartao, string>;
const COR_TOM = { alerta: "#B45309", ok: "#15803D", info: "#1D4ED8", neutro: "#0C1D33" } as const;
const COR_CLASSE = { paga: COR_DINHEIRO.pago, paga_parcial: COR_DINHEIRO.aPagar, empenhada_sem_pagamento: COR_DINHEIRO.empenhado, sem_empenho: COR_DINHEIRO.semEmpenhar, impedida: "#B45309" } as const;
const NOME_CLASSE = { paga: "Paga", paga_parcial: "Paga em parte", empenhada_sem_pagamento: "Empenhada, sem pagamento", sem_empenho: "Sem empenho", impedida: "Impedida, fora da conta" } as const;
const NOME_TIPO: Record<string, string> = { "Execução direta": "direta", "Repasse a OSC": "osc", "Repasse a ente": "ente" };

/**
 * Panorama no padrão da área de trabalho: os cartões à esquerda são filtros, a lista (ou o quadro por secretaria, vereador e tipo)
 * responde ao lado e a emenda escolhida abre à direita, na aba Financeiro. Cada pessoa vê o que a RLS libera.
 */
export function AreaTrabalhoPanorama({ linhas, restos, ano }: { linhas: LinhaPanorama[]; restos: RestoAnterior[]; ano: number }) {
  const { params, definir } = useFiltrosUrl("emendas-panorama", String(ano));
  const [expandidaId, setExpandidaId] = React.useState("");
  const listaRef = React.useRef<HTMLUListElement>(null);
  const s = params.get("s") ?? "";
  const t = params.get("t") ?? "";
  const c = params.get("c") ?? "";
  const q = params.get("q") ?? "";
  const escolhidaId = params.get("e") ?? "";
  const aberto = !!escolhidaId;
  const expandido = aberto && expandidaId === escolhidaId;

  const secretarias = React.useMemo(() => [...new Map(linhas.map((l) => [l.secretaria_id, l.secretaria_nome])).entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR")), [linhas]);
  const recorte = React.useMemo(() => linhas.filter((l) => (!s || l.secretaria_id === s) && (!t || l.tipo_execucao === t)), [linhas, s, t]);
  const totais = React.useMemo(() => totaisPorCartao(recorte), [recorte]);
  const cartao: Cartao | null = (CARTOES as readonly string[]).includes(c) ? (c as Cartao) : null;
  const lista = React.useMemo(() => (cartao ? recorte.filter((l) => pertenceAoCartao(l, cartao)) : recorte), [recorte, cartao]);
  const leva = usePrimeiraLeva(escolhidaId ? lista.findIndex((x) => x.id === escolhidaId) : -1);
  const visao: Visao = VISOES.some((v) => v.chave === q && (v.chave !== "restos" || restos.length > 0)) ? (q as Visao) : "emendas";
  const quadro = React.useMemo(() => (visao === "secretaria" || visao === "vereador" || visao === "tipo" ? agrupar(recorte, visao) : []), [recorte, visao]);
  const [escolhendo, setEscolhendo] = React.useState(false);
  const { ocultas: ocultasPan, guardar: guardarOcultas, sem: semParam } = useColunasLocais(CHAVE_COLUNAS_PANORAMA, COLUNAS_PANORAMA);
  const qExport = new URLSearchParams({ ano: String(ano), ...(s ? { s } : {}), ...(t ? { t } : {}), ...(c ? { c } : {}) }).toString();
  const filtrosAtivos = (s ? 1 : 0) + (t ? 1 : 0) + (cartao ? 1 : 0);
  const fechar = () => definir({ e: "" });

  const semTipo = linhas.filter((l) => !s || l.secretaria_id === s);

  return (
    <div className="flex flex-col gap-1.5">
      <TopoDaArea>
        <AbasDeTipo valor={t} aoMudar={(v) => definir({ t: v })} contagens={{ "": semTipo.length, ...Object.fromEntries(["direta", "osc", "ente"].map((x) => [x, semTipo.filter((l) => l.tipo_execucao === x).length])) }} />
        <select aria-label="Secretaria" value={s} onChange={(e) => definir({ s: e.target.value })} className={cn(CLASSE_CAMPO, "min-w-[7rem] flex-1 max-sm:basis-full")}>
          <option value="">Todas as secretarias</option>
          {secretarias.map(([id, nome]) => (
            <option key={id} value={id}>{nome}</option>
          ))}
        </select>
        {filtrosAtivos > 0 && (
          <button type="button" onClick={() => definir({ s: "", t: "", c: "" })} className={cn(ALTURA_CONTROLE, "flex-none rounded-lg px-2 text-xs font-medium text-slate-700 hover:bg-white/70 hover:text-cataguases-marinho")}>
            Limpar ({filtrosAtivos})
          </button>
        )}
      </TopoDaArea>
    <EspacoTrabalho
      aberto={aberto}
      expandido={expandido}
      aoFechar={fechar}
      aoRecolher={() => setExpandidaId("")}
      aoExpandir={() => setExpandidaId(expandido ? "" : escolhidaId)}
      filtrosAtivos={filtrosAtivos}
      rotuloLista="Emendas do Panorama"
      rotuloDetalhe="Emenda escolhida"
      graficos={
        <>
          <div className="emd-rola min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain p-2.5">
            {GRUPOS.map((g) => (
              <section key={g.titulo} aria-label={g.titulo}>
                <h2 className="mb-1 text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-slate-600">{g.titulo}</h2>
                {(() => {
                  const geral = g.titulo === "Visão geral";
                  const maxValor = Math.max(1, ...g.itens.map((x) => totais[x.c].valor));
                  return (
                <ul className={geral ? "grid grid-cols-6 gap-2" : "divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50"}>
                  {g.itens.map((i) => {
                    const tot = totais[i.c];
                    const ativo = cartao === i.c;
                    const cor = COR_TOM[i.tom ?? "neutro"];
                    return (
                      <CaixaInfo
                        key={i.c}
                        as="li"
                        className={geral ? (i.c === "todas" || i.c === "impedidas" ? "col-span-3" : "col-span-2") : "first:rounded-t-xl last:rounded-b-xl"}
                        conteudo={
                          <>
                            <CaixaTitulo rotulo={g.titulo} valor={brl(tot.valor)} lado={String(tot.quantidade)} ladoApoio={palavra(tot.quantidade, "emenda")} corLado={cor} />
                            <CaixaLinhas linhas={[{ rotulo: i.nome, valor: brl(tot.valor) }, { rotulo: "No recorte atual", valor: `${tot.quantidade} de ${recorte.length}` }]} />
                            <CaixaNota>{i.apoio}. Clique para listar estas emendas.</CaixaNota>
                          </>
                        }
                      >
                        {geral ? (
                          <button
                            type="button"
                            aria-pressed={ativo}
                            onClick={() => definir({ c: ativo ? "" : i.c, q: visao === "restos" ? "" : q })}
                            className={cn("block h-full w-full rounded-xl border px-2.5 py-1.5 text-left transition-colors duration-200 hover:border-[color:var(--modulo)]/60", ativo ? "border-[color:var(--modulo)] bg-[color-mix(in_srgb,var(--modulo)_8%,transparent)] ring-1 ring-[color:var(--modulo)]" : "border-slate-200 bg-slate-50/60")}
                          >
                            <span className="text-[0.8125rem] text-slate-700">{i.nome}</span>
                            <span className="block text-[1.0625rem] font-semibold leading-tight tabular-nums text-cataguases-marinho"><Valor v={tot.valor} /></span>
                            <span className="block text-[0.75rem] leading-snug text-slate-600">{qtd(tot.quantidade, "emenda")}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-pressed={ativo}
                            onClick={() => definir({ c: ativo ? "" : i.c, q: visao === "restos" ? "" : q })}
                            className={cn("flex min-h-8 w-full items-center gap-2.5 px-3 py-1 text-left transition-colors duration-200 hover:bg-[color-mix(in_srgb,var(--modulo)_6%,transparent)]", ativo && "bg-[color-mix(in_srgb,var(--modulo)_10%,transparent)] shadow-[inset_3px_0_0_var(--modulo)]", tot.quantidade === 0 && !ativo && "opacity-60")}
                          >
                            <span aria-hidden className="h-2 w-2 flex-none rounded-full" style={{ backgroundColor: cor }} />
                            <span className="min-w-0 flex-1 text-[0.8125rem] leading-snug text-slate-800">{i.nome}</span>
                            <span aria-hidden className="hidden h-1.5 w-14 flex-none overflow-hidden rounded-full bg-slate-200 sm:block">
                              <span className="block h-full rounded-full" style={{ width: `${Math.max(tot.valor > 0 ? 6 : 0, (tot.valor / maxValor) * 100)}%`, backgroundColor: cor }} />
                            </span>
                            <span className="w-8 flex-none text-right text-[0.9375rem] font-semibold tabular-nums" style={{ color: cor }}>{tot.quantidade}</span>
                            <span className="w-24 flex-none text-right text-[0.75rem] tabular-nums text-slate-600"><Valor v={tot.valor} /></span>
                          </button>
                        )}
                      </CaixaInfo>
                    );
                  })}
                </ul>
                  );
                })()}
              </section>
            ))}
          </div>
        </>
      }
      lista={
        <>
          <CabecalhoLista
            controles={
              <div role="tablist" aria-label="O que listar" className="emd-segmento flex min-w-0 max-sm:flex-wrap items-center gap-0.5 rounded-[0.625rem] bg-slate-200/60 p-0.5">
                {VISOES.filter((v) => v.chave !== "restos" || restos.length > 0).map((v) => (
                  <button
                    key={v.chave}
                    type="button"
                    role="tab"
                    aria-selected={visao === v.chave}
                    onClick={() => definir({ q: v.chave === "emendas" ? "" : v.chave })}
                    className={cn("inline-flex min-h-9 items-center whitespace-nowrap rounded-lg px-2 text-xs sm:min-h-6 transition-all duration-200", visao === v.chave ? "bg-white font-semibold text-cataguases-marinho shadow-sm" : "font-medium text-slate-600 hover:text-cataguases-marinho")}
                  >
                    {v.rotulo}
                    {v.chave === "restos" && <span className="ml-1.5 tabular-nums text-slate-600">{restos.length}</span>}
                  </button>
                ))}
              </div>
            }
            acoes={
              <>
                <MenuExportar
                  opcoes={[
                    { rotulo: "PDF para apresentação", detalhe: "Indicadores e gráficos do recorte atual", href: `/emendas/panorama/exportar?${qExport}&formato=pdf&tabela=0` },
                    { rotulo: "PDF completo", detalhe: "Gráficos, indicadores e tabelas", href: `/emendas/panorama/exportar?${qExport}&formato=pdf` },
                    { rotulo: "Excel (.xlsx)", detalhe: "Relatório completo, com a conciliação do IPM", href: `/emendas/panorama/exportar?${qExport}${semParam}` },
                    { rotulo: "Escolher colunas…", detalhe: "Colunas da aba “Por emenda” do Excel", aoClicar: () => setEscolhendo(true) },
                  ]}
                />
                {escolhendo && (
                  <DialogoColunas
                    relatorios={[{ id: "panorama", rotulo: "Excel · aba Por emenda", colunas: COLUNAS_PANORAMA }]}
                    ocultas={{ panorama: ocultasPan }}
                    alterar={(_, p) => guardarOcultas(p)}
                    limparTudo={() => guardarOcultas([])}
                    fechar={() => setEscolhendo(false)}
                    guardadoEm="neste navegador"
                  />
                )}
              </>
            }
            contagem={
              visao === "emendas" ? (
                <>
                  <strong className="font-semibold text-cataguases-marinho">{lista.length}</strong> {palavra(lista.length, "emenda")}
                </>
              ) : visao === "restos" ? (
                `Restos a pagar de exercícios anteriores: ${brl(restos.reduce((x, l) => x + l.aPagar, 0))} em ${qtd(restos.length, "emenda")}.`
              ) : (
                "Clique num nome para filtrar; passe o mouse num valor para ver os centavos."
              )
            }
            chips={cartao && visao === "emendas" ? [{ chave: "c", rotulo: NOME_CARTAO[cartao] }] : []}
            aoTirar={() => definir({ c: "" })}
          />

          {visao === "emendas" && (
            <div className="relative flex min-h-0 flex-1 flex-col">
            <ul ref={listaRef} className="emd-lista min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label="Emendas">
              {lista.length === 0 && <li className="p-6 text-sm text-slate-600">Nenhuma emenda nesse recorte.</li>}
              {lista.slice(0, leva).map((l) => (
                <li key={l.id} className="border-b border-slate-100">
                  <button type="button" aria-pressed={l.id === escolhidaId} onClick={() => definir({ e: l.id === escolhidaId ? "" : l.id })} className={cn("emd-item relative grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 py-2.5 pl-5 pr-4 text-left outline-none", l.id === escolhidaId && "emd-item-sel")}>
                    <span className="min-w-0">
                      <span className="block truncate text-[0.875rem] font-medium text-cataguases-marinho" title={l.objeto}><span className="font-mono text-xs text-slate-600">{l.numero}</span> {l.beneficiario_nome || l.objeto}</span>
                      <span className="block truncate text-xs text-slate-600">{l.secretaria_nome} · {l.vereador_nome}</span>
                      <span className="mt-1 block">
                        {l.encerramento ? (
                          <span className={`inline-block rounded-full px-2 py-0.5 text-[0.75rem] font-medium ${COR_SITUACAO[l.encerramento].selo}`}>{rotuloSituacao(l.encerramento, l.tipo_execucao)}{l.encerradaEm ? ` · ${dataBr(l.encerradaEm)}` : ""}</span>
                        ) : (
                          // Emenda ainda não encerrada: em vez de repetir "sem situação" em toda linha, mostra onde ela está no dinheiro.
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600" title="Ainda não encerrada pelo gestor">
                            <i aria-hidden className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: COR_CLASSE[classeFinanceira(l)] }} />
                            {NOME_CLASSE[classeFinanceira(l)]}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="text-right text-xs tabular-nums text-slate-600">
                      <span className="block text-[0.875rem] font-semibold text-cataguases-marinho">{brl(l.valor)}</span>
                      <span className="block">emp. {brl(l.empenhado)}</span>
                      <span className="block">pago {brl(l.pago)}</span>
                      {l.aPagar > 0 && <span className="block font-medium" style={{ color: "#B45309" }}>a pagar {brl(l.aPagar)}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <VoltarAoTopo alvoRef={listaRef} />
            </div>
          )}

          {(visao === "secretaria" || visao === "vereador" || visao === "tipo") && (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {quadro.length === 0 ? (
                <p className="p-6 text-sm text-slate-600">Nada a mostrar neste recorte.</p>
              ) : (
                <table className="w-full border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-left text-slate-600">
                    <tr>
                      <th scope="col" className="px-3 py-1.5 font-medium">Nome</th>
                      <th scope="col" className="px-1.5 py-1.5 text-right font-medium">Emendas</th>
                      <th scope="col" className="px-1.5 py-1.5 text-right font-medium">A executar</th>
                      <th scope="col" className="px-1.5 py-1.5 text-right font-medium">Empenhado</th>
                      <th scope="col" className="px-1.5 py-1.5 text-right font-medium">Pago</th>
                      <th scope="col" className="px-1.5 py-1.5 text-right font-medium">Sem empenhar</th>
                      <th scope="col" className="px-1.5 py-1.5 text-right font-medium">Restos</th>
                      <th scope="col" className="px-1.5 py-1.5 text-right font-medium">Cumpridas</th>
                      <th scope="col" className="px-1.5 py-1.5 text-right font-medium">Sem situação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {quadro.map((r) => {
                      const idSec = visao === "secretaria" ? recorte.find((l) => l.secretaria_nome === r.nome)?.secretaria_id : undefined;
                      const tipo = visao === "tipo" ? NOME_TIPO[r.nome] : undefined;
                      const filtro = idSec ? { s: idSec } : tipo ? { t: tipo } : null;
                      return (
                        <tr key={r.chave} className="border-t border-slate-100">
                          <th scope="row" className="px-3 py-1.5 text-left font-medium text-cataguases-marinho">
                            {filtro ? (
                              <button type="button" onClick={() => definir({ ...filtro, q: "" })} className="text-left text-[color:var(--modulo-tinta)] hover:underline" title="Filtrar o Panorama por este item">{r.nome}</button>
                            ) : (
                              r.nome
                            )}
                          </th>
                          <td className="px-1.5 py-1.5 text-right tabular-nums">{r.emendas}</td>
                          <td className="px-1.5 py-1.5 text-right tabular-nums"><Valor v={r.aExecutar} rotulo={r.impedido ? `Indicado ${brl(r.valor)}, impedido ${brl(r.impedido)}` : undefined} /></td>
                          <td className="px-1.5 py-1.5 text-right tabular-nums"><Valor v={r.empenhado} /></td>
                          <td className="px-1.5 py-1.5 text-right tabular-nums"><Valor v={r.pago} /></td>
                          <td className="px-1.5 py-1.5 text-right tabular-nums">{r.semEmpenhar ? <Valor v={r.semEmpenhar} /> : "—"}</td>
                          <td className="px-1.5 py-1.5 text-right tabular-nums">{r.restos ? <Valor v={r.restos} /> : "—"}</td>
                          <td className="px-1.5 py-1.5 text-right tabular-nums">{r.cumpridas}</td>
                          <td className="px-1.5 py-1.5 text-right tabular-nums">{r.semSituacao}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {visao === "restos" && (
            <ul className="emd-lista min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label="Restos a pagar de exercícios anteriores">
              {restos.map((l) => (
                <li key={l.id} className="border-b border-slate-100">
                  <button type="button" aria-pressed={l.id === escolhidaId} onClick={() => definir({ e: l.id === escolhidaId ? "" : l.id })} className={cn("emd-item relative grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 py-2.5 pl-5 pr-4 text-left outline-none", l.id === escolhidaId && "emd-item-sel")}>
                    <span className="min-w-0">
                      <span className="block truncate text-[0.875rem] font-medium text-cataguases-marinho"><span className="font-mono text-xs text-slate-600">{l.ano} · {l.numero}</span> {l.beneficiario_nome || l.objeto}</span>
                      <span className="block truncate text-xs text-slate-600">{l.secretaria_nome} · {l.vereador_nome}</span>
                    </span>
                    <span className="text-right text-xs tabular-nums text-slate-600">
                      <span className="block">emp. {brl(l.empenhado)} · pago {brl(l.pago)}</span>
                      <span className="block font-medium" style={{ color: "#B45309" }}>a pagar {brl(l.aPagar)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      }
      detalhe={
        aberto && (
          <PainelDetalheEmenda emendaId={escolhidaId} abaInicial="financeiro" aoFechar={fechar} expandido={expandido} aoExpandir={() => setExpandidaId(expandido ? "" : escolhidaId)} />
        )
      }
    />
    </div>
  );
}
