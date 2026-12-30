"use client";

import { TabelaAdaptavel } from "@/components/modulo/tabela-adaptavel";
import * as React from "react";
import Link from "next/link";
import { BookOpenCheck, ChevronRight, CircleHelp, Coins, FileCheck2, Undo2 } from "lucide-react";

import { textoDosDias } from "@/components/emendas/prazo-contexto";
import { CaixaInfo, CaixaLinhas, CaixaNota, CaixaTitulo } from "@/components/modulo/caixa-info";
import { BlocoRecolhivel } from "@/components/modulo/bloco-recolhivel";
import { Valor } from "@/components/modulo/valor-exato";
import { COR_DINHEIRO } from "@/lib/emendas/cores-financeiras";
import { TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import { diasEntre, type ItemAtencao, type Painel } from "@/lib/emendas/painel-abertura";
import { brl, brlCurto, dataBr, pct } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";
import { qtd } from "@/lib/plural";

const CARTAO = "emd-entra rounded-2xl border border-slate-200 bg-white p-4 sm:p-5";
const ROTULO = "text-[0.75rem] font-semibold uppercase tracking-[0.09em] text-slate-600";
const LINK_TITULO = "text-[0.8125rem] font-medium normal-case tracking-normal text-[color:var(--modulo-tinta)] underline-offset-2 hover:underline";

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const COR_GRAVIDADE = { alta: "#B91C1C", media: "#D97706", info: "#2563EB" } as const;
const COR_FUNIL = ["#8B73D6", "#6B4FBB", "#2563EB", "#0E7490", "#059669", "#4D7C0F"];

function Titulo({ children, ver }: { children: React.ReactNode; ver?: { href: string; rotulo: string } }) {
  return (
    <h2 className={cn(ROTULO, "flex items-center justify-between gap-3")}>
      <span>{children}</span>
      {ver && (
        <Link href={ver.href} className={LINK_TITULO}>
          {ver.rotulo}
        </Link>
      )}
    </h2>
  );
}

/** Anel de percentual (SVG): usa a classe de enchimento `emd-fatia` do módulo. */
function Anel({ fracao, cor, rotulo }: { fracao: number; cor: string; rotulo: string }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fracao));
  return (
    <svg viewBox="0 0 92 92" className="h-[5.75rem] w-[5.75rem] flex-none" role="img" aria-label={`${pct(f, 0)} ${rotulo}`}>
      <circle cx="46" cy="46" r={r} fill="none" strokeWidth="9" className="stroke-slate-200" />
      <circle cx="46" cy="46" r={r} fill="none" stroke={cor} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(c * f).toFixed(1)} ${c.toFixed(1)}`} transform="rotate(-90 46 46)" className="emd-fatia" />
      <text x="46" y="46" textAnchor="middle" fontSize="19" fontWeight="600" className="fill-current text-cataguases-marinho">
        {Math.round(f * 100)}%
      </text>
      <text x="46" y="60" textAnchor="middle" fontSize="11" className="fill-slate-500">
        {rotulo}
      </text>
    </svg>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Faixa de cima: execução do exercício + o que pede atenção
// ---------------------------------------------------------------------------------------------------------------------


/**
 * Degrau 1: a única faixa de aviso do Painel (nas outras telas o prazo aparece na linha dos filtros). Baixa em repouso; com o mouse
 * (ou o foco) ela se abre por cima do conteúdo, com os números, sem empurrar nada.
 */
function Frase({ p, diasFim }: { p: Painel; diasFim: number }) {
  const m = p.meta;
  const ok = m.atingida;
  // O tom acompanha o calendário: em janeiro, não ter empenhado é o normal; em dezembro, é risco.
  const preparo = !ok && m.inicioExecucao;
  const cor = ok ? "#059669" : preparo ? "#6B4FBB" : diasFim > 90 ? "#B45309" : "#B91C1C";
  return (
    <section role="status" aria-label="Situação do exercício" tabIndex={0} className="group/frase emd-entra relative z-[6] rounded-[0.875rem] sm:h-8" style={{ ["--i" as string]: 0 }}>
      <div className="inset-x-0 top-0 rounded-[0.875rem] border px-3.5 text-[0.875rem] sm:absolute transition-shadow duration-200 group-focus-within/frase:shadow-lg group-hover/frase:shadow-lg group-focus/frase:shadow-lg" style={{ background: `color-mix(in srgb, ${cor} 9%, rgb(var(--surface)))`, borderColor: `color-mix(in srgb, ${cor} 35%, transparent)` }}>
        <div className="flex min-h-[1.875rem] items-center gap-2.5 max-sm:py-1.5">
          <span aria-hidden className="inline-block h-2.5 w-2.5 flex-none rounded-full" style={{ backgroundColor: cor }} />
          <span className="min-w-0 flex-1 text-cataguases-marinho sm:truncate">
            {ok ? (
              <>
                <b>{m.escopo ? "Tudo empenhado:" : "Meta legal atingida:"}</b> {m.escopo ? "não falta empenhar nada nesta visão." : "o que falta pagar já está empenhado."}
              </>
            ) : preparo ? (
              <>
                <b>Exercício em preparação:</b> as emendas podem ser empenhadas a partir de {dataBr(m.inicioExecucao!)}.
              </>
            ) : (
              <>
                <b>{diasFim > 90 ? "Execução em curso:" : m.escopo ? "Prazo de empenho:" : "Meta legal em risco:"}</b> falta empenhar <Valor v={m.semEmpenho} />
                {(m.minimoAPagar ?? 0) > 0.005 && (
                  <>
                    {" "}
                    e pagar mais <Valor v={m.minimoAPagar ?? 0} />
                  </>
                )}
              </>
            )}
          </span>
          {diasFim >= 0 && !preparo && <b className="flex-none text-[0.8125rem] font-semibold tabular-nums" style={{ color: cor }}>{textoDosDias(diasFim)}</b>}
        </div>
        <div className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 group-focus-within/frase:grid-rows-[1fr] group-hover/frase:grid-rows-[1fr] group-focus/frase:grid-rows-[1fr] motion-reduce:transition-none">
          <div className="min-h-0 overflow-hidden">
            <ul className="space-y-1 pb-2.5 pl-5 pt-1 text-[0.8125rem] leading-snug text-slate-700">
              {!ok && (
                <li>
                  Até {dataBr(m.limiteEmpenho)}, todo o valor a executar ({brl(m.base)}: aprovado menos as emendas impedidas) precisa estar pago ou empenhado. Faltam empenhar {brl(m.semEmpenho)}.
                </li>
              )}
              {(m.minimoAPagar ?? 0) > 0.005 && m.metaDePagamento != null && (
                <li>
                  Para o resto caber no limite de restos a pagar, o total pago precisa chegar a {brl(m.metaDePagamento)}. Hoje são {brl(m.pago)}.
                </li>
              )}
              {m.semEmendaCadastrada > 0.005 && <li>{brl(m.semEmendaCadastrada)} do valor aprovado ainda não têm emenda cadastrada.</li>}
              {preparo && (
                <li>
                  <Link href="/emendas/preparacao" className={LINK_TITULO}>Abrir a preparação do exercício</Link>
                </li>
              )}
              <li className={cn("flex flex-wrap gap-x-4", preparo && "hidden")}>
                <Link href="/emendas/pendencias?r=sem_empenho" className={LINK_TITULO}>Ver as sem empenho</Link>
                <Link href="/emendas/pendencias?r=empenho_parcial" className={LINK_TITULO}>Ver as de empenho parcial</Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/** "?" discreto que abre a conta de um valor (mouse parado ou foco). */
function ComoCalcula({ titulo, valor, children, claro = false }: { titulo: string; valor?: string; children: React.ReactNode; claro?: boolean }) {
  return (
    <CaixaInfo as="span" className="inline-flex align-middle" conteudo={<><CaixaTitulo rotulo={titulo} valor={valor ?? "Como é calculado"} /><CaixaNota>{children}</CaixaNota></>}>
      <button type="button" aria-label={`Como é calculado: ${titulo}`} className={cn("inline-flex h-5 w-5 items-center justify-center rounded-full transition-colors", claro ? "text-slate-500 hover:text-[color:var(--modulo-tinta)]" : "text-[#8FA0BC] hover:text-white")}>
        <CircleHelp className="h-3.5 w-3.5" aria-hidden />
      </button>
    </CaixaInfo>
  );
}

/** Um termo da conta do alto do cartão (aprovado − impedidos = a executar). O sinal anda junto do valor quando a linha quebra. */
function Parcela({ children, apoio, sinal, menor = false, destaque = false }: { children: React.ReactNode; apoio: React.ReactNode; sinal?: { texto: string; nome: string }; menor?: boolean; destaque?: boolean }) {
  return (
    <div className="flex min-w-0 gap-2.5">
      {sinal && (
        <span className="flex h-9 flex-none items-center text-[1.5rem] text-[#8FA0BC]">
          <span aria-hidden>{sinal.texto}</span>
          <span className="sr-only">{sinal.nome}</span>
        </span>
      )}
      <p className="min-w-0">
        <span className={cn("flex h-9 items-center font-semibold leading-none tracking-[-0.035em] tabular-nums", menor ? "text-[1.5rem] text-[#D5DDEA]" : "text-[2.125rem]", destaque && "text-[2.25rem] text-white")}>{children}</span>
        <span className={cn("block text-[0.8125rem] leading-tight", destaque ? "text-[#EAF0F9]" : "text-[#B9C5D8]")}>{apoio}</span>
      </p>
    </div>
  );
}

/** Degrau 2: o dinheiro do exercício numa régua só, com as quatro situações financeiras, os impedimentos e a meta da lei. */
function Hero({ p, ano }: { p: Painel; ano: number }) {
  const m = p.meta;
  const x = p.aExecutar;
  // Referência de tudo no cartão: o valor a executar (aprovado menos as impedidas).
  const base = Math.max(x.valor, 1);
  const temImpedidas = p.impedidas > 0;
  const rotuloAprovado = m.escopo ? "Soma das emendas" : "Aprovado pelos vereadores";
  const nomeAprovado = m.escopo ? "em emendas" : temImpedidas ? "aprovados" : "aprovados pelos vereadores";
  const contaAprovado = m.aprovadoOrigem === "emendas" ? `Aprovado: ${brl(m.aprovado)}, a soma do valor indicado em todas as emendas não canceladas.` : `Aprovado: ${brl(m.aprovado)}, valor informado em Configurações › Exercício. As emendas cadastradas somam ${brl(p.total)}.`;
  const CORES_SITUACAO = ["#34D399", "#FBBF24", "#60A5FA", "#AEBBD0"];
  const FILTROS = ["paga", "paga_parcial", "empenhada_sem_pagamento", "sem_empenho"];
  const cartoes: { nome: string; valor: number; quantidade: number; cor: string; href: string; apoio: React.ReactNode; caixa: React.ReactNode }[] = p.situacoes.map((s, i) => ({
    nome: s.nome,
    valor: s.valor,
    quantidade: s.quantidade,
    cor: CORES_SITUACAO[i],
    href: `/emendas/lista?fin=${FILTROS[i]}&ano=${ano}`,
    apoio: s.chave === "paga_parcial" ? <>já pago {brlCurto(s.pago)}, falta {brlCurto(s.aPagar + s.faltaEmpenhar)}</> : <>{pct(s.valor / base, 0)} do valor a executar</>,
    caixa: (
      <>
        <CaixaTitulo rotulo={s.nome} valor={brl(s.valor)} lado={pct(s.valor / base, 1)} ladoApoio="do valor a executar" />
        <CaixaLinhas linhas={[{ rotulo: "Pago", valor: brl(s.pago), cor: COR_DINHEIRO.pago }, { rotulo: "Falta pagar", valor: brl(s.aPagar), cor: COR_DINHEIRO.aPagar }, { rotulo: "Falta empenhar", valor: brl(s.faltaEmpenhar), cor: COR_DINHEIRO.semEmpenhar }]} />
        <CaixaNota>Soma do valor inteiro das emendas nesta situação, sem as impedidas. As quatro situações somam o valor a executar. Clique para abri-las na lista.</CaixaNota>
      </>
    ),
  }));
  const impedimento = (nome: string, g: Painel["impedimentos"]["concluidos"], cor: string, apoio: string, nota: string) => ({
    nome,
    valor: g.valor,
    quantidade: g.quantidade,
    cor,
    href: g.numeros.length ? `/emendas/lista?numeros=${g.numeros.join(",")}&ano=${ano}` : `/emendas/lista?situacao=impedida&ano=${ano}`,
    apoio,
    caixa: (
      <>
        <CaixaTitulo rotulo={nome} valor={brl(g.valor)} lado={String(g.quantidade)} ladoApoio="emendas" />
        <CaixaNota>{nota} Estas emendas ficam fora do valor a executar e das quatro situações ao lado.</CaixaNota>
      </>
    ),
  });
  cartoes.push(
    impedimento("Impedimento concluído", p.impedimentos.concluidos, "#6EE7B7", "vereador ciente", "Valor das emendas impedidas cujo processo já chegou à ciência do vereador."),
    impedimento("Impedimento em andamento", p.impedimentos.emAndamento, "#F9A8D4", "estimativa", "Estimativa: valor das emendas impedidas cujo processo ainda não terminou. Se o impedimento for resolvido, a emenda volta a ser executada.")
  );

  return (
    <section aria-label="Execução do exercício" data-tour="indicadores-emendas" className="emd-entra emd-cd relative flex flex-col overflow-hidden rounded-2xl p-4 text-[#EAF0F9]" style={{ background: "radial-gradient(120% 140% at 100% 0%, rgba(107,79,187,.55), transparent 55%), linear-gradient(135deg, #0C1D33, #12294A)", ["--i" as string]: 1 }}>
      <h2 className="text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-[#B9C5D8]">Execução do exercício</h2>
      <div className={cn("flex flex-wrap justify-between gap-x-5 gap-y-2", temImpedidas ? "items-start" : "items-end")}>
        {temImpedidas ? (
          <div className="mt-1 flex min-w-0 flex-1 basis-[19rem] flex-wrap items-start gap-x-2.5 gap-y-2">
            <Parcela menor apoio={`${nomeAprovado} · ${qtd(p.quantidade, "emenda")}`}>
              <Valor v={m.aprovado} rotulo={rotuloAprovado} />
            </Parcela>
            <Parcela sinal={{ texto: "−", nome: "menos" }} menor apoio={`impedidos · ${p.impedidas} ${p.impedidas === 1 ? "emenda" : "emendas"}`}>
              <Valor v={x.impedido} rotulo="Soma das emendas impedidas" />
            </Parcela>
            <Parcela
              sinal={{ texto: "=", nome: "igual a" }}
              destaque
              apoio={
                <>
                  a executar · {x.quantidade} {x.quantidade === 1 ? "emenda" : "emendas"}{" "}
                  <ComoCalcula titulo="Valor a executar" valor={brl(x.valor)}>
                    {contaAprovado} Menos {brl(p.impedimentos.concluidos.valor)} de {p.impedimentos.concluidos.quantidade} com impedimento concluído e {brl(p.impedimentos.emAndamento.valor)} de{" "}
                    {p.impedimentos.emAndamento.quantidade} com impedimento em andamento (estimativa: se for resolvido, a emenda volta para esta conta). É a obrigação do exercício: a meta, os percentuais e o ritmo de pagamento são calculados sobre este valor.
                  </ComoCalcula>
                </>
              }
            >
              <Valor v={x.valor} rotulo="Valor a executar" />
            </Parcela>
          </div>
        ) : (
          <p className="mt-1 text-[clamp(1.75rem,3vw,2.625rem)] font-semibold leading-none tracking-[-0.035em] tabular-nums">
            <Valor v={m.aprovado} rotulo={rotuloAprovado} />
            <span className="ml-2 text-[1rem] font-medium tracking-normal text-[#B9C5D8]">
              {nomeAprovado} · {qtd(p.quantidade, "emenda")}
            </span>{" "}
            <ComoCalcula titulo={rotuloAprovado} valor={brl(m.aprovado)}>{contaAprovado}</ComoCalcula>
          </p>
        )}
        <p className={cn("sm:ml-auto sm:text-right", temImpedidas && "sm:-mt-4")}>
          <span className="block text-[1.75rem] font-semibold leading-none tracking-[-0.03em] tabular-nums">{pct(m.pago / base, 1)}</span>
          <span className="mt-1 block text-[0.8125rem] leading-tight text-[#B9C5D8]">
            {temImpedidas ? "do valor a executar já pago" : "já pago"} (<Valor v={m.pago} />)
          </span>
        </p>
      </div>

      <ul className="emd-hero-cartoes mt-3 grid flex-1 gap-2">
        {cartoes.map((x) => (
          <li key={x.nome} className="min-w-0">
            <CaixaInfo as="div" className="h-full" conteudo={x.caixa}>
              <Link href={x.href} className="flex h-full flex-col justify-center rounded-xl bg-white/[0.07] px-3 py-2 transition-colors hover:bg-white/[0.13]">
                <span className="flex items-center gap-1.5 text-[0.875rem] leading-tight text-[#C9D3E3]">
                  <i className="inline-block h-2.5 w-2.5 flex-none rounded-[3px]" style={{ backgroundColor: x.cor }} aria-hidden />
                  <span className="min-w-0 flex-1">{x.nome}</span>
                  <b className="text-[1.25rem] font-semibold leading-none tabular-nums text-[#EAF0F9]">{x.quantidade}</b>
                </span>
                <span className="mt-1 text-[1.375rem] font-semibold leading-tight tracking-[-0.02em] tabular-nums">{brlCurto(x.valor)}</span>
                <span className="text-[0.8125rem] leading-snug text-[#B9C5D8]">{x.apoio}</span>
              </Link>
            </CaixaInfo>
          </li>
        ))}
      </ul>

      <MetaLegal p={p} />
    </section>
  );
}

/** Consolida onde está cada real: uma linha por situação da emenda (a contagem fecha), com o dinheiro real de cada uma. */
function SituacaoEmendas({ p, ano }: { p: Painel; ano: number }) {
  const FILTROS = ["paga", "paga_parcial", "empenhada_sem_pagamento", "sem_empenho"];
  const CORES = [COR_DINHEIRO.pago, COR_DINHEIRO.aPagar, COR_DINHEIRO.empenhado, COR_DINHEIRO.semEmpenhar];
  const im = p.aExecutar;
  const linhas = p.situacoes.map((s, i) => ({ ...s, filtro: FILTROS[i], cor: CORES[i] }));
  const tot = linhas.reduce(
    (t, l) => ({ n: t.n + l.quantidade, pago: t.pago + l.pago, aPagar: t.aPagar + l.aPagar, falta: t.falta + l.faltaEmpenhar, valor: t.valor + l.valor }),
    { n: 0, pago: 0, aPagar: 0, falta: 0, valor: 0 }
  );
  const base = Math.max(tot.pago + tot.aPagar + tot.falta, 1);
  const diferenca = tot.valor - (tot.pago + tot.aPagar + tot.falta);
  const faixa = [
    { nome: "Pago no total", v: tot.pago, cor: COR_DINHEIRO.pago, nota: `Tudo o que já foi pago: ${brl(linhas[0].pago)} das emendas pagas por inteiro mais ${brl(linhas[1].pago)} já pagos das emendas pagas em parte. É o total da coluna “Pago” da tabela.` },
    { nome: "Empenhado, falta pagar", v: tot.aPagar, cor: COR_DINHEIRO.aPagar, nota: "Valor empenhado que ainda não foi pago. Se não for pago até 31/12, vira restos a pagar." },
    { nome: "Falta empenhar", v: tot.falta, cor: COR_DINHEIRO.semEmpenhar, nota: "Valor ainda sem empenho. Emendas impedidas e saldo já registrado como economia não entram." },
  ];
  const cel = "px-1 py-1.5 text-right tabular-nums sm:px-2";
  return (
    <section aria-label="Situação das emendas" className={CARTAO} style={{ ["--i" as string]: 3 }}>
      <h2 className={ROTULO}>Situação das emendas</h2>
      <p className="mt-1 text-[0.875rem] text-slate-600">
        {qtd(tot.n, "emenda")} a executar · <Valor v={tot.valor} formato="reais" rotulo="Valor a executar" />{p.impedidas > 0 && <> (fora desta conta: {qtd(p.impedidas, "impedida")}, <Valor v={im.impedido} formato="reais" rotulo="Emendas impedidas" />)</>}. Consolida onde está cada real; clicar numa linha abre a lista já filtrada.
      </p>
      <div className="mt-3 flex h-3.5 gap-0.5 overflow-hidden rounded-lg bg-slate-100" role="img" aria-label={faixa.map((x) => `${x.nome}: ${pct(x.v / base, 0)}`).join("; ")}>
        {faixa.map((x) => (
          <CaixaInfo key={x.nome} as="span" style={{ width: `${(x.v / base) * 100}%` }} className="block h-full" conteudo={<CaixaTitulo rotulo={x.nome} valor={brl(x.v)} lado={pct(x.v / base, 1)} ladoApoio="do total" />}>
            <span className="emd-preenche block h-full" style={{ backgroundColor: x.cor }} />
          </CaixaInfo>
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.78125rem] text-slate-600">
        {faixa.map((x) => (
          <li key={x.nome} className="flex items-center gap-1.5">
            <i className="inline-block h-2 w-2 rounded-[3px]" style={{ backgroundColor: x.cor }} aria-hidden />
            {x.nome} <b className="font-semibold text-cataguases-marinho"><Valor v={x.v} /></b> · {pct(x.v / base, 0)}
            <ComoCalcula claro titulo={x.nome} valor={brl(x.v)}>{x.nota}</ComoCalcula>
          </li>
        ))}
      </ul>
      <TabelaAdaptavel ate="media" className="mt-2">
        <table className="w-full text-[0.6875rem] sm:text-[0.875rem]">
          <thead>
            <tr className="text-[0.625rem] font-medium text-slate-600 sm:text-[0.75rem]">
              <th scope="col" className="px-1 py-1.5 sm:px-2 text-left font-medium">Situação da emenda</th>
              <th scope="col" className={cel + " font-medium"}>Emendas</th>
              <th scope="col" className={cel + " font-medium"}>Pago</th>
              <th scope="col" className={cel + " font-medium"}>Falta pagar</th>
              <th scope="col" className={cel + " font-medium"}>Falta empenhar</th>
              <th scope="col" className={cel + " font-medium"}>Valor</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => {
              const dinheiro = (v: number, forte = false) => (v > 0.005 ? <span className={forte ? "font-semibold text-cataguases-marinho" : undefined}><Valor v={v} formato="reais" /></span> : <span className="text-slate-400">–</span>);
              return (
                <tr key={l.chave} className="border-t border-slate-100 hover:bg-slate-50">
                  <th scope="row" className="px-1 py-1.5 sm:px-2 text-left font-normal">
                    <Link href={`/emendas/lista?fin=${l.filtro}&ano=${ano}`} className="flex items-center gap-2 text-cataguases-marinho hover:underline">
                      <i className="inline-block h-2.5 w-2.5 flex-none rounded-[3px]" style={{ backgroundColor: l.cor }} aria-hidden />
                      {l.nome}
                    </Link>
                  </th>
                  <td className={cel}>{l.quantidade}</td>
                  <td className={cel}>{dinheiro(l.pago, l.chave === "paga_parcial")}</td>
                  <td className={cel}>{dinheiro(l.aPagar)}</td>
                  <td className={cel}>{dinheiro(l.faltaEmpenhar)}</td>
                  <td className={cel}>{dinheiro(l.valor)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-cataguases-marinho/80 font-semibold text-cataguases-marinho">
              <th scope="row" className="px-1 py-1.5 sm:px-2 text-left font-semibold">Total a executar</th>
              <td className={cel}>{tot.n}</td>
              <td className={cel}><Valor v={tot.pago} formato="reais" /></td>
              <td className={cel}><Valor v={tot.aPagar} formato="reais" /></td>
              <td className={cel}><Valor v={tot.falta} formato="reais" /></td>
              <td className={cel}><Valor v={tot.valor} formato="reais" /></td>
            </tr>
            {p.impedidas > 0 && (
              <tr className="border-t border-slate-200 text-slate-600">
                <th scope="row" className="px-1 py-1.5 sm:px-2 text-left font-normal">
                  <Link href={`/emendas/lista?fin=impedida&ano=${ano}`} className="hover:underline">Impedidas (fora da conta)</Link>
                </th>
                <td className={cel}>{p.impedidas}</td>
                <td className={cel}>–</td>
                <td className={cel}>–</td>
                <td className={cel}>–</td>
                <td className={cel}><Valor v={im.impedido} formato="reais" /></td>
              </tr>
            )}
          </tfoot>
        </table>
      </TabelaAdaptavel>
      <p className="mt-3 rounded-xl border border-[color-mix(in_srgb,var(--modulo)_30%,transparent)] bg-[color-mix(in_srgb,var(--modulo)_8%,transparent)] px-3 py-2 text-[0.8125rem] text-slate-700">
        Pago + falta pagar + falta empenhar = valor de cada emenda
        {Math.abs(diferenca) > 0.5 ? (
          <>
            {" "}(diferença de <Valor v={Math.abs(diferenca)} formato="reais" rotulo="Diferença" />: empenho acima do valor da emenda, ou saldo já registrado como economia).
          </>
        ) : (
          "."
        )}{" "}
        Os valores aparecem em reais inteiros; passe o mouse para ver os centavos.
      </p>
    </section>
  );
}


/** Degrau 3: a lei sobre o mesmo dinheiro — pago, restos a pagar e o que falta empenhar, com as marcas dos limites. */
function MetaLegal({ p }: { p: Painel }) {
  const m = p.meta;
  const c = p.curva;
  const base = Math.max(m.base, 1);
  const f = (v: number) => Math.max(0, Math.min(100, (v / base) * 100));
  const alvo = m.metaDePagamento != null && m.metaDePagamento > 0 ? m.metaDePagamento : null;
  const partes = [
    { nome: "Pago", v: m.pago, cor: COR_DINHEIRO.pago },
    { nome: "Empenhado, falta pagar", v: m.restosAPagar, cor: COR_DINHEIRO.aPagar },
    { nome: "Falta empenhar", v: m.semEmpenho, cor: COR_DINHEIRO.semEmpenhar },
  ];
  const semLimite = "Informe o limite em Configurações › Exercício.";
  const todos: { nome: string; valor: number | null; risco?: boolean; apoio?: string; conta: string }[] = [
    { nome: "Pode ficar em restos a pagar", valor: m.tetoRestos, conta: m.tetoRestos != null ? `Limite do exercício: ${m.tetoRestosDescricao ?? "valor informado em Configurações"}. É o máximo empenhado que pode passar para o ano seguinte sem estar pago.` : semLimite },
    { nome: "Meta de pagamento até 31/12", valor: alvo, conta: alvo != null ? `Valor a executar (${brl(m.base)}) menos o que pode ficar em restos a pagar (${brl(m.tetoRestos ?? 0)}). É a marca branca na régua.` : semLimite },
    { nome: "Ainda falta pagar", valor: m.minimoAPagar, risco: (m.minimoAPagar ?? 0) > 0.005, conta: alvo != null ? `Meta de pagamento (${brl(alvo)}) menos o que já foi pago (${brl(m.pago)}).` : semLimite },
    {
      nome: "Ainda falta empenhar",
      valor: m.semEmpenho,
      risco: m.semEmpenho > 0.005,
      apoio: "Sem empenho + empenhos parciais",
      conta: `Parte do valor a executar (${brl(m.base)}) ainda sem empenho, que precisa ser empenhada até ${dataBr(m.limiteEmpenho)}. Emendas impedidas não entram.${m.economia > 0.5 ? ` Não entram ${brl(m.economia)} já registrados como economia.` : ""}`,
    },
  ];
  // Em visão parcial (um tipo ou algumas secretarias) os limites do município não se aplicam: ficam só os números que valem para ela.
  const numeros = m.escopo ? [{ nome: "Empenhado, falta pagar", valor: m.restosAPagar, conta: "Valor já empenhado que ainda não foi pago. Se não for pago até 31/12, vira restos a pagar." }, todos[3]] : todos;
  return (
    <section aria-label={m.escopo ? "Andamento do dinheiro" : "Meta legal do exercício"} className="mt-3 border-t border-white/15 pt-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-[0.8125rem] font-semibold uppercase tracking-[0.08em] text-[#B9C5D8]">{m.escopo ? "Andamento do dinheiro" : "Meta legal do exercício"}</h2>
        {c.necessarioSemanal !== null && c.necessarioSemanal > 0.005 && (
          <span className="text-[0.8125rem] text-[#C9D3E3]">
            {c.alvo.legal ? "Ritmo para a meta" : "Ritmo para pagar o que é executável"}: <Valor v={c.necessarioSemanal} />/semana (média recente: <Valor v={c.mediaSemanal} />
            {c.semData.valor > 0.5 && ", só pagamentos com data"})
          </span>
        )}
      </div>
      <div className={cn("relative mb-9", alvo != null ? "mt-7" : "mt-2.5")}>
        <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-lg bg-white/10" role="img" aria-label={partes.map((x) => `${x.nome} ${brl(x.v)}`).join("; ")}>
          {partes.map((x) => (
            <CaixaInfo key={x.nome} as="span" className="block h-full" style={{ width: `${f(x.v)}%` }} conteudo={<CaixaTitulo rotulo={x.nome} valor={brl(x.v)} lado={pct(x.v / base, 1)} ladoApoio="do valor a executar" />}>
              <span className="emd-preenche block h-full" style={{ backgroundColor: x.cor }} />
            </CaixaInfo>
          ))}
        </div>
        {alvo != null && (
          <span className="absolute -top-6 flex flex-col items-center" style={{ left: `${f(alvo)}%`, transform: `translateX(-${f(alvo) > 80 ? 100 : 50}%)` }}>
            <span className="whitespace-nowrap text-[0.8125rem] font-semibold">
              Meta de pagamento: <Valor v={alvo} />
            </span>
            <span className={cn("h-[1.125rem] w-0.5 bg-white", f(alvo) > 80 && "self-end")} aria-hidden />
          </span>
        )}
        <ul className="absolute left-0 top-[1.125rem] flex flex-wrap gap-x-3 text-[0.75rem] text-[#C9D3E3] max-md:static max-md:mt-6" aria-label="Legenda da régua">
          {partes.map((l) => (
            <li key={l.nome} className="flex items-center gap-1.5">
              <i className="inline-block h-2 w-2 flex-none rounded-[3px]" style={{ backgroundColor: l.cor }} aria-hidden />
              {l.nome}
            </li>
          ))}
          {m.tetoValor != null && (
            <li className="text-[#D3C6FF]">
              Obrigação de aprovar{m.tetoDescricao ? ` (${m.tetoDescricao})` : ""}: <Valor v={m.tetoValor} />
            </li>
          )}
        </ul>
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {numeros.map((n) => (
          <li key={n.nome} className="min-w-0">
            <span className="flex items-start gap-1 text-[0.8125rem] leading-tight text-[#C9D3E3]">
              <span className="min-w-0">{n.nome}</span>
              <span className="-mt-0.5"><ComoCalcula titulo={n.nome} valor={n.valor != null ? brl(n.valor) : "—"}>{n.conta}</ComoCalcula></span>
            </span>
            <b className={cn("block text-[1.375rem] font-semibold leading-tight tabular-nums tracking-[-0.02em]", n.risco ? "text-[#FECACA]" : "text-white")}>{n.valor != null ? <Valor v={n.valor} /> : "—"}</b>
            {n.apoio && <span className="block text-[0.75rem] leading-tight text-[#B9C5D8]">{n.apoio}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Atencao({ itens }: { itens: ItemAtencao[] }) {
  return (
    <section aria-label="O que precisa da sua atenção" data-tour="atencao-emendas" className="emd-entra flex flex-col rounded-2xl border border-slate-200 bg-white" style={{ ["--i" as string]: 1 }}>
      <div className="px-5 pb-1 pt-4">
        <Titulo ver={{ href: "/emendas/pendencias", rotulo: "Ver pendências" }}>O que fazer agora</Titulo>
      </div>
      {itens.length === 0 ? (
        <p className="flex flex-1 items-center justify-center px-5 py-10 text-center text-sm text-slate-600">Nada pedindo atenção agora. Bom sinal.</p>
      ) : (
        <ul className="flex flex-1 flex-col divide-y divide-slate-100 px-2 pb-2 pt-1">
          {itens.map((i) => (
            <li key={i.chave} className="flex min-h-[3.25rem] max-h-24 flex-1">
              <Link href={i.href} className="grid w-full grid-cols-[0.5rem_minmax(0,1fr)_auto_0.875rem] items-center gap-x-3 rounded-xl px-3 py-2 transition-colors hover:bg-slate-100">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: COR_GRAVIDADE[i.gravidade] }} aria-hidden />
                <span className="min-w-0 text-[0.84375rem] font-medium leading-snug text-cataguases-marinho">
                  {i.titulo}
                  <small className="block text-[0.75rem] font-normal text-slate-600">{i.detalhe}</small>
                </span>
                <span className="text-[1.125rem] font-semibold tracking-tight tabular-nums" style={{ color: COR_GRAVIDADE[i.gravidade] }}>
                  {i.rotuloQuantidade ?? i.quantidade}
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-500" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="border-t border-slate-200 px-5 py-2.5 text-[0.78125rem] text-slate-600">Só aparece o que tem alguma emenda envolvida.</p>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Por tipo
// ---------------------------------------------------------------------------------------------------------------------

function Tipos({ p, ano }: { p: Painel; ano: number }) {
  return (
    <div className="grid gap-3.5 sm:grid-cols-[repeat(3,minmax(0,1fr))]">
      {p.tipos.map((t, k) => {
        const info = TIPOS_EXECUCAO[t.tipo];
        return (
          <CaixaInfo
            key={t.tipo}
            as="div"
            conteudo={
              <>
                <CaixaTitulo rotulo={`${info.nome} · a executar`} valor={brl(t.valor)} />
                <CaixaLinhas
                  linhas={[
                    ...(t.impedido > 0 ? [{ rotulo: "Indicado", valor: brl(t.indicado) }, { rotulo: "Impedidas (fora da conta)", valor: brl(t.impedido) }] : []),
                    { rotulo: "Empenhado", valor: brl(t.empenhado), cor: COR_DINHEIRO.empenhado },
                    { rotulo: "Pago", valor: brl(t.pago), cor: COR_DINHEIRO.pago },
                    { rotulo: "A pagar", valor: brl(Math.max(0, t.empenhado - t.pago)), cor: COR_DINHEIRO.aPagar },
                  ]}
                />
                <CaixaNota>Clique para abrir só as emendas deste tipo.</CaixaNota>
              </>
            }
          >
            <Link
              href={`/emendas/lista?t=${t.tipo}&ano=${ano}`}
              className="emd-entra emd-ergue flex h-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 xl:gap-4"
              style={{ borderLeft: `6px solid ${info.cor}`, ["--i" as string]: 2 + k }}
            >
              <Anel fracao={t.valor ? t.pago / t.valor : 0} cor={info.cor} rotulo="pago" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline justify-between gap-x-2 font-semibold text-cataguases-marinho">
                  {info.nome}
                  <small className="text-[0.78125rem] font-normal text-slate-600">{qtd(t.quantidade, "emenda")}</small>
                </p>
                <p className="mt-0.5 text-[1.375rem] font-semibold leading-tight tracking-[-0.02em] tabular-nums text-cataguases-marinho"><span className="whitespace-nowrap"><Valor v={t.valor} rotulo="A executar" /></span> <small className="text-[0.75rem] font-normal tracking-normal text-slate-600">a executar</small></p>
                <p className="mt-1 flex flex-wrap gap-x-3 text-[0.78125rem] text-slate-600">
                  <span>
                    Empenhado <b className="font-semibold text-cataguases-marinho">{pct(t.valor ? t.empenhado / t.valor : 0, 0)}</b>
                  </span>
                  <span>
                    <b className="font-semibold text-cataguases-marinho">{t.comPendencia}</b> com pendência
                    {t.altas > 0 && <b className="ml-1 font-semibold text-red-700">· {t.altas} {t.altas > 1 ? "altas" : "alta"}</b>}
                  </span>
                </p>
              </div>
            </Link>
          </CaixaInfo>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Ritmo dos pagamentos e funil
// ---------------------------------------------------------------------------------------------------------------------

function Ritmo({ p, ano, diasFim }: { p: Painel; ano: number; diasFim: number }) {
  const c = p.curva;
  const W = 640, H = 236, L = 38, R = 12, T = 18, B = 26;
  const iw = W - L - R, ih = H - T - B;
  const X = (m: number) => L + (m / 12) * iw;
  const Y = (f: number) => T + ih - f * ih;
  const xs = [0, ...c.pontos.map((pt, i) => (i === c.pontos.length - 1 && c.hojeMes > 0 && diasFim >= 0 ? hojeNoMes(c.hojeMes, diasFim) : pt.mes))];
  const ys = [0, ...c.pontos.map((pt) => pt.fracao)];
  const pts = xs.map((x, i) => [X(x), Y(ys[i])] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const ult = pts[pts.length - 1];
  const area = `${d} L${ult[0].toFixed(1)} ${Y(0)} L${pts[0][0]} ${Y(0)} Z`;
  const emCurso = c.necessarioSemanal !== null;
  const gid = `ritmo-${ano}`;

  return (
    <section aria-label="Ritmo dos pagamentos" className={CARTAO} style={{ ["--i" as string]: 5 }}>
      <Titulo ver={{ href: `/emendas/relatorios?ano=${ano}`, rotulo: "Relatórios" }}>Ritmo dos pagamentos</Titulo>
      <div className="mt-3 flex flex-wrap gap-2">
        <Numero rotulo="Pago até hoje" valor={<Valor v={p.meta.pago} />} />
        {emCurso && <Numero rotulo="Média das últimas 8 semanas" valor={<Valor v={c.mediaSemanal} />} apoio="por semana" />}
        {emCurso && <Numero rotulo={c.alvo.legal ? "Para a meta legal, precisa de" : "Para pagar o executável, precisa de"} valor={<Valor v={c.necessarioSemanal ?? 0} />} apoio="por semana" alerta={(c.necessarioSemanal ?? 0) > 0.005} />}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-3 block h-auto w-full overflow-visible" role="img" aria-label={`Pago acumulado: ${pct(c.fracaoHoje, 1)} do valor a executar até hoje`}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={Y(f)} y2={Y(f)} className="stroke-slate-200" strokeDasharray={f ? "3 4" : undefined} />
            <text x={L - 8} y={Y(f) + 4} textAnchor="end" fontSize="11" className="fill-slate-500">
              {Math.round(f * 100)}%
            </text>
          </g>
        ))}
        {MESES.map((m, i) => (
          <text key={m} x={X(i + 0.5)} y={H - 6} textAnchor="middle" fontSize="11" className="fill-slate-500">
            {m}
          </text>
        ))}
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={COR_DINHEIRO.pago} stopOpacity=".35" />
            <stop offset="1" stopColor={COR_DINHEIRO.pago} stopOpacity="0" />
          </linearGradient>
        </defs>
        {pts.length > 1 && <path d={area} fill={`url(#${gid})`} className="emd-preenche" />}
        {emCurso && pts.length > 1 && (
          <>
            <path d={`M${ult[0].toFixed(1)} ${ult[1].toFixed(1)} L${X(12)} ${Y(Math.max(c.alvo.fracao, c.fracaoHoje))}`} fill="none" stroke={COR_DINHEIRO.aPagar} strokeWidth="2" strokeDasharray="5 5" />
            {c.projecaoFim !== null && <path d={`M${ult[0].toFixed(1)} ${ult[1].toFixed(1)} L${X(12)} ${Y(c.projecaoFim)}`} fill="none" strokeWidth="2" strokeDasharray="2 5" strokeLinecap="round" className="stroke-slate-500" />}
            <text x={X(12)} y={Math.abs(Y(c.alvo.fracao) - ult[1]) < 28 ? Math.min(Y(c.alvo.fracao), ult[1]) - 30 : Y(c.alvo.fracao) - 7} textAnchor="end" fontSize="11" fontWeight="600" fill={COR_DINHEIRO.aPagar}>
              {c.alvo.legal ? "Meta legal" : "A executar"}: {pct(c.alvo.fracao, 0)} em 31/12
            </text>
            {c.projecaoFim !== null && (
              <text x={X(12)} y={Y(c.projecaoFim) + 32} textAnchor="end" fontSize="11" className="fill-slate-500" style={{ paintOrder: "stroke", stroke: "rgb(var(--surface))", strokeWidth: 3.5 }}>
                Ritmo atual: {Math.round(c.projecaoFim * 100)}%
              </text>
            )}
          </>
        )}
        {pts.length > 1 && <path d={d} fill="none" stroke={COR_DINHEIRO.pago} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="emd-traco" />}
        {pts.length > 1 && (
          <>
            <line x1={ult[0]} x2={ult[0]} y1={Y(0)} y2={ult[1]} stroke="#E9A63B" strokeWidth="1.5" strokeDasharray="3 3" />
            <circle cx={ult[0]} cy={ult[1]} r="5" fill={COR_DINHEIRO.pago} strokeWidth="2" className="stroke-[color:rgb(var(--surface))]" />
            <text x={ult[0] - 9} y={ult[1] - 12} textAnchor="end" fontSize="11" fontWeight="600" className="fill-slate-700" style={{ paintOrder: "stroke", stroke: "rgb(var(--surface))", strokeWidth: 3.5 }}>
              Hoje: {pct(c.fracaoHoje, 1)}
            </text>
          </>
        )}
      </svg>
      {c.semData.valor > 0.5 && (
        <p className="mt-2 text-[0.75rem] leading-snug text-slate-600">
          <Valor v={c.semData.valor} /> em {c.semData.quantidade} {c.semData.quantidade === 1 ? "pagamento veio" : "pagamentos vieram"} do IPM sem data: entram no total pago (somados em hoje), mas não na média semanal, que por isso pode estar menor que a real.
        </p>
      )}
    </section>
  );
}

/** Posição (em meses, 0–12) de "hoje" dentro do ano, a partir do mês corrente e dos dias que faltam até 31/12. */
function hojeNoMes(mes: number, diasFim: number): number {
  const dias = Math.max(0, 365 - diasFim);
  return Math.min(12, Math.max(mes - 1, (dias / 365) * 12));
}

function Numero({ rotulo, valor, apoio, alerta }: { rotulo: string; valor: React.ReactNode; apoio?: string; alerta?: boolean }) {
  return (
    <div className={cn("min-w-[8.5rem] flex-1 rounded-xl border px-3 py-2", alerta ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50")}>
      <span className="block text-[0.75rem] text-slate-600">{rotulo}</span>
      <b className="text-[1.0625rem] tracking-[-0.02em] tabular-nums text-cataguases-marinho">{valor}</b>
      {apoio && <span className="block text-[0.75rem] text-slate-600">{apoio}</span>}
    </div>
  );
}

function Funil({ p, ano }: { p: Painel; ano: number }) {
  const maior = Math.max(1, ...p.funil.map((f) => f.quantidade));
  const total = p.funil.reduce((s, f) => s + f.quantidade, 0) || 1;
  return (
    <section aria-label="Onde estão as emendas" className={cn(CARTAO, "flex flex-col")} style={{ ["--i" as string]: 6 }}>
      <Titulo ver={{ href: `/emendas/lista?ano=${ano}`, rotulo: "Abrir a lista" }}>Onde estão as emendas</Titulo>
      <ol className="mt-3 flex flex-1 flex-col gap-1">
        {p.funil.map((f, i) => (
          <li key={f.chave} className="flex flex-1">
            <CaixaInfo as="div" className="flex w-full" conteudo={<CaixaTitulo rotulo={f.nome} valor={qtd(f.quantidade, "emenda")} lado={pct(f.quantidade / total, 0)} ladoApoio="do total" />}>
              <Link href={`/emendas/lista?ano=${ano}`} className="grid w-full grid-cols-[1.375rem_minmax(0,7.5rem)_minmax(0,1fr)_2.5rem] items-center gap-2.5 rounded-xl px-1.5 py-1 transition-colors hover:bg-slate-100">
                <span className={cn("grid h-[1.375rem] w-[1.375rem] place-items-center rounded-full text-[0.75rem] font-semibold", p.gargalo?.nome === f.nome ? "bg-amber-100 text-amber-800" : "bg-[color-mix(in_srgb,var(--modulo)_12%,transparent)] text-[color:var(--modulo-tinta)]")}>{i + 1}</span>
                <span className="text-[0.8125rem] leading-tight text-cataguases-marinho">{f.nome}</span>
                <span className="h-[1.375rem] overflow-hidden rounded-lg bg-slate-100">
                  <span className="emd-preenche block h-full rounded-lg" style={{ width: `${f.quantidade ? Math.max(4, (f.quantidade / maior) * 100) : 0}%`, backgroundColor: COR_FUNIL[i] }} />
                </span>
                <span className="text-right text-[0.9375rem] font-semibold tabular-nums text-cataguases-marinho">{f.quantidade}</span>
              </Link>
            </CaixaInfo>
          </li>
        ))}
      </ol>
      {p.gargalo && (
        <p className="mt-3 flex items-start gap-2 text-[0.78125rem] leading-snug text-slate-600">
          <span aria-hidden className="text-amber-600">▲</span>
          <span>
            <b className="font-semibold text-amber-700">Onde mais acumula:</b> {p.gargalo.quantidade} emendas estão em <b className="font-semibold text-cataguases-marinho">{p.gargalo.nome}</b>.
          </span>
        </p>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Vereadores, Saúde e secretarias
// ---------------------------------------------------------------------------------------------------------------------

function Vereadores({ p, ano }: { p: Painel; ano: number }) {
  const [ordem, setOrdem] = React.useState<"pago" | "falta">("pago");
  const linhas = p.vereadores
    .slice()
    .sort((a, b) => (ordem === "pago" ? b.pago / (b.aExecutar || 1) - a.pago / (a.aExecutar || 1) : b.aExecutar - b.pago - (a.aExecutar - a.pago)))
    .slice(0, 8);
  return (
    <section aria-label="Execução por vereador" className={CARTAO} style={{ ["--i" as string]: 7 }}>
      <h2 className={cn(ROTULO, "flex flex-wrap items-center justify-between gap-2")}>
        <span>Execução por vereador</span>
        <span className="inline-flex gap-0.5 rounded-[0.625rem] border border-slate-200 bg-slate-50 p-[3px] font-medium normal-case tracking-normal" role="group" aria-label="Ordenar">
          {(["pago", "falta"] as const).map((o) => (
            <button key={o} type="button" aria-pressed={ordem === o} onClick={() => setOrdem(o)} className={cn("h-7 rounded-lg px-2.5 text-[0.78125rem]", ordem === o ? "bg-white font-semibold text-cataguases-marinho shadow-sm" : "text-slate-600 hover:text-cataguases-marinho")}>
              {o === "pago" ? "Mais pagos" : "Mais a executar"}
            </button>
          ))}
        </span>
      </h2>
      <ul className="mt-3 flex flex-col gap-px">
        {linhas.map((v) => {
          const base = v.aExecutar || 1;
          return (
            <li key={v.id}>
              <CaixaInfo
                as="div"
                conteudo={
                  <>
                    <CaixaTitulo rotulo="Vereador" valor={v.nome} />
                    <CaixaLinhas
                      linhas={[
                        { rotulo: "A executar", valor: brl(v.aExecutar), forte: true },
                        ...(v.cota > v.aExecutar ? [{ rotulo: "Indicado", valor: brl(v.cota) }, { rotulo: "Impedidas (fora da conta)", valor: brl(v.cota - v.aExecutar) }] : []),
                        { rotulo: "Pago", valor: brl(v.pago), cor: COR_DINHEIRO.pago },
                        { rotulo: "Empenhado, a pagar", valor: brl(v.empenhadoAPagar), cor: COR_DINHEIRO.aPagar },
                        { rotulo: "Falta empenhar", valor: brl(v.semEmpenhar), cor: COR_DINHEIRO.semEmpenhar },
                      ]}
                    />
                    <CaixaNota>{v.saudeOk ? "Mínimo de Saúde atendido." : "Abaixo do mínimo de Saúde (alerta)."}</CaixaNota>
                  </>
                }
              >
                <Link href={`/emendas/lista?v=${v.id}&ano=${ano}`} className="grid grid-cols-[1.75rem_minmax(0,9.5rem)_minmax(0,1fr)_2.75rem_1.25rem] items-center gap-x-2.5 rounded-lg px-2 py-1.5 text-[0.8125rem] transition-colors hover:bg-slate-100 max-sm:grid-cols-[1.5rem_minmax(0,1fr)_2.75rem_1.25rem]">
                  <span className="font-mono text-[0.75rem] text-slate-500">{String(v.numero).padStart(2, "0")}</span>
                  <span className="truncate text-cataguases-marinho">{v.nome}</span>
                  <span className="flex h-3.5 gap-px overflow-hidden rounded-[5px] bg-slate-100 max-sm:hidden" aria-hidden>
                    <i className="emd-preenche block h-full" style={{ width: `${(v.pago / base) * 100}%`, backgroundColor: COR_DINHEIRO.pago }} />
                    <i className="emd-preenche block h-full" style={{ width: `${(v.empenhadoAPagar / base) * 100}%`, backgroundColor: COR_DINHEIRO.aPagar }} />
                    <i className="emd-preenche block h-full" style={{ width: `${(v.semEmpenhar / base) * 100}%`, backgroundColor: COR_DINHEIRO.semEmpenhar }} />
                  </span>
                  <span className="text-right text-[0.78125rem] font-semibold tabular-nums">{pct(v.pago / base, 0)}</span>
                  <span className={cn("grid h-4 w-4 place-items-center rounded-full text-[0.75rem] font-bold", v.saudeOk ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800")} title={v.saudeOk ? "Mínimo de Saúde atendido" : "Abaixo do mínimo de Saúde"}>
                    {v.saudeOk ? "✓" : "!"}
                  </span>
                </Link>
              </CaixaInfo>
            </li>
          );
        })}
      </ul>
      <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.75rem] text-slate-600">
        <Marca cor={COR_DINHEIRO.pago}>Pago</Marca>
        <Marca cor={COR_DINHEIRO.aPagar}>Empenhado a pagar</Marca>
        <Marca cor={COR_DINHEIRO.semEmpenhar}>Falta empenhar</Marca>
        <Link href="/emendas/vereadores" className={cn(LINK_TITULO, "ml-auto text-[0.75rem]")}>
          Ver todos
        </Link>
      </p>
    </section>
  );
}

function Marca({ cor, children }: { cor: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <i className="inline-block h-2 w-2 rounded-[3px]" style={{ backgroundColor: cor }} aria-hidden />
      {children}
    </span>
  );
}

function Medidor({ fracao, minimo, ok }: { fracao: number; minimo: number; ok: boolean }) {
  const cx = 62, cy = 66, r = 50;
  const pt = (f: number): [number, number] => [cx + r * Math.cos(Math.PI * (1 - f)), cy - r * Math.sin(Math.PI * (1 - f))];
  const a0 = pt(0), a1 = pt(1), v = pt(Math.min(1, fracao));
  const mx = Math.cos(Math.PI * (1 - minimo / 100)), my = Math.sin(Math.PI * (1 - minimo / 100));
  return (
    <svg viewBox="0 0 124 78" className="h-[4.875rem] w-[7.75rem] flex-none" role="img" aria-label={`${pct(fracao, 1)} do indicado na Saúde; mínimo de ${minimo}%`}>
      <path d={`M${a0[0]} ${a0[1]} A${r} ${r} 0 0 1 ${a1[0]} ${a1[1]}`} fill="none" strokeWidth="11" strokeLinecap="round" className="stroke-slate-200" />
      <path d={`M${a0[0]} ${a0[1]} A${r} ${r} 0 0 1 ${v[0].toFixed(1)} ${v[1].toFixed(1)}`} fill="none" stroke={ok ? "#059669" : "#D97706"} strokeWidth="11" strokeLinecap="round" pathLength={1} className="emd-traco" />
      <line x1={cx + (r - 9) * mx} y1={cy - (r - 9) * my} x2={cx + (r + 9) * mx} y2={cy - (r + 9) * my} strokeWidth="2" className="stroke-slate-800" />
      <text x={cx} y={cy - 12} textAnchor="middle" fontSize="11" className="fill-slate-500">
        mínimo {minimo}%
      </text>
    </svg>
  );
}

function SaudeSecretarias({ p }: { p: Painel }) {
  const top = p.secretarias.slice(0, 6);
  const resto = p.secretarias.slice(6);
  const linhas = resto.length ? [...top, { nome: "Demais", total: resto.reduce((s, x) => s + x.total, 0), indicado: resto.reduce((s, x) => s + x.indicado, 0), pago: resto.reduce((s, x) => s + x.pago, 0) }] : top;
  const maior = Math.max(1, ...linhas.map((l) => l.total));
  return (
    <section aria-label="Saúde e secretarias" className={cn(CARTAO, "flex flex-col")} style={{ ["--i" as string]: 8 }}>
      <Titulo ver={{ href: "/emendas/secretarias", rotulo: "Ver secretarias" }}>Saúde e secretarias</Titulo>
      <CaixaInfo
        as="div"
        conteudo={
          <>
            <CaixaTitulo rotulo="Na Saúde" valor={brl(p.saude.valor)} lado={pct(p.saude.fracao, 1)} ladoApoio={`mínimo ${p.saude.minimoPct}%`} />
            <CaixaNota>O mínimo é regra da indicação: a conta é sobre o total indicado do exercício. Do valor a executar, a Saúde fica com {brl(p.saude.aExecutar)} ({pct(p.saude.fracaoAExecutar, 1)}).</CaixaNota>
          </>
        }
      >
        <div className="my-3 flex items-center gap-4">
          <Medidor fracao={p.saude.fracao} minimo={p.saude.minimoPct} ok={p.saude.ok} />
          <div>
            <b className="text-[1.5rem] leading-none tracking-[-0.03em] tabular-nums text-cataguases-marinho">{pct(p.saude.fracao, 1)}</b>
            <span className="block text-[0.78125rem] text-slate-600">do indicado na Saúde · <Valor v={p.saude.valor} /></span>
            {p.impedidas > 0 && <span className="block text-[0.78125rem] text-slate-600">a executar: <Valor v={p.saude.aExecutar} /> ({pct(p.saude.fracaoAExecutar, 1)})</span>}
            <span className={cn("mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold", p.saude.ok ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>
              {p.saude.ok ? `✓ Mínimo de ${p.saude.minimoPct}% atendido` : `Abaixo do mínimo de ${p.saude.minimoPct}%`}
            </span>
          </div>
        </div>
      </CaixaInfo>
      <ul className="flex flex-1 flex-col justify-between gap-1.5 border-t border-slate-200 pt-3">
        {linhas.map((s) => (
          <li key={s.nome}>
            <CaixaInfo as="div" conteudo={<><CaixaTitulo rotulo="Secretaria" valor={s.nome} /><CaixaLinhas linhas={[{ rotulo: "A executar", valor: brl(s.total), forte: true }, ...(s.indicado > s.total ? [{ rotulo: "Indicado", valor: brl(s.indicado) }] : []), { rotulo: "Pago", valor: brl(s.pago), cor: COR_DINHEIRO.pago, apoio: pct(s.total ? s.pago / s.total : 0, 0) }]} /></>}>
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_4.75rem] items-center gap-2.5 text-[0.8125rem] max-sm:grid-cols-[minmax(0,1fr)_4.75rem]">
                <span className="truncate text-cataguases-marinho">{s.nome}</span>
                <span className="flex h-2 overflow-hidden rounded bg-slate-100 max-sm:hidden" aria-hidden>
                  <i className="emd-preenche block h-full" style={{ width: `${(s.pago / maior) * 100}%`, backgroundColor: COR_DINHEIRO.pago }} />
                  <i className="emd-preenche block h-full opacity-60" style={{ width: `${(Math.max(0, s.total - s.pago) / maior) * 100}%`, backgroundColor: COR_DINHEIRO.semEmpenhar }} />
                </span>
                <span className="text-right text-[0.78125rem] font-semibold tabular-nums"><Valor v={s.total} rotulo={s.nome} /></span>
              </div>
            </CaixaInfo>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Atividade e prazos
// ---------------------------------------------------------------------------------------------------------------------

const ICONE_ATIVIDADE = { pagamento: Coins, empenho: FileCheck2, anulacao: Undo2, outro: BookOpenCheck } as const;
const COR_ATIVIDADE = { pagamento: COR_DINHEIRO.pago, empenho: COR_DINHEIRO.empenhado, anulacao: "#94A3B8", outro: "#6B4FBB" } as const;

function Atividade({ p, ano }: { p: Painel; ano: number }) {
  return (
    <section aria-label="Atividade recente" className={CARTAO} style={{ ["--i" as string]: 9 }}>
      <Titulo>Últimos lançamentos</Titulo>
      {p.atividade.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">Nenhum lançamento financeiro neste exercício ainda.</p>
      ) : (
        <ul className="mt-2 flex flex-col">
          {p.atividade.map((a, i) => {
            const Icone = ICONE_ATIVIDADE[a.tipo];
            return (
              <li key={`${a.numeroEmenda}-${a.data}-${i}`} className="border-b border-slate-100 last:border-0">
                <Link href={`/emendas/lista?numeros=${a.numeroEmenda}&ano=${ano}`} className="grid grid-cols-[1.875rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-1 py-2.5 transition-colors hover:bg-slate-50">
                  <span className="grid h-[1.875rem] w-[1.875rem] place-items-center rounded-full text-white" style={{ backgroundColor: COR_ATIVIDADE[a.tipo] }}>
                    <Icone className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0 text-[0.8125rem] text-cataguases-marinho">
                    <b className="font-medium">{a.texto}</b> na emenda {a.numeroEmenda}
                    <small className="block truncate text-[0.75rem] text-slate-600">{a.secretaria}</small>
                  </span>
                  <span className="whitespace-nowrap text-[0.75rem] text-slate-600">{a.quando}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Prazos({ p }: { p: Painel }) {
  return (
    <section aria-label="Próximos prazos" className={cn(CARTAO, "flex flex-col")} style={{ ["--i" as string]: 10 }}>
      <Titulo ver={{ href: "/emendas/pendencias", rotulo: "Ver pendências" }}>O que vence nas próximas semanas</Titulo>
      <ul className="mt-2 flex flex-1 flex-col">
        {p.prazos.map((x) => {
          const cor = x.dias <= 7 ? "bg-red-50 text-red-700" : x.dias <= 21 ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-700";
          return (
            <li key={`${x.dias}-${x.titulo}`} className="grid flex-1 grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3 border-b border-slate-100 py-2.5 last:border-0">
              <span className={cn("rounded-[0.625rem] px-2 py-1 text-center text-[0.78125rem] font-semibold tabular-nums", cor)}>{x.dias === 0 ? "hoje" : `${x.dias} ${x.dias === 1 ? "dia" : "dias"}`}</span>
              <span className="min-w-0 text-[0.8125rem] text-cataguases-marinho">
                {x.titulo}
                <small className="block text-[0.75rem] text-slate-600">{x.detalhe}</small>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------

/** Valor abreviado (R$ 5,16 mi) que, com o mouse parado, mostra o valor exato em reais. */
const OPCOES_VISAO: { valor: "todas" | "direta" | "repasse"; rotulo: string }[] = [
  { valor: "todas", rotulo: "Todas" },
  { valor: "direta", rotulo: "Execução direta" },
  { valor: "repasse", rotulo: "Repasse" },
];

/** Filtro de tipo de execução do painel: troca a visão pela URL (?tipo=), sem tocar no exercício. */
function SeletorVisao({ ano, valor }: { ano: number; valor: "todas" | "direta" | "repasse" }) {
  return (
    <nav aria-label="Filtrar por tipo de execução" className="flex flex-wrap gap-1.5">
      {OPCOES_VISAO.map((o) => {
        const ativo = o.valor === valor;
        const href = o.valor === "todas" ? `/emendas?ano=${ano}` : `/emendas?ano=${ano}&tipo=${o.valor}`;
        return (
          <Link
            key={o.valor}
            href={href}
            aria-current={ativo ? "page" : undefined}
            className={cn(
              "min-h-9 rounded-full border px-3.5 py-1.5 text-[0.8125rem] font-medium transition-colors",
              ativo ? "border-cataguases-marinho bg-cataguases-marinho text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            )}
          >
            {o.rotulo}
          </Link>
        );
      })}
    </nav>
  );
}

export function PainelAbertura({ painel: p, ano, saudacao, dataExtenso, diasFim, tipoSel = "todas" }: { painel: Painel; ano: number; saudacao: string; dataExtenso: string; diasFim: number; tipoSel?: "todas" | "direta" | "repasse" }) {
  return (
    <div className="flex flex-col gap-3.5">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="text-[1.5rem] font-semibold leading-tight tracking-[-0.025em] text-cataguases-marinho text-balance">{saudacao}</h1>
          <p className="mt-0.5 text-[0.875rem] text-slate-600">
            {dataExtenso}
            {" "}
            · exercício de {ano}
          </p>
        </div>
        <SeletorVisao ano={ano} valor={tipoSel} />
      </header>
      {p.meta.escopo && (
        <p className="-mt-1 text-[0.8125rem] text-slate-600">
          Mostrando só <b className="font-semibold text-cataguases-marinho">{p.meta.escopo}</b>. A meta legal e os limites são do município inteiro{p.meta.municipioEmTodas ? ": veja em “Todas”." : " e não entram aqui."}
        </p>
      )}

      <Frase p={p} diasFim={diasFim - diasEntre(p.meta.limiteEmpenho, `${ano}-12-31`)} />
      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,22rem)]">
        <Hero p={p} ano={ano} />
        <Atencao itens={p.atencao} />
      </div>
      <Tipos p={p} ano={ano} />
      <div className="grid gap-3.5 lg:grid-cols-2">
        <Atividade p={p} ano={ano} />
        <Prazos p={p} />
      </div>
      <BlocoRecolhivel chave="emendas-painel-situacao" titulo="Situação das emendas" resumo="tabela com pago, falta pagar e falta empenhar de cada situação">
        <SituacaoEmendas p={p} ano={ano} />
      </BlocoRecolhivel>
      <BlocoRecolhivel chave="emendas-painel-analise" titulo="Análise" resumo="ritmo dos pagamentos, etapas, vereadores, Saúde e secretarias">
      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Ritmo p={p} ano={ano} diasFim={diasFim} />
        <Funil p={p} ano={ano} />
      </div>
      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Vereadores p={p} ano={ano} />
        <SaudeSecretarias p={p} />
      </div>
      </BlocoRecolhivel>
    </div>
  );
}
