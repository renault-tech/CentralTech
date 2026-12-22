"use client";

import * as React from "react";

import { brlCurto, pctDe } from "@/lib/moeda";

/** Cores das fatias quando a dimensão não tem cor própria (área, assunto, secretaria, documento). */
export const PALETA = ["#6B4FBB", "#0E7490", "#C2410C", "#5C7A1F", "#BE185D", "#1D4ED8", "#A16207", "#0F766E"];
export const CINZA = "#94A3B8";

/** Pizza (anel) em SVG puro: cada fatia é um botão que filtra a lista; no centro, o total ou a fatia sob o cursor. */
export function Pizza({
  fatias,
  selecionada,
  aoEscolher,
  dinheiro,
  rotuloTotal,
  destaque = null,
  selecionadas,
  className = "h-[12.25rem] w-[12.25rem]",
}: {
  fatias: { chave: string; rotulo: string; v: number; cor: string; clicavel: boolean }[];
  selecionada: string;
  aoEscolher: (chave: string) => void;
  dinheiro: boolean;
  rotuloTotal: string;
  /** Fatia a realçar vinda de fora (a linha do ranking sob o cursor). */
  destaque?: string | null;
  /** Escolha MÚLTIPLA (soma): fatias marcadas; clicar liga/desliga e `aoEscolher` recebe só a fatia clicada. */
  selecionadas?: string[];
  /** Tamanho do anel (classes de largura e altura). */
  className?: string;
}) {
  const [sobreLocal, setSobre] = React.useState<string | null>(null);
  const sobre = sobreLocal ?? destaque;
  const R = 38;
  const C = 2 * Math.PI * R;
  const total = fatias.reduce((s, f) => s + f.v, 0);
  const fmt = (v: number) => (dinheiro ? brlCurto(v) : String(v));
  const multi = selecionadas !== undefined;
  const marcadas = multi ? selecionadas : selecionada ? [selecionada] : [];
  let acumulado = 0;
  const arcos = fatias
    .filter((f) => f.v > 0)
    .map((f) => {
      const comprimento = (f.v / total) * C;
      const arco = { ...f, comprimento, inicio: acumulado };
      acumulado += comprimento;
      return arco;
    })
    // a fatia escolhida é desenhada por último: o traço mais grosso cobre os vizinhos, não o contrário
    .sort((a, b) => Number(marcadas.includes(a.chave)) - Number(marcadas.includes(b.chave)));
  const somaMarcadas = fatias.filter((f) => marcadas.includes(f.chave)).reduce((s, f) => s + f.v, 0);
  // com 2 ou mais fatias marcadas o centro mostra a SOMA delas; com 1, a própria fatia
  const foco =
    sobre || marcadas.length === 1
      ? fatias.find((f) => f.chave === (sobre ?? marcadas[0]))
      : marcadas.length > 1
        ? { chave: "__soma", rotulo: `${marcadas.length} somados`, v: somaMarcadas }
        : undefined;
  const corta = (t: string) => (t.length > 13 ? `${t.slice(0, 12)}…` : t);

  return (
    <svg viewBox="0 0 100 100" className={`${className} shrink-0 text-cataguases-marinho`} role="group" aria-label="Gráfico de pizza">
      {total === 0 ? (
        <circle cx="50" cy="50" r={R} fill="none" stroke={CINZA} strokeOpacity="0.35" strokeWidth="15" />
      ) : (
        arcos.map((a, idx) => {
          const ativa = marcadas.includes(a.chave);
          const apagada = (marcadas.length > 0 || sobre) && !ativa && a.chave !== sobre;
          return (
            <circle
              key={a.chave}
              cx="50"
              cy="50"
              r={R}
              fill="none"
              stroke={a.cor}
              strokeWidth={ativa || a.chave === sobre ? 19 : 15}
              strokeDasharray={`${a.comprimento} ${C - a.comprimento}`}
              strokeDashoffset={-a.inicio}
              transform="rotate(-90 50 50)"
              opacity={apagada ? 0.4 : 1}
              className={`emd-fatia outline-none transition-[stroke-width,opacity,filter] duration-200 motion-reduce:transition-none ${a.clicavel ? "cursor-pointer" : ""}`}
              style={{ animationDelay: `${idx * 70}ms` }}
              role={a.clicavel ? "button" : undefined}
              tabIndex={a.clicavel ? 0 : undefined}
              aria-pressed={a.clicavel ? ativa : undefined}
              aria-label={`${a.rotulo}: ${fmt(a.v)} (${pctDe(a.v / total, 0)})`}
              onMouseEnter={() => setSobre(a.chave)}
              onMouseLeave={() => setSobre(null)}
              onFocus={() => setSobre(a.chave)}
              onBlur={() => setSobre(null)}
              onClick={() => a.clicavel && aoEscolher(ativa && !multi ? "" : a.chave)}
              onKeyDown={(e) => {
                if (a.clicavel && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  aoEscolher(ativa && !multi ? "" : a.chave);
                }
              }}
            />
          );
        })
      )}
      <g textAnchor="middle" className="pointer-events-none fill-current">
        <text x="50" y={foco ? 47 : dinheiro ? 50 : 52} fontSize={dinheiro ? 8.2 : 17} fontWeight="600" className="tabular-nums">
          {foco ? fmt(foco.v) : fmt(total)}
        </text>
        <text x="50" y={foco ? 58 : 62} fontSize="7" opacity="0.8">
          {foco ? corta(foco.rotulo) : rotuloTotal}
        </text>
        {foco && total > 0 && (
          <text x="50" y="68" fontSize="7" opacity="0.8" className="tabular-nums">
            {pctDe(foco.v / total, 0)}
          </text>
        )}
      </g>
    </svg>
  );
}
