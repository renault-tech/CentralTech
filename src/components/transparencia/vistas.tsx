"use client";

import * as React from "react";
import { ArrowRight, Download, X } from "lucide-react";

import { ORDEM_TIPOS, TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import { agrupar, ORDENS, partes, SITUACOES_PUBLICAS, situacaoPublica, type Grupo, type Ordem, type PontoMes, type Totais } from "@/lib/emendas/portal-agregados";
import type { LinhaPortal } from "@/lib/emendas/portal-tipos";
import { brl, brlCurto, pct } from "@/lib/emendas/regras";

import { LinhaDica, useDica } from "./dica";
import { BarraExecucao, CurvaPagamentos, SERIES, useContagem } from "./graficos";
import { COR_SITUACAO, ICONE_SITUACAO, SeloSituacao } from "./selos";

/** "R$ 2,69 milhões" / "R$ 425 mil": o mesmo formato nos dois números da frase do herói. */
export function brlFrase(v: number): string {
  if (Math.abs(v) >= 1e6) return `R$ ${(v / 1e6).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} milhões`;
  if (Math.abs(v) >= 1e3) return `R$ ${Math.round(v / 1e3).toLocaleString("pt-BR")} mil`;
  return brl(v);
}

const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter((p) => p.length > 2)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
const pctPago = (g: Grupo) => (g.total > 0 ? g.pago / g.total : 0);

/* ————————————————— Visão geral ————————————————— */

export type Agrupamento = "vereador" | "secretaria" | "tipo";

export function VisaoGeral(props: {
  ano: number;
  t: Totais;
  tSituacao: Totais;
  situacao: string;
  aoSituacao: (s: string) => void;
  nVereadores: number;
  cota: number;
  saude: { pct: number; minimo: number } | null;
  agrupamento: Agrupamento;
  aoAgrupamento: (a: Agrupamento) => void;
  grupos: Grupo[];
  selecionado: string;
  aoEscolher: (chave: string) => void;
  curva: { pontos: PontoMes[]; semData: number };
  mesAtual: number;
  aoVerEmendas: () => void;
  aoDados: () => void;
}) {
  const { t, tSituacao } = props;
  const pago = useContagem(t.pago);
  const dica = useDica();
  const total = t.total || 1;
  const nomeGrupo = (g: Grupo) => (props.agrupamento === "tipo" ? TIPOS_EXECUCAO[g.chave as keyof typeof TIPOS_EXECUCAO]?.nome ?? g.nome : g.nome);
  return (
    <>
      <section className="pt-heroi portal-heroi" aria-label="Resumo do exercício" data-tour="portal-heroi">
        <div className="min-w-0">
          <p className="pt-heroi-kick">Emendas impositivas · exercício {props.ano}</p>
          <h1 aria-live="polite">
            <em className="tabular-nums">{brlFrase(pago)}</em> já pagos
            <br />
            de <span className="tabular-nums">{brlFrase(t.total)}</span> indicados
          </h1>
          <p className="pt-heroi-texto">
            {t.quantidade} emenda{t.quantidade === 1 ? "" : "s"} · do valor indicado, {pct(t.pago / total, 0)} já foi pago e {pct(t.aPagar / total, 0)} está empenhado, aguardando pagamento.
          </p>
          <div className="mt-4" data-tour="portal-execucao">
            <BarraExecucao p={t} altura={14} titulo={`Emendas de ${props.ano}`} />
            <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-white/80">
              {SERIES.map((s) => (
                <li key={s.chave} className="flex items-center gap-2" {...dica(<p className="max-w-[240px]"><strong>{s.nome}:</strong> {s.explica}</p>)} tabIndex={0}>
                  <span aria-hidden className={`inline-block h-2.5 w-2.5 rounded-[3px] ${s.classe}`} />
                  {s.nome} <strong className="font-semibold text-white tabular-nums">{pct(t[s.chave] / total, 0)}</strong>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="pt-heroi-blocos">
          <div className="pt-heroi-bloco">
            <small>Emendas</small>
            <b>{t.quantidade}</b>
          </div>
          <div className="pt-heroi-bloco">
            <small>Vereadores</small>
            <b>{props.nVereadores}</b>
          </div>
          <div className="pt-heroi-bloco">
            <small>Cota por vereador</small>
            <b>{props.cota > 0 ? brlCurto(props.cota) : "—"}</b>
          </div>
          {props.saude && (
            <div
              className="pt-heroi-bloco pt-saude"
              tabIndex={0}
              {...dica(<p className="max-w-[260px]">Valor das emendas de saúde sobre a soma das cotas dos vereadores, no exercício inteiro. O mínimo legal é {String(props.saude.minimo).replace(".", ",")}%.</p>)}
            >
              <div className="flex items-baseline justify-between gap-3">
                <small>Saúde, sobre as cotas do exercício</small>
                <b className="!text-[1rem]">{pct(props.saude.pct, 1)}</b>
              </div>
              <div className="pt-medidor" role="img" aria-label={`Saúde: ${pct(props.saude.pct, 1)} das cotas; mínimo ${props.saude.minimo}%`}>
                <i style={{ width: `${Math.min(100, props.saude.pct * 100)}%` }} />
                <u style={{ left: `${props.saude.minimo}%` }}>
                  <span>mín. {String(props.saude.minimo).replace(".", ",")}%</span>
                </u>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="pt-colunas">
        <section className="pt-cartao" aria-labelledby="t-situacao">
          <h3 id="t-situacao">Situação das emendas</h3>
          <p className="pt-sub">Clique para filtrar.</p>
          <ul className="flex flex-col gap-0.5">
            {SITUACOES_PUBLICAS.map((s) => {
              const d = tSituacao.porSituacao[s.chave];
              const Icone = ICONE_SITUACAO[s.chave];
              const sel = props.situacao === s.chave;
              return (
                <li key={s.chave}>
                  <button
                    type="button"
                    className="pt-situacao"
                    aria-pressed={sel}
                    onClick={() => props.aoSituacao(sel ? "" : s.chave)}
                    {...dica(
                      <div>
                        <p className="mb-1 font-semibold">{s.nome}</p>
                        <p className="mb-1.5 text-[var(--p-tinta-3)]">{s.explicacao}</p>
                        <LinhaDica rotulo="Emendas" valor={String(d.quantidade)} forte />
                        <LinhaDica rotulo="Valor indicado" valor={brl(d.valor)} />
                      </div>
                    )}
                  >
                    <span className="ico" style={{ background: `color-mix(in srgb, ${COR_SITUACAO[s.chave]} 14%, transparent)`, color: COR_SITUACAO[s.chave] }}>
                      <Icone className="h-[18px] w-[18px]" aria-hidden />
                    </span>
                    <b className="n">{d.quantidade}</b>
                    <span className="l">{s.nome}</span>
                    <span className="v">{brlCurto(d.valor)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="pt-pe-cartao">
            <button type="button" className="pt-botao" onClick={props.aoVerEmendas}>
              Ver as {t.quantidade} emendas <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </section>

        <section className="pt-cartao" aria-labelledby="t-grupos" data-tour="portal-vereadores">
          <h3 id="t-grupos">Indicado e pago, por…</h3>
          <p className="pt-sub">Vereadores indicam; secretarias executam. O percentual é a parte já paga.</p>
          <div className="pt-seg" role="group" aria-label="Agrupar por">
            {(
              [
                ["vereador", "Vereador"],
                ["secretaria", "Secretaria"],
                ["tipo", "Tipo"],
              ] as const
            ).map(([k, n]) => (
              <button key={k} type="button" aria-pressed={props.agrupamento === k} onClick={() => props.aoAgrupamento(k)}>
                {n}
              </button>
            ))}
          </div>
          <ul className="pt-ranking" aria-label={`Execução por ${props.agrupamento}`}>
            {props.grupos.map((g) => {
              const sel = props.selecionado === g.chave;
              return (
                <li key={g.chave}>
                  <button
                    type="button"
                    className="pt-linha"
                    aria-pressed={sel}
                    onClick={() => props.aoEscolher(sel ? "" : g.chave)}
                    {...dica(
                      <div>
                        <p className="mb-1 font-semibold">{nomeGrupo(g)}</p>
                        <LinhaDica rotulo="Valor indicado" valor={brl(g.total)} forte />
                        {SERIES.map((s) => (
                          <LinhaDica key={s.chave} cor={s.cor} rotulo={s.nome} valor={brl(g[s.chave])} />
                        ))}
                        <p className="mt-1.5 text-xs text-[var(--p-tinta-3)]">Clique para {sel ? "tirar o filtro" : "filtrar o painel"}.</p>
                      </div>
                    )}
                  >
                    <span className="nome">
                      {nomeGrupo(g)}
                      <small>
                        {g.quantidade} emenda{g.quantidade === 1 ? "" : "s"} · {brlCurto(g.total)}
                      </small>
                    </span>
                    <BarraExecucao p={g} altura={9} titulo={nomeGrupo(g)} />
                    <span className="pct">{pct(pctPago(g), 0)}</span>
                  </button>
                </li>
              );
            })}
            {props.grupos.length === 0 && <li className="p-6 text-center text-[0.875rem] text-[var(--p-tinta-3)]">Nenhuma emenda neste recorte.</li>}
          </ul>
        </section>

        <section className="pt-cartao" aria-labelledby="t-curva" data-tour="portal-curva">
          <h3 id="t-curva">Pagamentos em {props.ano}</h3>
          <p className="pt-sub">Soma acumulada, mês a mês. Passe o mouse ou use as setas do teclado.</p>
          <dl className="mb-3 grid grid-cols-2 gap-3">
            <div>
              <dt className="text-[0.75rem] text-[var(--p-tinta-3)]">Pago no ano</dt>
              <dd className="pt-serif text-[1.375rem] font-semibold tabular-nums">{brlCurto(props.curva.pontos.at(-1)?.acumulado ?? 0)}</dd>
            </div>
            <div>
              <dt className="text-[0.75rem] text-[var(--p-tinta-3)]">Falta pagar</dt>
              <dd className="pt-serif text-[1.375rem] font-semibold tabular-nums">{brlCurto(t.total - t.pago)}</dd>
            </div>
          </dl>
          <CurvaPagamentos pontos={props.curva.pontos} total={t.total} ano={props.ano} mesAtual={props.mesAtual} />
          {props.curva.semData > 0.005 && <p className="mt-2 text-[0.75rem] text-[var(--p-tinta-3)]">{brl(props.curva.semData)} em pagamentos sem data informada ou de outro ano entram no total pago, mas não na curva.</p>}
          <div className="pt-pe-cartao">
            <button type="button" className="pt-botao sec" onClick={props.aoDados}>
              <Download className="h-4 w-4" aria-hidden /> Dados abertos (CSV, JSON)
            </button>
          </div>
        </section>
      </div>
    </>
  );
}

/* ————————————————— Lista de emendas ————————————————— */

export const POR_PAGINA = 40;

export function ListaEmendas({
  lista,
  limite,
  aoMais,
  ordem,
  aoOrdem,
  aberta,
  aoAbrir,
  aoLimpar,
}: {
  lista: LinhaPortal[];
  limite: number;
  aoMais: () => void;
  ordem: Ordem;
  aoOrdem: (o: Ordem) => void;
  aberta: number | null;
  aoAbrir: (n: number) => void;
  aoLimpar: () => void;
}) {
  const total = lista.reduce((s, l) => s + l.valor, 0);
  const pago = lista.reduce((s, l) => s + l.pago, 0);
  return (
    <div data-tour="portal-lista">
      <div className="pt-ferramentas">
        <label>
          <span className="sr-only">Ordenar</span>
          <select className="portal-campo" value={ordem} onChange={(e) => aoOrdem(e.target.value as Ordem)}>
            {ORDENS.map((o) => (
              <option key={o.chave} value={o.chave}>
                {o.nome}
              </option>
            ))}
          </select>
        </label>
        <p className="resumo" aria-live="polite">
          <strong className="text-[var(--p-tinta)]">{lista.length}</strong> emenda{lista.length === 1 ? "" : "s"} · {brlCurto(total)} indicados · {brlCurto(pago)} pagos
        </p>
        <p className="pt-legenda-tipos" aria-label="Cor da faixa à esquerda: tipo de execução">
          {ORDEM_TIPOS.map((x) => (
            <span key={x}>
              <i style={{ background: `var(--t-${x})` }} aria-hidden />
              {TIPOS_EXECUCAO[x].nome}
            </span>
          ))}
        </p>
      </div>
      <ul className="pt-lista">
        {lista.slice(0, limite).map((l) => {
          const p = partes(l);
          return (
            <li key={l.numero}>
              <button type="button" className="pt-item" aria-current={aberta === l.numero} onClick={() => aoAbrir(l.numero)}>
                <span className="tipo" style={{ background: `var(--t-${l.tipo})` }} title={TIPOS_EXECUCAO[l.tipo].nome} aria-hidden />
                <span className="num tabular-nums" aria-label={`Emenda número ${l.numero}`}>
                  {l.numero}
                </span>
                <span className="min-w-0">
                  <span className="tit">{l.objeto}</span>
                  <span className="meta">
                    {l.vereador} · {l.beneficiario ?? l.secretaria}
                    {l.beneficiario ? ` · ${l.secretaria}` : ""}
                  </span>
                </span>
                <span className="valor">
                  <b>{brl(l.valor)}</b>
                  <BarraExecucao p={p} altura={6} titulo={`Emenda nº ${l.numero}`} />
                </span>
                <span className="situ">
                  <SeloSituacao s={situacaoPublica(l)} pequeno />
                </span>
              </button>
            </li>
          );
        })}
        {lista.length === 0 && (
          <li className="p-12 text-center">
            <p className="text-[1rem] font-semibold">Nenhuma emenda neste recorte</p>
            <button type="button" onClick={aoLimpar} className="pt-botao sec mt-4">
              Limpar filtros
            </button>
          </li>
        )}
      </ul>
      {lista.length > limite && (
        <div className="p-4 text-center">
          <button type="button" onClick={aoMais} className="pt-botao sec">
            Mostrar mais ({lista.length - limite} restantes)
          </button>
        </div>
      )}
    </div>
  );
}

/* ————————————————— Vereadores e secretarias ————————————————— */

export function VereadoresSecretarias({
  linhasSemVereador,
  linhasSemSecretaria,
  filtradas,
  vereador,
  secretaria,
  aoVereador,
  aoSecretaria,
  aoVerEmendas,
  aoLimpar,
  ladoCelular,
  aoLadoCelular,
}: {
  linhasSemVereador: LinhaPortal[];
  linhasSemSecretaria: LinhaPortal[];
  filtradas: LinhaPortal[];
  vereador: string;
  secretaria: string;
  aoVereador: (v: string) => void;
  aoSecretaria: (v: string) => void;
  aoVerEmendas: () => void;
  aoLimpar: () => void;
  ladoCelular: "vereador" | "secretaria";
  aoLadoCelular: (l: "vereador" | "secretaria") => void;
}) {
  const vereadores = React.useMemo(() => agrupar(linhasSemVereador, (l) => l.vereador, (l) => l.partido).sort((a, b) => pctPago(b) - pctPago(a) || b.total - a.total), [linhasSemVereador]);
  const secretarias = React.useMemo(() => agrupar(linhasSemSecretaria, (l) => l.secretaria).sort((a, b) => pctPago(b) - pctPago(a) || b.total - a.total), [linhasSemSecretaria]);
  const total = filtradas.reduce((s, l) => s + l.valor, 0);
  const pago = filtradas.reduce((s, l) => s + l.pago, 0);
  const sel = [vereador && `Vereador(a): ${vereador}`, secretaria && `Secretaria: ${secretaria}`].filter(Boolean);

  return (
    <>
      {sel.length ? (
        <div className="pt-selecao" role="status">
          <div className="txt">
            <b>{sel.join(" · ")}</b>
            <span>
              {filtradas.length} emenda{filtradas.length === 1 ? "" : "s"} · {brlCurto(total)} indicados · {pct(total ? pago / total : 0, 0)} já pagos
            </span>
          </div>
          <button type="button" className="pt-botao" onClick={aoVerEmendas}>
            Ver as {filtradas.length} emendas <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" className="pt-botao sec" onClick={aoLimpar}>
            Limpar seleção
          </button>
        </div>
      ) : (
        <div className="pt-selecao ocioso">Clique num vereador ou numa secretaria: o outro lado mostra só a parte correspondente.</div>
      )}
      <div className="pt-seg pt-so-celular" role="group" aria-label="Mostrar">
        <button type="button" aria-pressed={ladoCelular === "vereador"} onClick={() => aoLadoCelular("vereador")}>
          Vereadores
        </button>
        <button type="button" aria-pressed={ladoCelular === "secretaria"} onClick={() => aoLadoCelular("secretaria")}>
          Secretarias
        </button>
      </div>
      <div className="pt-duo">
        <Lado titulo="Vereadores" papel="QUEM INDICA" grupos={vereadores} selecionado={vereador} aoEscolher={aoVereador} filtroOutro={secretaria} aoTirarOutro={() => aoSecretaria("")} visivel={ladoCelular === "vereador"} />
        <Lado titulo="Secretarias" papel="QUEM EXECUTA" grupos={secretarias} selecionado={secretaria} aoEscolher={aoSecretaria} filtroOutro={vereador} aoTirarOutro={() => aoVereador("")} visivel={ladoCelular === "secretaria"} />
      </div>
    </>
  );
}

function Lado({
  titulo,
  papel,
  grupos,
  selecionado,
  aoEscolher,
  filtroOutro,
  aoTirarOutro,
  visivel,
}: {
  titulo: string;
  papel: string;
  grupos: Grupo[];
  selecionado: string;
  aoEscolher: (v: string) => void;
  filtroOutro: string;
  aoTirarOutro: () => void;
  visivel: boolean;
}) {
  return (
    <section className="pt-lado" data-visivel={visivel ? "1" : "0"} aria-label={titulo}>
      <div className="pt-lado-cab">
        <h2>{titulo}</h2>
        <small>{papel}</small>
        {/* mesma linha do título e sempre presente (invisível quando vazio): aparecer o aviso não empurra os cartões */}
        <div className={`pt-aviso-lado${filtroOutro ? "" : " vazio"}`} aria-hidden={!filtroOutro}>
          <span>
            Só emendas de <strong>{filtroOutro || "—"}</strong>
          </span>
          <button type="button" onClick={aoTirarOutro} aria-label="Remover este filtro" tabIndex={filtroOutro ? 0 : -1}>
            <X className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      </div>
      <div className="pt-lado-rola">
        <div className="pt-grade">
          {grupos.map((g) => {
            const sel = selecionado === g.chave;
            return (
              <button key={g.chave} type="button" className="pt-pessoa" aria-pressed={sel} onClick={() => aoEscolher(sel ? "" : g.chave)}>
                <span className="cab">
                  <span className="pt-iniciais" aria-hidden>
                    {iniciais(g.nome)}
                  </span>
                  <span className="min-w-0">
                    <b>{g.nome}</b>
                    <small>
                      {g.detalhe ? `${g.detalhe} · ` : ""}
                      {g.quantidade} emenda{g.quantidade === 1 ? "" : "s"}
                    </small>
                  </span>
                </span>
                <BarraExecucao p={g} altura={8} titulo={g.nome} />
                <span className="rodape">
                  <span>{brlCurto(g.total)} indicados</span>
                  <b className="tabular-nums">{pct(pctPago(g), 0)} pago</b>
                </span>
              </button>
            );
          })}
          {grupos.length === 0 && <p className="p-6 text-[0.875rem] text-[var(--p-tinta-3)]">Nenhuma emenda nesta combinação.</p>}
        </div>
      </div>
    </section>
  );
}
