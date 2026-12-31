"use client";

import * as React from "react";
import { ArrowRight, Download, Link2, Printer, X } from "lucide-react";

import { objetoResumido } from "@/lib/emendas/objeto-resumido";
import { ORDEM_TIPOS, TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import { agrupar, ORDENS, partes, situacaoPublica, totais, type Grupo, type Lancamento, type Ordem, type ParteDoDinheiro, type PontoMes, type Totais } from "@/lib/emendas/portal-agregados";
import type { LinhaPortal } from "@/lib/emendas/portal-tipos";
import { brl, brlCurto, dataBr, pct } from "@/lib/emendas/regras";
import { qtd } from "@/lib/plural";

import { CaminhoDoDinheiro } from "./caminho-dinheiro";
import { LinhaDica, useDica } from "./dica";
import { BarraExecucao, CurvaPagamentos, SERIES, useContagem } from "./graficos";
import { SeloSituacao } from "./selos";

/** "R$ 2,69 milhões" / "R$ 425 mil": o mesmo formato nos dois números da frase do herói. */
export function brlFrase(v: number): string {
  if (Math.abs(v) >= 1e6) return `R$\u00a0${(v / 1e6).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0${Math.abs(v) < 2e6 ? "milhão" : "milhões"}`;
  if (Math.abs(v) >= 1e4) return `R$\u00a0${Math.round(v / 1e3).toLocaleString("pt-BR")}\u00a0mil`;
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
/** Parcela do total sem arredondar para 0% nem para 100% o que não é. */
export function parcela(v: number, total: number): string {
  const x = total > 0 ? v / total : 0;
  if (x > 0.000001 && x < 0.01) return "<1%";
  if (x > 0.99 && x < 0.99999) return ">99%";
  return pct(x, 0);
}
/** Como o título da Visão geral lê cada parte do caminho do dinheiro. */
const FRASE_PARTE: Record<ParteDoDinheiro, string> = {
  pago: "já pagos",
  aPagar: "empenhados, ainda a pagar",
  aEmpenhar: "ainda não empenhados",
  naoUtilizado: "não utilizados",
  impedido: "com impedimento",
};
const pctPago = (g: Grupo) => parcela(g.pago, g.total);
const porNome = (a: Grupo, b: Grupo) => a.nome.localeCompare(b.nome, "pt-BR");

/* ————————————————— Visão geral ————————————————— */

export type Agrupamento = "vereador" | "secretaria" | "tipo";
const AGRUPAMENTOS: [Agrupamento, string][] = [
  ["vereador", "Vereador"],
  ["secretaria", "Secretaria"],
  ["tipo", "Tipo"],
];

export function VisaoGeral(props: {
  ano: number;
  /** Totais do recorte SEM o filtro de parte: o desenho mostra o caminho inteiro, com a parte escolhida em destaque. */
  t: Totais;
  /** Totais do que está selecionado de fato. */
  selecao: Totais;
  /** Quem ou o quê está em foco ("Flávio Alves de Sousa · Avante"); nulo = todas as emendas. */
  recorte: string | null;
  nVereadores: number;
  saude: { pct: number; minimo: number } | null;
  parte: string;
  aoParte: (p: string) => void;
  agrupamento: Agrupamento;
  aoAgrupamento: (a: Agrupamento) => void;
  grupos: Grupo[];
  selecionado: string;
  aoEscolher: (chave: string) => void;
  curva: { pontos: PontoMes[]; semData: number };
  lancamentos: Lancamento[];
  mesAtual: number;
  aoVerEmendas: () => void;
  aoAbrirEmenda: (n: number) => void;
}) {
  const { t } = props;
  const parte = props.parte as ParteDoDinheiro | "";
  const destaque = useContagem(parte ? t[parte] : t.pago);
  const dica = useDica();
  const nomeGrupo = (g: Grupo) => (props.agrupamento === "tipo" ? (TIPOS_EXECUCAO[g.chave as keyof typeof TIPOS_EXECUCAO]?.nome ?? g.nome) : g.nome);
  return (
    <>
      <section className="pt-heroi portal-heroi" aria-label="Resumo do exercício" data-tour="portal-heroi">
        <div className="pt-heroi-texto">
          <p className="kick">{props.recorte ?? `Emendas impositivas de ${props.ano}`}</p>
          <h1 aria-live="polite">
            {parte ? (
              <>
                <em className="tabular-nums" data-parte={parte}>
                  {brlFrase(destaque)}
                </em>{" "}
                {FRASE_PARTE[parte]}
              </>
            ) : t.total > 0 ? (
              <>
                <em className="tabular-nums">{brlFrase(destaque)}</em> pagos de <span className="tabular-nums">{brlFrase(t.total)}</span>
              </>
            ) : (
              "Nenhum valor a executar neste recorte"
            )}
          </h1>
          <p className="apoio">
            {props.recorte || parte ? `${qtd(props.selecao.quantidade, "emenda")} neste recorte.` : `${qtd(t.quantidade, "emenda")} indicadas por ${qtd(props.nVereadores, "vereador", "vereadores")}.`}{" "}
            <button type="button" className="pt-link-claro" onClick={props.aoVerEmendas}>
              Ver {props.selecao.quantidade === 1 ? "a emenda" : "todas"} <ArrowRight className="inline h-3.5 w-3.5" aria-hidden />
            </button>
          </p>
          {props.saude && (
            <div className="pt-saude" tabIndex={0} {...dica(<p className="max-w-[260px]">Valor das emendas de saúde sobre a soma das cotas dos vereadores, no exercício inteiro. O mínimo é {String(props.saude.minimo).replace(".", ",")}%.</p>)}>
              <span>
                Saúde <b>{pct(props.saude.pct, 1)}</b>
              </span>
              <span className="pt-medidor" role="img" aria-label={`Saúde: ${pct(props.saude.pct, 1)} das cotas; mínimo ${props.saude.minimo}%`}>
                <i style={{ width: `${Math.min(100, props.saude.pct * 100)}%` }} />
                <u style={{ left: `${props.saude.minimo}%` }} />
              </span>
              <small>mínimo {String(props.saude.minimo).replace(".", ",")}%</small>
            </div>
          )}
        </div>
        <div className="pt-heroi-fluxo" data-tour="portal-execucao">
          <CaminhoDoDinheiro t={t} parte={props.parte} aoParte={props.aoParte} />
        </div>
      </section>

      <div className="pt-colunas">
        <section className="pt-cartao" aria-labelledby="t-grupos" data-tour="portal-vereadores">
          <div className="pt-cartao-cab">
            <h2 id="t-grupos">Execução por</h2>
            <div className="pt-seg" role="group" aria-label="Agrupar por">
              {AGRUPAMENTOS.map(([k, n]) => (
                <button key={k} type="button" aria-pressed={props.agrupamento === k} onClick={() => props.aoAgrupamento(k)}>
                  {n}
                </button>
              ))}
            </div>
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
                        <LinhaDica rotulo="A executar" valor={brl(g.total)} forte />
                        {SERIES.filter((s) => g[s.chave] > 0.004).map((s) => (
                          <LinhaDica key={s.chave} cor={s.cor} rotulo={s.nome} valor={brl(g[s.chave])} />
                        ))}
                        {g.impedido > 0 && <LinhaDica rotulo="Com impedimento (fora da conta)" valor={brl(g.impedido)} />}
                        <p className="mt-1.5 text-xs text-[var(--p-tinta-3)]">Clique para {sel ? "tirar o filtro" : "ver só estas emendas"}.</p>
                      </div>
                    )}
                  >
                    <span className="nome">{nomeGrupo(g)}</span>
                    <span className="valores">
                      {brlCurto(g.total)} · <b>{pctPago(g)} pago</b>
                    </span>
                    <BarraExecucao p={g} altura={8} titulo={nomeGrupo(g)} semDica />
                  </button>
                </li>
              );
            })}
            {props.grupos.length === 0 && <li className="p-6 text-center text-[0.875rem] text-[var(--p-tinta-3)]">Nenhuma emenda neste recorte.</li>}
          </ul>
        </section>

        <section className="pt-cartao" aria-labelledby="t-curva" data-tour="portal-curva">
          <div className="pt-cartao-cab">
            <h2 id="t-curva">Pagamentos no ano</h2>
            <span className="pt-numero">{brlCurto(props.selecao.pago)}</span>
          </div>
          <CurvaPagamentos pontos={props.curva.pontos} total={props.selecao.total} ano={props.ano} mesAtual={props.mesAtual} semData={props.curva.semData} />
          {props.curva.semData > 0.005 && (
            <p className="pt-nota">
              <i className="tracejado" aria-hidden /> {brlCurto(props.curva.semData)} foram pagos sem data informada: entram no total, não em um mês.
            </p>
          )}
        </section>

        <section className="pt-cartao" aria-labelledby="t-ultimos">
          <div className="pt-cartao-cab">
            <h2 id="t-ultimos">Últimos lançamentos</h2>
          </div>
          <ol className="pt-ultimos">
            {props.lancamentos.map((x) => (
              <li key={`${x.data}-${x.tipo}-${x.numero}`}>
                <button type="button" onClick={() => props.aoAbrirEmenda(x.numero)}>
                  <span className="quando">
                    <b>{x.data.slice(8)}</b>
                    {MES[Number(x.data.slice(5, 7)) - 1]}
                  </span>
                  <span className="min-w-0">
                    <span className="oque" data-tipo={x.tipo}>
                      {x.tipo === "pagamento" ? "Pagamento" : "Empenho"} de {brl(x.valor)}
                    </span>
                    <span className="qual">
                      Emenda nº {x.numero} · {objetoResumido(x.objeto)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
            {props.lancamentos.length === 0 && <li className="p-6 text-center text-[0.875rem] text-[var(--p-tinta-3)]">Ainda sem empenho ou pagamento neste recorte.</li>}
          </ol>
        </section>
      </div>
    </>
  );
}
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/* ————————————————— Lista de emendas ————————————————— */

export const POR_PAGINA = 40;

export function ListaEmendas({
  lista, limite, aoMais, ordem, aoOrdem, aberta, aoAbrir, aoLimpar, aoBaixar, aoCopiarLink, busca,
}: {
  lista: LinhaPortal[];
  limite: number;
  aoMais: () => void;
  ordem: Ordem;
  aoOrdem: (o: Ordem) => void;
  aberta: number | null;
  aoAbrir: (n: number) => void;
  aoLimpar: () => void;
  aoBaixar: () => void;
  aoCopiarLink: () => void;
  /** Campo de busca (no celular ele fica aqui; no computador, na coluna de filtros). */
  busca: React.ReactNode;
}) {
  const t = React.useMemo(() => totais(lista), [lista]);
  return (
    <div className="pt-lista-caixa" data-tour="portal-lista">
      <div className="pt-busca-celular">{busca}</div>
      <div className="pt-ferramentas">
        <p className="resumo" aria-live="polite">
          <strong>{qtd(lista.length, "emenda")}</strong> · {brlCurto(t.total)} a executar · {brlCurto(t.pago)} pagos
        </p>
        <label className="ordem">
          <span>Ordem</span>
          <select className="portal-campo" value={ordem} onChange={(e) => aoOrdem(e.target.value as Ordem)}>
            {ORDENS.map((o) => (
              <option key={o.chave} value={o.chave}>
                {o.nome}
              </option>
            ))}
          </select>
        </label>
        <div className="acoes" role="group" aria-label="Esta lista">
          <button type="button" onClick={aoBaixar} disabled={!lista.length} title="Baixar esta lista (abre no Excel)">
            <Download className="h-4 w-4" aria-hidden /> <span>Baixar</span>
          </button>
          <button type="button" onClick={aoCopiarLink} title="Copiar o endereço com os filtros desta tela">
            <Link2 className="h-4 w-4" aria-hidden /> <span>Copiar link</span>
          </button>
          <button type="button" onClick={() => window.print()} title="Imprimir ou salvar em PDF">
            <Printer className="h-4 w-4" aria-hidden /> <span>Imprimir</span>
          </button>
        </div>
      </div>
      <ul className="pt-lista">
        {lista.slice(0, limite).map((l) => (
          <Linha key={l.numero} l={l} aberta={aberta === l.numero} aoAbrir={aoAbrir} />
        ))}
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
            Mostrar mais {Math.min(POR_PAGINA, lista.length - limite)} de {lista.length - limite}
          </button>
        </div>
      )}
      <p className="pt-legenda-tipos" aria-label="Cor da faixa à esquerda de cada emenda: tipo de execução">
        {ORDEM_TIPOS.map((x) => (
          <span key={x}>
            <i style={{ background: `var(--t-${x})` }} aria-hidden />
            {TIPOS_EXECUCAO[x].nome}
          </span>
        ))}
      </p>
    </div>
  );
}

const Linha = React.memo(function Linha({ l, aberta, aoAbrir }: { l: LinhaPortal; aberta: boolean; aoAbrir: (n: number) => void }) {
  return (
    <li>
      <button type="button" className="pt-item" aria-current={aberta} data-emenda={l.numero} onClick={() => aoAbrir(l.numero)}>
        <span className="tipo" style={{ background: `var(--t-${l.tipo})` }} title={TIPOS_EXECUCAO[l.tipo].nome} aria-hidden />
        <span className="num" aria-label={`Emenda número ${l.numero}`}>
          {l.numero}
        </span>
        <span className="min-w-0">
          <span className="tit">{objetoResumido(l.objeto, 160)}</span>
          <span className="meta">
            {l.vereador} · {l.beneficiario ?? l.secretaria}
          </span>
        </span>
        <span className="valor">
          <b>{brl(l.valor)}</b>
          <BarraExecucao p={partes(l)} altura={6} titulo={`Emenda nº ${l.numero}`} />
        </span>
        <span className="situ">
          <SeloSituacao s={situacaoPublica(l)} pequeno />
        </span>
      </button>
    </li>
  );
});

/** Versão só de impressão da lista (o PDF que a pessoa salva): cabeçalho com o recorte e todas as linhas, sem depender do "Mostrar mais". */
export function ListaImpressa({ lista, ano, recorte, geradoEm }: { lista: LinhaPortal[]; ano: number; recorte: string | null; geradoEm: string }) {
  const t = totais(lista);
  return (
    <div className="pt-so-impressao">
      <CabecalhoImpresso titulo={`Emendas impositivas de ${ano}`} subtitulo={recorte ?? "Todas as emendas"} geradoEm={geradoEm} />
      <p className="totais">
        {qtd(lista.length, "emenda")} · A executar {brl(t.total)} · Empenhado {brl(t.pago + t.aPagar)} · Pago {brl(t.pago)}
        {t.impedido > 0 ? ` · Com impedimento ${brl(t.impedido)}` : ""}
      </p>
      <table>
        <thead>
          <tr>
            <th>Nº</th>
            <th>Objeto</th>
            <th>Vereador</th>
            <th>Secretaria</th>
            <th className="n">Valor</th>
            <th className="n">Empenhado</th>
            <th className="n">Pago</th>
          </tr>
        </thead>
        <tbody>
          {lista.map((l) => (
            <tr key={l.numero}>
              <td>{l.numero}</td>
              <td>
                {l.objeto}
                {l.impedimento ? " (com impedimento)" : ""}
              </td>
              <td>{l.vereador}</td>
              <td>{l.secretaria}</td>
              <td className="n">{brl(l.valor)}</td>
              <td className="n">{brl(l.empenhado)}</td>
              <td className="n">{brl(l.pago)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CabecalhoImpresso({ titulo, subtitulo, geradoEm }: { titulo: string; subtitulo: string; geradoEm: string }) {
  return (
    <header>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brasao-email.png" alt="" width={44} height={48} />
      <div>
        <p>Prefeitura de Cataguases · Portal da Transparência</p>
        <h1>{titulo}</h1>
        <p>{subtitulo}</p>
      </div>
      <p className="data">Dados de {dataBr(new Date(geradoEm).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }))}</p>
    </header>
  );
}

/* ————————————————— Vereadores e secretarias ————————————————— */

export function VereadoresSecretarias({
  linhasSemVereador, linhasSemSecretaria, filtradas, vereador, secretaria, aoVereador, aoSecretaria, aoVerEmendas, ladoCelular, aoLadoCelular,
}: {
  linhasSemVereador: LinhaPortal[];
  linhasSemSecretaria: LinhaPortal[];
  filtradas: LinhaPortal[];
  vereador: string;
  secretaria: string;
  aoVereador: (v: string) => void;
  aoSecretaria: (v: string) => void;
  aoVerEmendas: () => void;
  ladoCelular: "vereador" | "secretaria";
  aoLadoCelular: (l: "vereador" | "secretaria") => void;
}) {
  // Ordem alfabética dos dois lados: quem indica não controla o ritmo do pagamento, então nada de ranking entre vereadores.
  const vereadores = React.useMemo(() => agrupar(linhasSemVereador, (l) => l.vereador, (l) => l.partido).sort(porNome), [linhasSemVereador]);
  const secretarias = React.useMemo(() => agrupar(linhasSemSecretaria, (l) => l.secretaria).sort(porNome), [linhasSemSecretaria]);
  const { total, pago } = totais(filtradas);
  const resumo = vereador && secretaria ? `Ver ${qtd(filtradas.length, "emenda")}` : `${qtd(filtradas.length, "emenda")} · ${brlCurto(total)} · ${parcela(pago, total)} pago`;

  return (
    <>
      <div className="pt-seg pt-so-celular" role="group" aria-label="Mostrar">
        <button type="button" aria-pressed={ladoCelular === "vereador"} onClick={() => aoLadoCelular("vereador")}>
          Vereadores
        </button>
        <button type="button" aria-pressed={ladoCelular === "secretaria"} onClick={() => aoLadoCelular("secretaria")}>
          Secretarias
        </button>
      </div>
      <div className="pt-duo">
        <Lado titulo="Vereadores" papel="quem indica" grupos={vereadores} selecionado={vereador} aoEscolher={aoVereador} filtroOutro={secretaria} aoTirarOutro={() => aoSecretaria("")} visivel={ladoCelular === "vereador"} resumo={vereador ? resumo : null} aoVerEmendas={aoVerEmendas} />
        <Lado titulo="Secretarias" papel="quem executa" grupos={secretarias} selecionado={secretaria} aoEscolher={aoSecretaria} filtroOutro={vereador} aoTirarOutro={() => aoVereador("")} visivel={ladoCelular === "secretaria"} resumo={secretaria && !vereador ? resumo : null} aoVerEmendas={aoVerEmendas} />
      </div>
    </>
  );
}

function Lado({
  titulo, papel, grupos, selecionado, aoEscolher, filtroOutro, aoTirarOutro, visivel, resumo, aoVerEmendas,
}: {
  titulo: string;
  papel: string;
  grupos: Grupo[];
  selecionado: string;
  aoEscolher: (v: string) => void;
  filtroOutro: string;
  aoTirarOutro: () => void;
  visivel: boolean;
  /** Totais da combinação escolhida (só no lado em que a pessoa clicou). */
  resumo: string | null;
  aoVerEmendas: () => void;
}) {
  return (
    <section className="pt-lado" data-visivel={visivel ? "1" : "0"} aria-label={titulo}>
      <div className="pt-lado-cab">
        <h2>{titulo}</h2>
        <small>{papel}</small>
        {/* tudo na linha do título, de altura fixa: escolher ou limpar não empurra os cartões */}
        {filtroOutro && (
          <div className="pt-aviso-lado">
            <span>
              Só emendas de <strong>{filtroOutro}</strong>
            </span>
            <button type="button" onClick={aoTirarOutro} aria-label="Remover este filtro">
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>
        )}
        {resumo && (
          <button type="button" className="pt-ver pt-ver-forte" onClick={aoVerEmendas} title="Abrir estas emendas na lista">
            <span>{resumo}</span> <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </button>
        )}
        {!resumo && !filtroOutro && <span className="pt-dica-lado">Clique para cruzar com o outro lado</span>}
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
                      {qtd(g.quantidade, "emenda")}
                    </small>
                  </span>
                </span>
                <BarraExecucao p={g} altura={8} titulo={g.nome} />
                <span className="rodape">
                  <span>{brlCurto(g.total)} a executar</span>
                  <b className="tabular-nums">{pctPago(g)} pago</b>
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
