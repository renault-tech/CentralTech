"use client";

import * as React from "react";

import { NOME_PARTE, type ParteDoDinheiro, type Totais } from "@/lib/emendas/portal-agregados";
import { brl, brlCurto, pct } from "@/lib/emendas/regras";

import { LinhaDica, useDica } from "./dica";

/**
 * O caminho do dinheiro, em camadas: do que os vereadores indicaram ao que já foi pago. A altura de cada faixa é proporcional ao
 * valor; as faixas são translúcidas e se sobrepõem. Clicar numa ponta filtra as emendas que têm dinheiro parado ali.
 * Em tela estreita o mesmo dado vira uma pilha de barras (`Camadas`). Só soma: os números vêm prontos de `totais`.
 */
const EXPLICA: Record<ParteDoDinheiro | "indicado" | "total" | "empenhado", string> = {
  indicado: "Soma das emendas que os vereadores indicaram no orçamento do ano.",
  impedido: "Emendas com impedimento técnico, legal ou recusa da entidade. O valor fica fora da conta enquanto o impedimento durar.",
  total: "O que a Prefeitura tem de executar: o indicado menos as emendas com impedimento.",
  empenhado: "Valor já reservado no orçamento para uma compra ou um repasse.",
  aEmpenhar: "Emendas ainda em preparação: documentos, plano de trabalho ou processo de compra.",
  naoUtilizado: "Sobra de emendas concluídas por menos que o indicado.",
  pago: "Dinheiro que já saiu para o fornecedor ou para a entidade.",
  aPagar: "Já reservado; é pago depois da entrega do bem, do serviço ou da etapa.",
};
const COR = { indicado: "#8fb0d6", impedido: "#ff9a7a", total: "#7cc0ee", empenhado: "#f0c878", aEmpenhar: "#93a4ba", naoUtilizado: "#c3cddb", pago: "#2dd4bf", aPagar: "#f0b955" } as const;
type Chave = keyof typeof COR;
type No = { id: Chave; nome: string; valor: number; col: number; y: number; h: number; parte?: ParteDoDinheiro; grande: boolean };

const LARGURA_NO = 9;

export function CaminhoDoDinheiro({ t, parte, aoParte }: { t: Totais; parte: string; aoParte: (p: string) => void }) {
  const caixa = React.useRef<HTMLDivElement>(null);
  const [{ L, A, rem }, setMedida] = React.useState({ L: 820, A: 216, rem: 16 });
  const [foco, setFoco] = React.useState<Chave | null>(null);
  const dica = useDica();
  const id = React.useId();
  React.useLayoutEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => {
      const n = { L: Math.round(el.clientWidth), A: Math.round(el.clientHeight), rem: parseFloat(getComputedStyle(document.documentElement).fontSize) || 16 };
      if (n.L > 0) setMedida((a) => (a.L === n.L && a.A === n.A && a.rem === n.rem ? a : n));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const empenhado = t.pago + t.aPagar;
  const { nos, faixas, x } = React.useMemo(() => {
    const vao = 1.55 * rem;
    const temImp = t.impedido > 0.004, temAE = t.aEmpenhar > 0.004, temNU = t.naoUtilizado > 0.004;
    const vaos = (temImp ? 1 : 0) + Math.max((temAE ? 1 : 0) + (temNU ? 1 : 0), t.aPagar > 0.004 && t.pago > 0.004 ? 1 : 0);
    const escala = Math.max(0, A - 4 - vaos * vao) / Math.max(t.indicado, t.impedido + empenhado + t.aEmpenhar + t.naoUtilizado, 1);
    const h = (v: number) => Math.max(v > 0.004 ? 2.5 : 0, v * escala);
    const x = (c: number) => (c * (L - 9.25 * rem - LARGURA_NO)) / 3;
    const nos: No[] = [];
    const por = (id: Chave, nome: string, valor: number, col: number, y: number, parte?: ParteDoDinheiro) => {
      const n = { id, nome, valor, col, y, h: h(valor), parte, grande: h(valor) >= 2.3 * rem };
      if (valor > 0.004) nos.push(n);
      return n;
    };
    const y0 = 2;
    const imp = por("impedido", NOME_PARTE.impedido, t.impedido, 1, y0, "impedido");
    const yExec = y0 + (temImp ? imp.h + vao : 0);
    const ind = por("indicado", "Indicado", t.indicado, 0, y0 + (temImp ? vao / 2 : 0));
    const exe = por("total", "A executar", t.total, 1, yExec);
    const emp = por("empenhado", "Empenhado", empenhado, 2, yExec);
    let y = yExec + (empenhado > 0.004 ? emp.h + vao : 0);
    const ae = por("aEmpenhar", NOME_PARTE.aEmpenhar, t.aEmpenhar, 2, y, "aEmpenhar");
    if (temAE) y += ae.h + vao;
    const nu = por("naoUtilizado", NOME_PARTE.naoUtilizado, t.naoUtilizado, 2, y, "naoUtilizado");
    const pg = por("pago", "Pago", t.pago, 3, yExec, "pago");
    // vão menor que o da coluna ao lado: a ponta de "A pagar" termina antes do rótulo de "Ainda não empenhado"
    const ap = por("aPagar", "A pagar", t.aPagar, 3, yExec + (t.pago > 0.004 ? pg.h + 0.8 * rem : 0), "aPagar");
    const faixas: { de: No; para: No; y1: number; d: string }[] = [];
    const usado: Partial<Record<Chave, number>> = {};
    const ligar = (de: No, para: No) => {
      if (para.valor <= 0.004 || de.valor <= 0.004) return;
      const a = de.y + (usado[de.id] ?? 0);
      usado[de.id] = (usado[de.id] ?? 0) + para.h;
      const [xa, xb] = [x(de.col) + LARGURA_NO, x(para.col)];
      const m = (xa + xb) / 2;
      const [b1, b2] = [Math.min(a, de.y + de.h - 1), Math.min(a + para.h, de.y + de.h + 1)];
      faixas.push({ de, para, y1: a, d: `M${xa},${b1} C${m},${b1} ${m},${para.y} ${xb},${para.y} L${xb},${para.y + para.h} C${m},${para.y + para.h} ${m},${b2} ${xa},${b2} Z` });
    };
    ligar(ind, imp);
    ligar(ind, exe);
    ligar(exe, emp);
    ligar(exe, ae);
    ligar(exe, nu);
    ligar(emp, pg);
    ligar(emp, ap);
    return { nos, faixas, x };
  }, [t, empenhado, A, L, rem]);

  const acesa = (c: Chave) => !foco || foco === c || faixas.some((f) => (f.de.id === foco && f.para.id === c) || (f.para.id === foco && f.de.id === c));
  const conteudo = (n: No) => (
    <div className="max-w-[17rem]">
      <p className="font-semibold">{n.nome}</p>
      <p className="mb-1.5 mt-0.5 text-[var(--p-tinta-3)]">{EXPLICA[n.id]}</p>
      <LinhaDica rotulo="Valor" valor={brl(n.valor)} forte />
      {n.col > 1 && t.total > 0 && <LinhaDica rotulo="Do valor a executar" valor={pct(n.valor / t.total)} />}
      {n.id === "impedido" && <LinhaDica rotulo="Emendas" valor={String(t.porSituacao.impedida.quantidade)} />}
      {n.parte && <p className="mt-1.5 text-xs text-[var(--p-tinta-3)]">Clique para {parte === n.parte ? "tirar o filtro" : "ver estas emendas"}.</p>}
    </div>
  );

  if (t.indicado <= 0) return <p className="grid h-full place-items-center text-[0.875rem] text-white/70">Nenhuma emenda neste recorte.</p>;
  return (
    <>
      <div className="pt-fluxo" ref={caixa}>
        <svg width={L} height={A} viewBox={`0 0 ${L} ${A}`} role="group" aria-label={`Caminho do dinheiro: ${brl(t.indicado)} indicados, ${brl(t.total)} a executar, ${brl(empenhado)} empenhados e ${brl(t.pago)} pagos.`}>
          <defs>
            {faixas.map((f) => (
              <linearGradient key={f.para.id} id={`${id}-${f.para.id}`} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor={COR[f.de.id]} />
                <stop offset="100%" stopColor={COR[f.para.id]} />
              </linearGradient>
            ))}
          </defs>
          <g className="pt-fluxo-faixas">
            {faixas.map((f) => (
              <path key={f.para.id} d={f.d} fill={`url(#${id}-${f.para.id})`} opacity={foco ? (foco === f.para.id || foco === f.de.id ? 0.55 : 0.12) : 0.32} />
            ))}
          </g>
          {nos.map((n) => {
            const sel = !!n.parte && parte === n.parte;
            const xt = x(n.col) + LARGURA_NO + 0.6 * rem;
            const meio = n.y + n.h / 2;
            const interativo = n.parte
              ? { role: "button", tabIndex: 0, "aria-pressed": sel, onClick: () => aoParte(sel ? "" : n.parte!), onKeyDown: (e: React.KeyboardEvent) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), aoParte(sel ? "" : n.parte!)) }
              : { role: "img" };
            const d = dica(conteudo(n));
            return (
              <g key={n.id} className="pt-fluxo-no" data-clicavel={n.parte ? "1" : "0"} data-sel={sel ? "1" : "0"} style={{ opacity: acesa(n.id) ? 1 : 0.35 }} aria-label={`${n.nome}: ${brl(n.valor)}`} {...interativo} {...d} onPointerEnter={() => setFoco(n.id)} onPointerLeave={() => (setFoco(null), d.onPointerLeave())}>
                {/* área de toque generosa: as pontas pequenas têm só alguns pixels */}
                <rect x={x(n.col) - 4} y={Math.min(n.y, meio - 0.75 * rem)} width={(n.col === 3 ? 9.25 : 12.5) * rem} height={Math.max(n.h, 1.5 * rem)} fill="transparent" className="alvo" rx="6" />
                <rect x={x(n.col)} y={n.y} width={LARGURA_NO} height={n.h} rx="2" fill={COR[n.id]} />
                {n.grande ? (
                  <text x={xt} y={meio}>
                    <tspan x={xt} dy="-0.3em" className="nome">
                      {n.nome}
                    </tspan>
                    <tspan x={xt} dy="1.15em" className="valor">
                      {brlCurto(n.valor)}
                    </tspan>
                    {n.col > 1 && t.total > 0 && (
                      <tspan className="pct" dx="0.45em">
                        {pct(n.valor / t.total, 0)}
                      </tspan>
                    )}
                  </text>
                ) : (
                  <text x={xt} y={meio} dy="0.35em">
                    <tspan className="nome">{n.nome}</tspan>
                    <tspan className="menor" dx="0.45em">
                      {brlCurto(n.valor)}
                    </tspan>
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <Camadas t={t} empenhado={empenhado} parte={parte} aoParte={aoParte} />
    </>
  );
}

/** Tela estreita: as mesmas camadas empilhadas, cada barra na proporção do valor indicado. */
function Camadas({ t, empenhado, parte, aoParte }: { t: Totais; empenhado: number; parte: string; aoParte: (p: string) => void }) {
  const linhas: { id: Chave; nome: string; valor: number; parte?: ParteDoDinheiro }[] = [
    { id: "indicado", nome: "Indicado", valor: t.indicado },
    { id: "total", nome: "A executar", valor: t.total },
    { id: "empenhado", nome: "Empenhado", valor: empenhado },
    { id: "pago", nome: "Pago", valor: t.pago, parte: "pago" },
  ];
  const pontas = (["impedido", "aEmpenhar", "naoUtilizado", "aPagar"] as const).filter((k) => t[k] > 0.004);
  return (
    <div className="pt-camadas">
      <ul>
        {linhas.map((l) => (
          <li key={l.id}>
            <span className="nome">{l.nome}</span>
            <span className="valor">
              {brlCurto(l.valor)} {(l.id === "empenhado" || l.id === "pago") && t.total > 0 && <small>{pct(l.valor / t.total, 0)}</small>}
            </span>
            <i style={{ width: `${Math.max(1.5, (l.valor / t.indicado) * 100)}%`, background: COR[l.id] }} />
          </li>
        ))}
      </ul>
      {pontas.length > 0 && (
        <div className="pontas" role="group" aria-label="Ver as emendas com valor em">
          {pontas.map((k) => (
            <button key={k} type="button" aria-pressed={parte === k} onClick={() => aoParte(parte === k ? "" : k)}>
              <i style={{ background: COR[k] }} aria-hidden />
              {k === "aPagar" ? "A pagar" : NOME_PARTE[k]} <b>{brlCurto(t[k])}</b>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
