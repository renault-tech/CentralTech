"use client";

import * as React from "react";

import { CaixaInfo, CaixaTitulo } from "@/components/modulo/caixa-info";
import { brlCompleto, brlCurto } from "@/lib/moeda";

/**
 * Dinheiro arredondado na tela ("R$ 2,54 mi", "R$ 720 mil", "1.815.996") com o valor exato, centavos incluídos, na caixa de
 * informações ao passar o mouse. **Todo valor que a tela arredonda usa este componente** (ou mostra o valor exato em outra caixa).
 */
export function Valor({ v, formato = "curto", rotulo = "Valor exato", className }: { v: number; formato?: "curto" | "reais"; rotulo?: string; className?: string }) {
  const texto = formato === "reais" ? Math.round(v).toLocaleString("pt-BR") : brlCurto(v);
  return (
    <CaixaInfo as="span" className={className} conteudo={<CaixaTitulo rotulo={rotulo} valor={brlCompleto(v)} />}>
      {texto}
    </CaixaInfo>
  );
}
