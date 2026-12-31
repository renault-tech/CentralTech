"use client";

import * as React from "react";

import type { Partes, PontoMes } from "@/lib/emendas/portal-agregados";
import { brl, brlCurto, pct } from "@/lib/emendas/regras";

import { LinhaDica, useDica } from "./dica";

/** As partes do valor a executar, sempre com a mesma cor e a mesma ordem em todo o portal. */
export const SERIES = [
  { chave: "pago", nome: "Pago", cor: "var(--s-pago)", classe: "portal-seg-pago", explica: "Dinheiro que já saiu do caixa para o beneficiário ou o fornecedor." },
  { chave: "aPagar", nome: "Empenhado, a pagar", cor: "var(--s-apagar)", classe: "portal-seg-apagar", explica: "Valor já reservado (empenhado), que será pago após a entrega ou a prestação." },
  { chave: "aEmpenhar", nome: "Ainda não empenhado", cor: "var(--s-aempenhar)", classe: "portal-seg-aempenhar", explica: "Parte da emenda ainda em preparação (documentos, plano de trabalho, compra)." },
  { chave: "naoUtilizado", nome: "Não utilizado", cor: "var(--s-nao)", classe: "portal-seg-nao", explica: "Sobra de uma emenda concluída por menos que o valor indicado." },
] as const;

/** Número que conta até o valor (respeita "reduzir movimento"). */
export function useContagem(alvo: number, duracao = 1100): number {
  const [v, setV] = React.useState(alvo);
  const anterior = React.useRef(0);
  React.useEffect(() => {
    const de = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? alvo : anterior.current;
    const inicio = performance.now();
    let raf = 0;
    const passo = (t: number) => {
      const k = Math.min(1, (t - inicio) / duracao);
      const e = 1 - Math.pow(1 - k, 4);
      setV(de + (alvo - de) * e);
      if (k < 1) raf = requestAnimationFrame(passo);
      else anterior.current = alvo;
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [alvo, duracao]);
  return v;
}

function conteudoPartes(titulo: string, p: Partes, extra?: React.ReactNode) {
  return (
    <div>
      <p className="mb-1 font-semibold text-[var(--p-tinta)]">{titulo}</p>
      <LinhaDica rotulo={p.impedido > 0 ? "A executar" : "Valor"} valor={brl(p.total)} forte />
      {p.impedido > 0 && <LinhaDica rotulo="Com impedimento (fora da conta)" valor={brl(p.impedido)} />}
      {SERIES.filter((s) => p[s.chave] > 0.004).map((s) => (
        <LinhaDica key={s.chave} cor={s.cor} rotulo={s.nome} valor={`${brl(p[s.chave])} · ${pct(p[s.chave] / (p.total || 1))}`} />
      ))}
      {extra}
    </div>
  );
}

/** Barra empilhada pago | a pagar | a empenhar | não utilizado. Cada parte tem a própria dica. */
export function BarraExecucao({ p, altura = 10, titulo, semDica }: { p: Partes; altura?: number; titulo: string; /** a linha em volta já tem a própria dica */ semDica?: boolean }) {
  const dica = useDica();
  const total = p.total || 1;
  return (
    <div
      className="portal-barra"
      style={{ height: altura }}
      role="img"
      aria-label={`${titulo}: pago ${pct(p.pago / total)}, empenhado a pagar ${pct(p.aPagar / total)}, ainda não empenhado ${pct(p.aEmpenhar / total)}`}
    >
      {SERIES.map((s) =>
        p[s.chave] > 0.004 ? (
          <span key={s.chave} className={s.classe} style={{ flexGrow: p[s.chave] / total, flexBasis: 0 }} {...(semDica ? {} : dica(conteudoPartes(titulo, p, <p className="mt-1.5 text-xs text-[var(--p-tinta-3)]">{s.nome}: {s.explica}</p>)))} />
        ) : null
      )}
      {p.total <= 0 && <span className="portal-seg-aempenhar" style={{ flexGrow: 1 }} />}
    </div>
  );
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Curva acumulada dos pagamentos no ano, com mira vertical que segue o mouse. O trecho tracejado no fim é o que foi pago sem data informada. */
export function CurvaPagamentos({ pontos, total, ano, mesAtual, semData }: { pontos: PontoMes[]; total: number; ano: number; mesAtual: number; /** pago sem data informada: entra no total de hoje, não num mês */ semData: number }) {
  const [foco, setFoco] = React.useState<number | null>(null);
  const ref = React.useRef<SVGSVGElement>(null);
  const caixa = React.useRef<HTMLDivElement>(null);
  // Desenha na largura real do cartão: os rótulos ficam sempre com 11 px, em qualquer tela.
  const [{ L, A }, setMedida] = React.useState({ L: 720, A: 200 });
  React.useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    // Largura E altura do cartão: o gráfico ocupa o que sobra, em qualquer tela, sem cortar nem deixar buraco.
    const medir = () =>
      setMedida((ant) => {
        const novo = { L: Math.max(260, Math.round(el.clientWidth)), A: Math.min(900, Math.max(110, Math.round(el.clientHeight))) };
        return novo.L === ant.L && novo.A === ant.A ? ant : novo;
      });
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const m = { e: 8, d: 8, t: 16, b: 28 };
  const ate = Math.max(1, Math.min(12, mesAtual));
  const usados = pontos.slice(0, ate);
  const pagoHoje = (usados.at(-1)?.acumulado ?? 0) + semData;
  const max = Math.max(total, pagoHoje, 1);
  const x = (i: number) => m.e + (i / 11) * (L - m.e - m.d);
  const y = (v: number) => m.t + (1 - v / max) * (A - m.t - m.b);
  const caminho = usados.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.acumulado).toFixed(1)}`).join(" ");
  const area = `${caminho} L${x(usados.length - 1).toFixed(1)},${y(0)} L${x(0)},${y(0)} Z`;
  const guias = [0.25, 0.5, 0.75, 1].map((k) => k * max);

  const mover = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const rel = ((clientX - r.left) / r.width) * L;
    const i = Math.round(((rel - m.e) / (L - m.e - m.d)) * 11);
    setFoco(Math.max(0, Math.min(usados.length - 1, i)));
  };
  const p = foco !== null ? usados[foco] : null;

  return (
    <div className="relative min-h-[7rem] flex-1 max-[899px]:min-h-[12.5rem]" ref={caixa}>
      <svg
        ref={ref}
        viewBox={`0 0 ${L} ${A}`}
        className="absolute inset-x-0 top-0 w-full touch-none select-none"
        height={A}
        role="img"
        aria-label={`Pagamentos acumulados em ${ano}: ${brl(pagoHoje)} até ${MESES_LONGOS[usados.length - 1]}, de ${brl(total)} a executar.`}
        onPointerMove={(e) => mover(e.clientX)}
        onPointerDown={(e) => mover(e.clientX)}
        onPointerLeave={() => setFoco(null)}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setFoco((f) => Math.min(usados.length - 1, (f ?? -1) + 1));
          if (e.key === "ArrowLeft") setFoco((f) => Math.max(0, (f ?? usados.length) - 1));
          if (e.key === "Escape") setFoco(null);
        }}
        onBlur={() => setFoco(null)}
      >
        <defs>
          <linearGradient id="portal-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--s-pago)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--s-pago)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {guias.map((g) => (
          <g key={g}>
            <line x1={m.e} x2={L - m.d} y1={y(g)} y2={y(g)} stroke="var(--p-linha)" strokeDasharray={g === max ? undefined : "2 4"} />
          </g>
        ))}
        {total > 0 && (
          <>
            <line x1={m.e} x2={L - m.d} y1={y(total)} y2={y(total)} stroke="var(--p-tinta-3)" strokeOpacity="0.5" />
            <text x={L - m.d} y={y(total) - 6} textAnchor="end" fontSize="11" fill="var(--p-tinta-3)">
              A executar · {brlCurto(total)}
            </text>
          </>
        )}
        <line x1={m.e} x2={L - m.d} y1={y(0)} y2={y(0)} stroke="var(--p-linha-forte)" />
        <path d={area} fill="url(#portal-area)" />
        <path d={caminho} fill="none" stroke="var(--s-pago)" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" />
        {MESES.map((nome, i) => (L < 460 && (i % 2 === 1 || i === 10) && i !== 11 ? null :
          <text key={nome} x={x(i)} y={A - 8} textAnchor={i === 0 ? "start" : i === 11 ? "end" : "middle"} fontSize="11" fill={i < ate ? "var(--p-tinta-3)" : "var(--p-linha-forte)"}>
            {nome}
          </text>
        ))}
        {semData > 0.004 && <line x1={x(usados.length - 1)} x2={x(usados.length - 1)} y1={y(usados.at(-1)!.acumulado)} y2={y(pagoHoje)} stroke="var(--s-pago)" strokeWidth="2" strokeDasharray="2 4" />}
        {usados.length > 0 && <circle cx={x(usados.length - 1)} cy={y(pagoHoje)} r="5" fill="var(--s-pago)" stroke="var(--p-superficie)" strokeWidth="2" />}
        {p && foco !== null && (
          <g>
            <line x1={x(foco)} x2={x(foco)} y1={m.t} y2={y(0)} stroke="var(--p-tinta-3)" strokeOpacity="0.55" />
            <circle cx={x(foco)} cy={y(p.acumulado)} r="6" fill="var(--s-pago)" stroke="var(--p-superficie)" strokeWidth="2.5" />
          </g>
        )}
      </svg>
      {p && foco !== null && (
        <div
          className="portal-dica pointer-events-none"
          style={{ position: "absolute", top: 0, left: `clamp(0px, calc(${(x(foco) / L) * 100}% - 110px), calc(100% - 230px))`, width: 220 }}
          aria-live="polite"
        >
          <p className="mb-1 font-semibold capitalize text-[var(--p-tinta)]">
            {MESES_LONGOS[foco]} de {ano}
          </p>
          <LinhaDica cor="var(--s-pago)" rotulo="Acumulado" valor={brl(p.acumulado)} forte />
          <LinhaDica rotulo="Pago no mês" valor={brl(p.pago)} />
          <LinhaDica rotulo="Pagamentos" valor={String(p.quantidade)} />
          <LinhaDica rotulo="Do total a executar" valor={pct(p.acumulado / (total || 1))} />
        </div>
      )}
    </div>
  );
}
