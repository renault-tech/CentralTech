"use client";

import * as React from "react";
import Link from "next/link";

import type { ResumoPrazoEmpenho } from "@/lib/emendas/prazo-empenho";

const CHAVE = "faixa-prazo-empenho-dispensada";
const EVENTO = "faixa-prazo-empenho";
const assinar = (cb: () => void) => {
  window.addEventListener(EVENTO, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENTO, cb);
    window.removeEventListener("storage", cb);
  };
};
const brl0 = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/**
 * Faixa discreta sob o cabeçalho: dias que faltam para o prazo de empenho (31/12). É alerta, não pendência: só aparece na reta final do ano
 * e pode ser dispensada até o dia seguinte. Texto + ícone (a cor nunca é o único sinal) e `role="status"` (lida sem roubar o foco).
 */
export function FaixaPrazoEmpenho({ resumo, ano, hoje }: { resumo: ResumoPrazoEmpenho; ano: number; hoje: string }) {
  const marca = `${hoje}|${resumo.nivel}`;
  const dispensada = React.useSyncExternalStore(
    assinar,
    () => {
      try {
        return localStorage.getItem(CHAVE) === marca;
      } catch {
        return false; // sem armazenamento: a faixa fica
      }
    },
    () => false,
  );
  if (dispensada) return null;

  const urgente = resumo.nivel === "urgente";
  const dias = resumo.dias === 0 ? "Hoje é o último dia" : resumo.dias === 1 ? "Falta 1 dia" : `Faltam ${resumo.dias} dias`;
  const partes = [
    resumo.semEmpenho > 0 && { n: resumo.semEmpenho, rotulo: resumo.semEmpenho === 1 ? "sem empenho" : "sem empenho", href: "/emendas/pendencias?r=sem_empenho" },
    resumo.parcial > 0 && { n: resumo.parcial, rotulo: "com empenho parcial", href: "/emendas/pendencias?r=empenho_parcial" },
  ].filter(Boolean) as { n: number; rotulo: string; href: string }[];

  return (
    <div
      role="status"
      className={`border-b text-[0.8125rem] leading-tight ${
        urgente ? "border-red-200 bg-red-50 text-red-900" : "border-amber-200 bg-amber-50 text-amber-900"
      } print:hidden`}
    >
      <div className="mx-auto flex max-w-[110rem] items-center gap-2 px-3 py-1.5 sm:px-5">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
        <p className="min-w-0 flex-1">
          <strong className="font-semibold">{dias} para o prazo de empenho ({`31/12/${ano}`}).</strong>{" "}
          <span className="opacity-90">
            {partes.map((p, i) => (
              <React.Fragment key={p.href}>
                {i > 0 && " · "}
                <Link href={p.href} className="underline decoration-dotted underline-offset-2 hover:decoration-solid focus-visible:rounded">
                  {p.n} {p.rotulo}
                </Link>
              </React.Fragment>
            ))}
            <span className="hidden sm:inline"> · {brl0(resumo.valorFalta)} a empenhar</span>
          </span>
        </p>
        <button
          type="button"
          onClick={() => {
            try {
              localStorage.setItem(CHAVE, marca);
            } catch {
              /* ignora */
            }
            window.dispatchEvent(new Event(EVENTO));
          }}
          aria-label="Dispensar este aviso até amanhã"
          title="Dispensar até amanhã"
          className="-mr-1 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current sm:h-8 sm:w-8"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
