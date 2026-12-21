"use client";

import * as React from "react";
import Link from "next/link";

import type { ResumoPrazoEmpenho } from "@/lib/emendas/prazo-empenho";

const CHAVE = "faixa-prazo-empenho-recolhida";
const EVENTO = "faixa-prazo-empenho";
const SEGUNDOS_ABERTA = 7;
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
 * Aviso do prazo de empenho (31/12) que NÃO ocupa altura: fica sobreposto à borda superior da área de trabalho (o contêiner tem altura 0).
 * Abre larga, com o texto, e depois de alguns segundos recolhe para um fio de 4 px na cor do aviso; passar o mouse, focar ou tocar a expande
 * de novo. O recolhimento vale pelo resto do dia (volta se o aviso subir de atenção para urgente). É alerta, não pendência.
 * Texto + ícone (a cor nunca é o único sinal) e `role="status"`.
 */
export function FaixaPrazoEmpenho({ resumo, ano, hoje }: { resumo: ResumoPrazoEmpenho; ano: number; hoje: string }) {
  const marca = `${hoje}|${resumo.nivel}`;
  // No servidor (e antes de saber) a faixa nasce recolhida: quem já a viu hoje não vê "pulo"; quem não viu a vê abrir ao carregar.
  const recolhida = React.useSyncExternalStore(
    assinar,
    () => {
      try {
        return localStorage.getItem(CHAVE) === marca;
      } catch {
        return false;
      }
    },
    () => true,
  );
  const [interagindo, setInteragindo] = React.useState(false);
  const aberta = !recolhida || interagindo;

  React.useEffect(() => {
    if (recolhida) return;
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem(CHAVE, marca);
      } catch {
        /* sem armazenamento: recolhe só nesta página */
      }
      window.dispatchEvent(new Event(EVENTO));
    }, SEGUNDOS_ABERTA * 1000);
    return () => window.clearTimeout(t);
  }, [recolhida, marca]);

  const urgente = resumo.nivel === "urgente";
  const dias = resumo.dias === 0 ? "Hoje é o último dia" : resumo.dias === 1 ? "Falta 1 dia" : `Faltam ${resumo.dias} dias`;
  const resumoTexto = `${dias} para o prazo de empenho (31/12/${ano}): ${resumo.semEmpenho} sem empenho, ${resumo.parcial} com empenho parcial.`;
  const partes = [
    resumo.semEmpenho > 0 && { n: resumo.semEmpenho, rotulo: "sem empenho", href: "/emendas/pendencias?r=sem_empenho" },
    resumo.parcial > 0 && { n: resumo.parcial, rotulo: "com empenho parcial", href: "/emendas/pendencias?r=empenho_parcial" },
  ].filter(Boolean) as { n: number; rotulo: string; href: string }[];

  const cor = urgente ? "bg-red-600 text-white" : "bg-amber-500 text-amber-950";
  return (
    // Altura 0: nada empurra o conteúdo. A faixa se estende sobre a borda superior da área de trabalho.
    <div className="relative z-30 h-0 print:hidden" onMouseEnter={() => setInteragindo(true)} onMouseLeave={() => setInteragindo(false)} onFocus={() => setInteragindo(true)} onBlur={() => setInteragindo(false)}>
      <div role="status" aria-label={resumoTexto} className={`absolute inset-x-0 top-0 shadow-sm transition-[height] duration-200 ease-out motion-reduce:transition-none ${cor} ${aberta ? "h-8 overflow-hidden" : "h-1 overflow-visible"}`}>
        {aberta ? (
          <div className="mx-auto flex h-8 max-w-[110rem] items-center gap-2 px-3 text-[0.8125rem] leading-tight sm:px-5">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
            <p className="min-w-0 flex-1 truncate">
              <strong className="font-semibold">{dias} para o prazo de empenho ({`31/12/${ano}`}).</strong>{" "}
              {partes.map((p, i) => (
                <React.Fragment key={p.href}>
                  {i > 0 && " · "}
                  <Link href={p.href} className="underline decoration-dotted underline-offset-2 hover:decoration-solid">
                    {p.n} {p.rotulo}
                  </Link>
                </React.Fragment>
              ))}
              <span className="hidden sm:inline"> · {brl0(resumo.valorFalta)} a empenhar</span>
            </p>
          </div>
        ) : (
          <button type="button" aria-label={`${resumoTexto} Abrir o aviso.`} onClick={() => setInteragindo(true)} className="relative block h-1 w-full cursor-pointer after:absolute after:inset-x-0 after:top-0 after:h-3 after:content-['']" />
        )}
      </div>
    </div>
  );
}
