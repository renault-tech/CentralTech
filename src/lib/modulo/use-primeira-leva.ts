"use client";

import * as React from "react";

/**
 * Quantas linhas de uma lista comprida desenhar: na chegada só a primeira leva (o que cabe na tela, com folga), e o resto assim que o
 * navegador fica livre. A página fica bem menor para baixar e a tela responde antes; quem rola não percebe diferença.
 * `indiceEscolhido` garante que o item aberto pelo endereço (`?e=`) já venha desenhado.
 */
export function usePrimeiraLeva(indiceEscolhido = -1, leva = 24): number {
  const [quantas, setQuantas] = React.useState(leva);
  React.useEffect(() => {
    const completar = () => React.startTransition(() => setQuantas(Number.POSITIVE_INFINITY));
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(completar, { timeout: 800 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(completar, 200);
    return () => clearTimeout(id);
  }, []);
  return Math.max(quantas, indiceEscolhido + 8);
}
