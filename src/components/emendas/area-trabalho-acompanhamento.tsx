"use client";

import * as React from "react";

import { CaixaInfo, CaixaLinhas, CaixaNota, CaixaTitulo } from "@/components/modulo/caixa-info";
import { EspacoTrabalho } from "@/components/modulo/espaco-trabalho";
import { PainelDetalheEmenda } from "@/components/emendas/painel-detalhe-emenda";
import { VoltarAoTopo } from "@/components/modulo/voltar-ao-topo";
import { useFiltrosUrl } from "@/components/modulo/use-filtros-url";
import { ORDEM_FASES, ehNovaNoAcompanhamento, ROTULO_FASE, ROTULO_PRESTACAO, contarContaIrregular, contarPorFase, type FaseAcompanhamento, type LinhaAcompanhamento } from "@/lib/emendas/acompanhamento";
import { brl, dataBr } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";
import { Valor } from "@/components/modulo/valor-exato";

const hojeIso = new Date().toISOString().slice(0, 10);

const COR_FASE: Record<FaseAcompanhamento, string> = {
  prestacao_atrasada: "#B91C1C",
  prestacao_a_entregar: "#B45309",
  execucao: "#1D4ED8",
  aguardando_inicio: "#475569",
  prestacao_entregue: "#047857",
  em_analise: "#6B4FBB",
  sem_datas: "#64748B",
};
const APOIO_FASE: Record<FaseAcompanhamento, string> = {
  prestacao_atrasada: "o prazo de 90 dias depois do fim da vigência já passou",
  prestacao_a_entregar: "a vigência acabou e a entidade ainda pode entregar",
  execucao: "dentro da vigência, a Prefeitura monitora",
  aguardando_inicio: "o cronograma ainda não começou",
  prestacao_entregue: "entregue, falta a análise da Prefeitura",
  em_analise: "a Prefeitura está analisando",
  sem_datas: "faltam as datas: elas vêm com o termo e o plano de trabalho",
};
const CAMPO = "h-10 min-w-0 rounded-[0.75rem] border border-slate-300 bg-white px-3 text-sm text-cataguases-marinho outline-none transition-shadow focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25";

function textoPrazo(l: LinhaAcompanhamento): string {
  if (!l.proximo) return "Sem prazo calculado";
  const d = l.proximo.dias;
  const quando = d === 0 ? "hoje" : d > 0 ? `em ${d} ${d === 1 ? "dia" : "dias"}` : `há ${-d} ${d === -1 ? "dia" : "dias"}`;
  return `${l.proximo.rotulo}: ${dataBr(l.proximo.data)} (${quando})`;
}

/**
 * Parcerias de repasse já encerradas que seguem com execução, monitoramento e prestação de contas em aberto, de qualquer exercício.
 * Cartões à esquerda filtram por momento; a lista responde ao lado e a emenda escolhida abre à direita, na aba Parceria.
 */
export function AreaTrabalhoAcompanhamento({ linhas }: { linhas: LinhaAcompanhamento[] }) {
  const { params, definir } = useFiltrosUrl("emendas-acompanhamento", "todos");
  const [expandidaId, setExpandidaId] = React.useState("");
  const listaRef = React.useRef<HTMLUListElement>(null);
  const f = params.get("f") ?? "";
  const s = params.get("s") ?? "";
  const a = params.get("a") ?? "";
  const x = params.get("x") === "1";
  const escolhidaId = params.get("e") ?? "";
  const aberto = !!escolhidaId;
  const expandido = aberto && expandidaId === escolhidaId;

  const secretarias = React.useMemo(() => [...new Map(linhas.map((l) => [l.secretaria_id, l.secretaria_nome])).entries()].sort((x, y) => x[1].localeCompare(y[1], "pt-BR")), [linhas]);
  const anos = React.useMemo(() => [...new Set(linhas.map((l) => l.ano))].sort(), [linhas]);
  const recorte = React.useMemo(() => linhas.filter((l) => (!s || l.secretaria_id === s) && (!a || String(l.ano) === a) && (!x || l.contaIrregular)), [linhas, s, a, x]);
  const irregulares = React.useMemo(() => contarContaIrregular(linhas.filter((l) => (!s || l.secretaria_id === s) && (!a || String(l.ano) === a))), [linhas, s, a]);
  const totais = React.useMemo(() => contarPorFase(recorte), [recorte]);
  const fase = (ORDEM_FASES as string[]).includes(f) ? (f as FaseAcompanhamento) : null;
  const lista = React.useMemo(() => (fase ? recorte.filter((l) => l.fase === fase) : recorte), [recorte, fase]);
  const filtrosAtivos = (s ? 1 : 0) + (a ? 1 : 0) + (fase ? 1 : 0) + (x ? 1 : 0);
  const fechar = () => definir({ e: "" });

  return (
    <EspacoTrabalho
      aberto={aberto}
      expandido={expandido}
      aoFechar={fechar}
      aoRecolher={() => setExpandidaId("")}
      aoExpandir={() => setExpandidaId(expandido ? "" : escolhidaId)}
      filtrosAtivos={filtrosAtivos}
      aoLimpar={() => definir({ f: "", s: "", a: "", x: "" })}
      rotuloLista="Parcerias em acompanhamento"
      rotuloDetalhe="Emenda escolhida"
      graficos={
        <>
          <div className="flex flex-none flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
            <label className="sr-only" htmlFor="ac-sec">Secretaria</label>
            <select id="ac-sec" value={s} onChange={(e) => definir({ s: e.target.value })} className={cn(CAMPO, "flex-1")}>
              <option value="">Todas as secretarias</option>
              {secretarias.map(([id, nome]) => (
                <option key={id} value={id}>{nome}</option>
              ))}
            </select>
            <label className="sr-only" htmlFor="ac-ano">Exercício de origem</label>
            <select id="ac-ano" value={a} onChange={(e) => definir({ a: e.target.value })} className={cn(CAMPO, "flex-1")}>
              <option value="">Todos os exercícios</option>
              {anos.map((y) => (
                <option key={y} value={String(y)}>{y}</option>
              ))}
            </select>
          </div>
          <div className="emd-rola min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
            {(irregulares > 0 || x) && (
              <button
                type="button"
                aria-pressed={x}
                onClick={() => definir({ x: x ? "" : "1" })}
                className={cn("mb-3 flex min-h-12 w-full items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-left transition-colors hover:bg-amber-100", x && "ring-2 ring-amber-500")}
                title="Conta em banco não oficial com o repasse já pago: prestação de contas reforçada (extratos integrais e glosa)"
              >
                <span aria-hidden className="grid h-6 w-6 flex-none place-items-center rounded-full bg-amber-600 text-xs font-bold text-white">!</span>
                <span className="min-w-0 flex-1 text-[0.8125rem] font-medium leading-snug text-amber-950">Atenção: conta irregular<span className="block text-xs font-normal text-amber-900">prestação reforçada: extratos integrais e glosa</span></span>
                <span className="w-9 flex-none text-right text-[1.0625rem] font-semibold tabular-nums text-amber-900">{irregulares}</span>
              </button>
            )}
            <h2 className="mb-2 text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-slate-600">Onde cada parceria está</h2>
            {(() => {
              const maxQtd = Math.max(1, ...ORDEM_FASES.map((k) => totais[k]));
              const comItens = ORDEM_FASES.filter((k) => totais[k] > 0 || fase === k);
              const zeradas = ORDEM_FASES.filter((k) => totais[k] === 0 && fase !== k);
              const caixa = (k: FaseAcompanhamento, filho: React.ReactNode) => {
                const valor = recorte.filter((l) => l.fase === k).reduce((x, l) => x + l.valor, 0);
                return (
                  <CaixaInfo
                    key={k}
                    as="li"
                    conteudo={
                      <>
                        <CaixaTitulo rotulo="Acompanhamento" valor={ROTULO_FASE[k]} lado={String(totais[k])} ladoApoio="parceria(s)" corLado={COR_FASE[k]} />
                        <CaixaLinhas linhas={[{ rotulo: "Valor das emendas", valor: brl(valor) }]} />
                        <CaixaNota>{APOIO_FASE[k]}. Clique para listar.</CaixaNota>
                      </>
                    }
                  >
                    {filho}
                  </CaixaInfo>
                );
              };
              return (
                <>
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50">
                    {comItens.map((k) => {
                      const ativo = fase === k;
                      const valor = recorte.filter((l) => l.fase === k).reduce((x, l) => x + l.valor, 0);
                      return caixa(
                        k,
                        <button
                          type="button"
                          aria-pressed={ativo}
                          onClick={() => definir({ f: ativo ? "" : k })}
                          className={cn("flex min-h-12 w-full items-center gap-2.5 px-3 py-2 text-left transition-colors duration-200 hover:bg-[color-mix(in_srgb,var(--modulo)_6%,transparent)]", ativo && "bg-[color-mix(in_srgb,var(--modulo)_10%,transparent)] shadow-[inset_3px_0_0_var(--modulo)]")}
                        >
                          <span aria-hidden className="h-2.5 w-2.5 flex-none rounded-full" style={{ backgroundColor: COR_FASE[k] }} />
                          <span className="min-w-0 flex-1 text-[0.8125rem] font-medium leading-snug text-slate-800">{ROTULO_FASE[k]}</span>
                          <span aria-hidden className="hidden h-1.5 w-14 flex-none overflow-hidden rounded-full bg-slate-200 sm:block">
                            <span className="block h-full rounded-full" style={{ width: `${Math.max(totais[k] > 0 ? 6 : 0, (totais[k] / maxQtd) * 100)}%`, backgroundColor: COR_FASE[k] }} />
                          </span>
                          <span className="w-9 flex-none text-right text-[1.0625rem] font-semibold tabular-nums" style={{ color: COR_FASE[k] }}>{totais[k]}</span>
                          <span className="w-20 flex-none text-right text-[0.75rem] tabular-nums text-slate-600"><Valor v={valor} /></span>
                        </button>
                      );
                    })}
                  </ul>
                  {(() => {
                    const porSec = new Map<string, { nome: string; n: number; valor: number }>();
                    for (const l of linhas.filter((x) => !a || String(x.ano) === a)) {
                      const x = porSec.get(l.secretaria_id) ?? { nome: l.secretaria_nome, n: 0, valor: 0 };
                      x.n += 1;
                      x.valor += l.valor;
                      porSec.set(l.secretaria_id, x);
                    }
                    const ordem = [...porSec.entries()].sort((x, y) => y[1].n - x[1].n);
                    if (ordem.length < 2) return null;
                    const maxN = ordem[0][1].n;
                    return (
                      <>
                        <h2 className="mb-2 mt-5 text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-slate-600">Por secretaria</h2>
                        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50">
                          {ordem.map(([id, x]) => (
                            <li key={id}>
                              <button
                                type="button"
                                aria-pressed={s === id}
                                onClick={() => definir({ s: s === id ? "" : id })}
                                className={cn("flex min-h-11 w-full items-center gap-2.5 px-3 py-1.5 text-left transition-colors hover:bg-[color-mix(in_srgb,var(--modulo)_6%,transparent)]", s === id && "bg-[color-mix(in_srgb,var(--modulo)_10%,transparent)] shadow-[inset_3px_0_0_var(--modulo)]")}
                              >
                                <span className="min-w-0 flex-1 text-[0.8125rem] text-slate-800">{x.nome}</span>
                                <span aria-hidden className="hidden h-1.5 w-14 flex-none overflow-hidden rounded-full bg-slate-200 sm:block">
                                  <span className="block h-full rounded-full bg-[color:var(--modulo)]" style={{ width: `${(x.n / maxN) * 100}%` }} />
                                </span>
                                <span className="w-8 flex-none text-right text-[0.9375rem] font-semibold tabular-nums text-cataguases-marinho">{x.n}</span>
                                <span className="w-20 flex-none text-right text-[0.75rem] tabular-nums text-slate-600"><Valor v={x.valor} /></span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </>
                    );
                  })()}
                  {zeradas.length > 0 && (
                    <p className="mt-3 text-[0.75rem] leading-relaxed text-slate-600">
                      Sem parcerias agora:{" "}
                      {zeradas.map((k, n) => (
                        <React.Fragment key={k}>
                          {n > 0 && " · "}
                          <button type="button" onClick={() => definir({ f: k })} className="underline-offset-2 hover:underline" title={APOIO_FASE[k]}>{ROTULO_FASE[k]}</button>
                        </React.Fragment>
                      ))}
                      .
                    </p>
                  )}
                </>
              );
            })()}
          </div>
        </>
      }
      lista={
        <>
          <div className="flex-none border-b border-slate-200 px-4 pb-2 pt-3">
            <p className="min-h-7 text-[0.8125rem] text-slate-600" aria-live="polite">
              <strong className="font-semibold text-cataguases-marinho">{lista.length}</strong> parceria(s){fase ? ` · ${ROTULO_FASE[fase]}` : ""}{x ? " · conta irregular" : ""}
              {fase && (
                <button type="button" onClick={() => definir({ f: "" })} className="ml-2 font-medium text-[color:var(--modulo-tinta)] hover:underline">limpar seleção</button>
              )}
            </p>
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col">
            <ul ref={listaRef} className="emd-lista min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label="Parcerias em acompanhamento">
              {lista.length === 0 && <li className="p-6 text-sm text-slate-600">Nenhuma parceria em acompanhamento neste recorte.</li>}
              {lista.map((l) => (
                <li key={l.id} className="border-b border-slate-100">
                  <button type="button" aria-pressed={l.id === escolhidaId} onClick={() => definir({ e: l.id === escolhidaId ? "" : l.id })} className={cn("emd-item relative grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 py-2.5 pl-5 pr-4 text-left outline-none", l.id === escolhidaId && "emd-item-sel")}>
                    <span className="min-w-0">
                      <span className="block truncate text-[0.875rem] font-medium text-cataguases-marinho" title={l.objeto}><span className="font-mono text-xs text-slate-600">{l.ano} · {l.numero}</span> {l.beneficiario_nome || l.objeto}{ehNovaNoAcompanhamento(l.encerradaEm, hojeIso) && <span className="ml-1.5 rounded-full bg-emerald-100 px-1.5 py-px align-middle text-[0.75rem] font-semibold text-emerald-800" title="Entrou no acompanhamento nos últimos 14 dias">Nova</span>}</span>
                      <span className="block truncate text-xs text-slate-600">{l.secretaria_nome} · {l.vereador_nome}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="inline-block rounded-full px-2 py-0.5 font-medium text-white" style={{ background: COR_FASE[l.fase] }}>{ROTULO_FASE[l.fase]}</span>
                        <span className="text-slate-600">{textoPrazo(l)}</span>
                      </span>
                      {l.contaIrregular && (
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          <span className="inline-block rounded-full bg-amber-200 px-2 py-0.5 font-semibold text-amber-950" title="Conta em banco não oficial com o repasse já pago: prestação de contas reforçada">Atenção: conta irregular</span>
                          {!l.extratosIntegrais && (l.fase === "execucao" || l.fase === "aguardando_inicio" || l.fase === "sem_datas"
                            ? <span className="text-slate-600">exigirá os extratos integrais na prestação</span>
                            : <span className="font-medium text-red-700">faltam extratos integrais</span>)}
                          {l.glosaPendente && <span className="font-medium text-red-700">glosa a devolver</span>}
                        </span>
                      )}
                    </span>
                    <span className="text-right text-xs tabular-nums text-slate-600">
                      <span className="block text-[0.875rem] font-semibold text-cataguases-marinho">{brl(l.valor)}</span>
                      <span className="block">pago {brl(l.pago)}</span>
                      <span className="block">{ROTULO_PRESTACAO[l.prestacao]}</span>
                      {l.relatorioGestao && <span className="block text-emerald-700">relatório de gestão ligado</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <VoltarAoTopo alvoRef={listaRef} />
          </div>
        </>
      }
      detalhe={aberto && <PainelDetalheEmenda emendaId={escolhidaId} abaInicial="parceria" aoFechar={fechar} expandido={expandido} aoExpandir={() => setExpandidaId(expandido ? "" : escolhidaId)} />}
    />
  );
}
