"use client";

import * as React from "react";

import type { Cumprida, Restos } from "@/lib/emendas/resumo";
import { brl, dataBr } from "@/lib/emendas/regras";

const CHECK = <path d="M5 12l5 5 9-10" />;

/** Selo da lista: emenda cumprida, com a data. O acompanhamento posterior não tira o selo (o repasse foi feito). */
export function SeloCumprida({ cumprida }: { cumprida: Cumprida | null | undefined }) {
  if (!cumprida) return null;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800"
      title={`${cumprida.situacao === "cumprida_economia" ? "Cumprida com economia" : "Cumprida"} em ${dataBr(cumprida.em)}${cumprida.observacao ? ` — ${cumprida.observacao}` : ""}`}
    >
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{CHECK}</svg>
      {cumprida.situacao === "cumprida_economia" ? "Cumprida c/ economia" : "Cumprida"} · {dataBr(cumprida.em).slice(0, 5)}
    </span>
  );
}

/**
 * Faixa do Resumo: entra com movimento uma única vez por emenda em cada sessão do navegador (o ✓ se desenha e passa um brilho);
 * nas outras vezes já aparece quieta. Sem movimento com "reduzir movimento" ligado.
 */
export function FaixaCumprida({ emendaId, cumprida, acompanhamento, semAnimacao }: { emendaId: string; cumprida: Cumprida; acompanhamento: boolean; semAnimacao?: boolean }) {
  const ref = React.useRef<HTMLElement>(null);
  React.useEffect(() => {
    if (semAnimacao) return;
    const chave = `emenda-cumprida-vista:${emendaId}`;
    try {
      if (!sessionStorage.getItem(chave)) {
        sessionStorage.setItem(chave, "1");
        ref.current?.classList.add("emd-cumprida-anima"); // direto no DOM: não é estado do React
      }
    } catch {
      /* sem sessionStorage: aparece quieta */
    }
  }, [emendaId, semAnimacao]);
  return (
    <section ref={ref} aria-label="Emenda cumprida" className={`emd-cumprida flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3`}>
      <span className="emd-cumprida-ic grid h-9 w-9 flex-none place-items-center rounded-full bg-emerald-600">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M5 12l5 5 9-10" pathLength={1} />
        </svg>
      </span>
      <div className="min-w-0">
        <p className="text-[0.9375rem] font-semibold text-emerald-800">
          {cumprida.situacao === "cumprida_economia" ? "Emenda cumprida com economia" : "Emenda cumprida"} em {dataBr(cumprida.em)}
        </p>
        <p className="text-[0.8125rem] leading-snug text-slate-700">
          {acompanhamento ? "O repasse foi feito. Segue em acompanhamento: execução e prestação de contas." : "A execução foi comprovada."}
          {cumprida.observacao ? ` “${cumprida.observacao}”` : ""}
        </p>
      </div>
    </section>
  );
}

const RELOGIO = (
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </>
);

/** Selo da lista: empenho inscrito em restos a pagar, ainda sem pagamento completo. */
export function SeloRestos({ restos }: { restos: Restos | null | undefined }) {
  if (!restos) return null;
  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800"
      title={`Em restos a pagar desde ${dataBr(restos.em)}: falta pagar ${brl(restos.valor)}${restos.observacao ? ` — ${restos.observacao}` : ""}`}
    >
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{RELOGIO}</svg>
      Restos a pagar
    </span>
  );
}

/** Faixa do Resumo e da página da emenda (sem animação: é um aviso, não uma conquista). */
export function FaixaRestos({ restos }: { restos: Restos }) {
  return (
    <section aria-label="Emenda em restos a pagar" className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
      <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-blue-600">
        <svg viewBox="0 0 24 24" className="h-5 w-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{RELOGIO}</svg>
      </span>
      <div className="min-w-0">
        <p className="text-[0.9375rem] font-semibold text-blue-800">Em restos a pagar desde {dataBr(restos.em)}</p>
        <p className="text-[0.8125rem] leading-snug text-slate-700">
          Falta pagar {brl(restos.valor)}.{restos.observacao ? ` “${restos.observacao}”` : ""}
        </p>
      </div>
    </section>
  );
}
