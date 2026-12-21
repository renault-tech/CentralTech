"use client";

import { useState } from "react";
import { ChevronDown, TrendingDown, TrendingUp, Minus } from "lucide-react";

import { montarSerie, tendencia, type PontoSerie, type Retrato } from "@/lib/emendas/historico-pendencias";
import { cn } from "@/lib/utils";

const COR = { total: "#6B4FBB", alta: "#B91C1C", media: "#D97706", baixa: "#64748B", sanadas: "#059669", surgiram: "#D97706" };
const fmtData = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const fmtDataLonga = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const num = (n: number, casas = 0) => n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

type Visao = "quantas" | "fluxo";

/**
 * Ritmo das pendências ao longo do tempo. Fica recolhido no fim do Painel: a linha de cima já diz se estão
 * aumentando ou diminuindo e em que velocidade; abrir mostra o gráfico (total e gravidade) ou o fluxo (surgiram × sanadas).
 */
export function RitmoPendencias({ retratos, ano }: { retratos: Retrato[]; ano: number }) {
  const [visao, setVisao] = useState<Visao>("quantas");
  const [porGravidade, setPorGravidade] = useState(false);
  const serie = montarSerie(retratos);
  const t = tendencia(serie);
  const primeiro = serie[0];
  const ultimo = serie[serie.length - 1];

  const Icone = t.sentido === "diminuindo" ? TrendingDown : t.sentido === "aumentando" ? TrendingUp : Minus;
  const frase =
    t.sentido === "sem_dados"
      ? serie.length === 1
        ? `Primeiro retrato em ${fmtDataLonga(primeiro.data)}: ${num(primeiro.total)} em aberto. O gráfico aparece a partir do segundo dia.`
        : "Ainda sem retratos."
      : t.sentido === "estavel"
        ? `Estável desde ${fmtDataLonga(primeiro.data)} (${num(ultimo.total)} em aberto).`
        : `${t.sentido === "diminuindo" ? "Diminuindo" : "Aumentando"}: ${num(Math.abs(t.porSemana), 1)} por semana desde ${fmtDataLonga(primeiro.data)} (${num(primeiro.total)} → ${num(ultimo.total)}).`;

  return (
    <details
      className="group scroll-mb-4 rounded-2xl border border-slate-200 bg-white"
      onToggle={(ev) => {
        // Fica no pé da página: ao abrir, a tela acompanha e o gráfico aparece inteiro, sem a pessoa precisar rolar.
        const alvo = ev.currentTarget;
        if (alvo.open) requestAnimationFrame(() => alvo.scrollIntoView({ block: "end", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
      }}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 px-4 py-2.5 [&::-webkit-details-marker]:hidden">
        <Icone className={cn("h-4 w-4 shrink-0", t.sentido === "diminuindo" ? "text-emerald-600" : t.sentido === "aumentando" ? "text-amber-600" : "text-slate-400")} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-800">Ritmo das pendências em {ano}</span>
          <span className="block text-xs text-slate-500">{frase}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t border-slate-100 px-4 pb-4 pt-3">
        {serie.length < 2 ? (
          <p className="text-sm text-slate-600">
            O retrato das pendências é gravado uma vez por dia em que um gestor abre este Painel. Com dois dias já aparece a linha; os dias anteriores à primeira gravação não existem,
            porque as pendências sempre foram calculadas na hora.
          </p>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <div role="tablist" aria-label="Tipo de gráfico" className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
                {([["quantas", "Quantas há"], ["fluxo", "Surgiram × sanadas"]] as const).map(([v, r]) => (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={visao === v}
                    onClick={() => setVisao(v)}
                    className={cn("min-h-8 rounded-md px-3", visao === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900")}
                  >
                    {r}
                  </button>
                ))}
              </div>
              {visao === "quantas" && (
                <label className="inline-flex min-h-8 cursor-pointer items-center gap-2 text-xs text-slate-600">
                  <input type="checkbox" checked={porGravidade} onChange={(e) => setPorGravidade(e.target.checked)} className="h-4 w-4 accent-[var(--modulo)]" />
                  Separar por gravidade
                </label>
              )}
            </div>
            {visao === "quantas" ? <Linhas serie={serie} porGravidade={porGravidade} /> : <Fluxo serie={serie} />}
            <p className="mt-2 text-[0.75rem] leading-snug text-slate-500">
              Conta as pendências em aberto de emendas não canceladas; as justificadas não entram. Um retrato por dia, gravado quando um gestor abre o Painel — dias sem acesso ficam sem ponto.
            </p>
          </>
        )}
      </div>
    </details>
  );
}

const W = 640;
const H = 200;
const L = 40;
const R = 12;
const T = 12;
const B = 26;

function escala(serie: PontoSerie[], max: number) {
  const t0 = Date.parse(serie[0].data);
  const t1 = Date.parse(serie[serie.length - 1].data);
  const span = Math.max(1, t1 - t0);
  return {
    x: (d: string) => L + ((W - L - R) * (Date.parse(d) - t0)) / span,
    y: (v: number) => T + (H - T - B) * (1 - v / max),
  };
}

function Eixos({ max, serie, x, y }: { max: number; serie: PontoSerie[]; x: (d: string) => number; y: (v: number) => number }) {
  const passos = [0, 0.5, 1].map((f) => Math.round(max * f));
  const n = Math.min(5, serie.length);
  const marcas = Array.from({ length: n }, (_, i) => serie[Math.round((i * (serie.length - 1)) / Math.max(1, n - 1))]);
  return (
    <>
      {passos.map((g) => (
        <g key={g}>
          <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke="currentColor" className="text-slate-200" />
          <text x={L - 6} y={y(g) + 3} textAnchor="end" className="fill-slate-500" fontSize="10">{g}</text>
        </g>
      ))}
      {marcas.map((p) => (
        <text key={p.data} x={x(p.data)} y={H - 8} textAnchor="middle" className="fill-slate-500" fontSize="10">{fmtData(p.data)}</text>
      ))}
    </>
  );
}

function Linhas({ serie, porGravidade }: { serie: PontoSerie[]; porGravidade: boolean }) {
  const [foco, setFoco] = useState<PontoSerie | null>(null);
  const max = Math.max(4, ...serie.map((p) => p.total));
  const { x, y } = escala(serie, max);
  const caminho = (f: (p: PontoSerie) => number) => serie.map((p, i) => `${i ? "L" : "M"}${x(p.data).toFixed(1)},${y(f(p)).toFixed(1)}`).join(" ");
  const linhas: { chave: keyof typeof COR; nome: string; f: (p: PontoSerie) => number }[] = porGravidade
    ? [
        { chave: "alta", nome: "Alta", f: (p) => p.alta },
        { chave: "media", nome: "Média", f: (p) => p.media },
        { chave: "baixa", nome: "Baixa", f: (p) => p.baixa },
      ]
    : [{ chave: "total", nome: "Em aberto", f: (p) => p.total }];
  const mostra = foco ?? serie[serie.length - 1];
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Pendências em aberto de ${fmtDataLonga(serie[0].data)} a ${fmtDataLonga(serie[serie.length - 1].data)}`} onMouseLeave={() => setFoco(null)}>
        <Eixos max={max} serie={serie} x={x} y={y} />
        {linhas.map((l) => (
          <path key={l.chave} d={caminho(l.f)} fill="none" stroke={COR[l.chave]} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {serie.map((p) => (
          <g key={p.data}>
            <rect x={x(p.data) - 8} y={T} width="16" height={H - T - B} fill="transparent" onMouseEnter={() => setFoco(p)} onClick={() => setFoco(p)} />
            {linhas.map((l) => (
              <circle key={l.chave} cx={x(p.data)} cy={y(l.f(p))} r={foco?.data === p.data ? 4 : 2.5} fill={COR[l.chave]} />
            ))}
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
        <strong className="font-semibold text-slate-800">{fmtDataLonga(mostra.data)}</strong>
        {porGravidade ? (
          <>
            <Chip cor={COR.alta} texto={`Alta ${mostra.alta}`} />
            <Chip cor={COR.media} texto={`Média ${mostra.media}`} />
            <Chip cor={COR.baixa} texto={`Baixa ${mostra.baixa}`} />
          </>
        ) : (
          <Chip cor={COR.total} texto={`${mostra.total} em aberto`} />
        )}
        {mostra.ritmoDia !== null && <span>{mostra.ritmoDia === 0 ? "sem variação" : `${mostra.ritmoDia < 0 ? "−" : "+"}${num(Math.abs(mostra.ritmoDia), 1)} por dia`} desde o retrato anterior</span>}
      </figcaption>
    </figure>
  );
}

function Fluxo({ serie }: { serie: PontoSerie[] }) {
  const pts = serie.filter((p) => p.surgiram !== null);
  const [foco, setFoco] = useState<PontoSerie | null>(null);
  const max = Math.max(4, ...pts.map((p) => Math.max(p.surgiram ?? 0, p.sanadas ?? 0)));
  const { y } = escala(serie, max);
  const larg = Math.min(18, ((W - L - R) / pts.length) * 0.4);
  const xi = (i: number) => L + ((W - L - R) * (i + 0.5)) / pts.length;
  const mostra = foco ?? pts[pts.length - 1];
  const totS = pts.reduce((t, p) => t + (p.sanadas ?? 0), 0);
  const totN = pts.reduce((t, p) => t + (p.surgiram ?? 0), 0);
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Pendências que surgiram e que foram sanadas entre cada retrato" onMouseLeave={() => setFoco(null)}>
        {[0, 0.5, 1].map((f) => Math.round(max * f)).map((g) => (
          <g key={g}>
            <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke="currentColor" className="text-slate-200" />
            <text x={L - 6} y={y(g) + 3} textAnchor="end" className="fill-slate-500" fontSize="10">{g}</text>
          </g>
        ))}
        {pts.map((p, i) => (
          <g key={p.data} onMouseEnter={() => setFoco(p)} onClick={() => setFoco(p)}>
            <rect x={xi(i) - larg - 1} y={y(p.sanadas ?? 0)} width={larg} height={y(0) - y(p.sanadas ?? 0)} fill={COR.sanadas} rx="2" />
            <rect x={xi(i) + 1} y={y(p.surgiram ?? 0)} width={larg} height={y(0) - y(p.surgiram ?? 0)} fill={COR.surgiram} rx="2" />
            <rect x={xi(i) - larg - 2} y={T} width={larg * 2 + 4} height={H - T - B} fill="transparent" />
            {(i === 0 || i === pts.length - 1 || i % Math.ceil(pts.length / 5) === 0) && (
              <text x={xi(i)} y={H - 8} textAnchor="middle" className="fill-slate-500" fontSize="10">{fmtData(p.data)}</text>
            )}
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
        <strong className="font-semibold text-slate-800">{fmtDataLonga(mostra.data)}</strong>
        <Chip cor={COR.sanadas} texto={`${mostra.sanadas} sanadas`} />
        <Chip cor={COR.surgiram} texto={`${mostra.surgiram} surgiram`} />
        <span className="text-slate-500">· no período: {totS} sanadas, {totN} surgiram</span>
      </figcaption>
    </figure>
  );
}

function Chip({ cor, texto }: { cor: string; texto: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ background: cor }} aria-hidden />
      {texto}
    </span>
  );
}
