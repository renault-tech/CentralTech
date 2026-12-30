"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";

import type { ResumoPrazoEmpenho } from "@/lib/emendas/prazo-empenho";

type Valor = { promessa: Promise<ResumoPrazoEmpenho | null>; ano: number };
const Contexto = React.createContext<Valor | null>(null);

/** O layout do módulo entrega a conta do prazo de empenho como promessa: a tela não espera por ela para aparecer. */
export function ProvedorPrazo({ promessa, ano, children }: Valor & { children: React.ReactNode }) {
  const valor = React.useMemo(() => ({ promessa, ano }), [promessa, ano]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** Resumo do prazo de empenho (nulo fora da janela de alerta). Suspende até a conta chegar: usar dentro de `<Suspense>`. */
export function usePrazoEmpenho(): { resumo: ResumoPrazoEmpenho; ano: number } | null {
  const c = React.useContext(Contexto);
  const doUrl = Number(useSearchParams().get("ano"));
  const resumo = c ? React.use(c.promessa) : null;
  // Enquanto o layout ainda está no exercício anterior, o prazo dele não vale para a tela aberta.
  if (c && doUrl && doUrl !== c.ano) return null;
  return resumo && c ? { resumo, ano: c.ano } : null;
}

export const textoDosDias = (dias: number) => (dias === 0 ? "Hoje é o último dia" : dias === 1 ? "Falta 1 dia" : `Faltam ${dias} dias`);
