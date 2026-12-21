"use client";

import * as React from "react";

import { assinarZoom, definirZoom, lerZoom, limiteDoZoom, passoVizinho, zoomAplicado } from "@/lib/zoom";

/**
 * A− / A+ do portal: aumenta letras, cartões e gráficos juntos. Medidas em px e posição absoluta no canto do topo DE PROPÓSITO: como o resto da
 * página é em rem, só assim o botão continua exatamente no mesmo lugar (e do mesmo tamanho) enquanto a pessoa clica.
 */
export function TamanhoDaLetra() {
  const chave = React.useSyncExternalStore(
    assinarZoom,
    () => `${zoomAplicado(lerZoom(), window.innerWidth)}|${limiteDoZoom(window.innerWidth)}`,
    () => "100|200"
  );
  const [atual, limite] = chave.split("|").map(Number);
  return (
    <div className="pt-letra" role="group" aria-label="Tamanho da letra" data-tour="portal-letra">
      <button type="button" onClick={() => definirZoom(passoVizinho(atual, -1, limite))} disabled={atual <= 100} aria-label="Diminuir a letra e os cartões" title="Diminuir">
        A−
      </button>
      <button type="button" className="meio" onClick={() => definirZoom(100)} aria-label={`Tamanho atual: ${atual}%. Voltar ao padrão`} title="Voltar ao tamanho padrão">
        {atual}%
      </button>
      <button type="button" onClick={() => definirZoom(passoVizinho(atual, 1, limite))} disabled={atual >= limite} aria-label="Aumentar a letra e os cartões" title="Aumentar">
        A+
      </button>
    </div>
  );
}
