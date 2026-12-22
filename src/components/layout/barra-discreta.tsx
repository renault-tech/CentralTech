"use client";

import * as React from "react";

/** Quanto a barra continua à vista depois do último movimento de rolagem. */
const SOME_EM_MS = 900;
/** Faixa junto da borda direita da janela em que a barra da PÁGINA aparece. */
const BORDA_PX = 24;

/** Área que rola mais próxima do elemento (a de dentro ganha da de fora); `null` = a própria página. */
function areaQueRola(alvo: Element | null): HTMLElement | null {
  for (let el = alvo; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (!(el instanceof HTMLElement)) continue;
    const v = el.scrollHeight > el.clientHeight + 1;
    const h = el.scrollWidth > el.clientWidth + 1;
    if (!v && !h) continue;
    const s = getComputedStyle(el);
    if ((v && /auto|scroll/.test(s.overflowY)) || (h && /auto|scroll/.test(s.overflowX))) return el;
  }
  return null;
}

/**
 * Barra de rolagem só quando faz falta (ver o fim de `globals.css`): marca `data-barra` na área sob o mouse e `data-rolando` na que está
 * rolando. Montada uma vez no layout raiz, vale para todas as telas. Só em aparelho com mouse.
 */
export function BarraDiscreta() {
  React.useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const raiz = document.documentElement;
    raiz.dataset.barraDiscreta = "";
    let atual: HTMLElement | null = null;
    const tempos = new Map<HTMLElement, number>();

    const marcar = (el: HTMLElement | null) => {
      if (el === atual) return;
      atual?.removeAttribute("data-barra");
      el?.setAttribute("data-barra", "");
      atual = el;
    };
    const aoPassar = (e: PointerEvent) => {
      const naBorda = e.clientX >= window.innerWidth - BORDA_PX;
      marcar(areaQueRola(e.target as Element | null) ?? (naBorda ? raiz : null));
    };
    // Dentro do mesmo elemento só importa entrar ou sair da borda da página.
    const aoMover = (e: PointerEvent) => {
      if (atual && atual !== raiz) return;
      marcar(e.clientX >= window.innerWidth - BORDA_PX ? raiz : null);
    };
    const aoSair = () => marcar(null);
    const aoRolar = (e: Event) => {
      const el = e.target instanceof HTMLElement ? e.target : raiz;
      el.setAttribute("data-rolando", "");
      window.clearTimeout(tempos.get(el));
      tempos.set(
        el,
        window.setTimeout(() => {
          el.removeAttribute("data-rolando");
          tempos.delete(el);
        }, SOME_EM_MS)
      );
    };

    const opcoes = { passive: true } as const;
    document.addEventListener("pointerover", aoPassar, opcoes);
    document.addEventListener("pointermove", aoMover, opcoes);
    raiz.addEventListener("pointerleave", aoSair, opcoes);
    // `scroll` não borbulha: a captura pega a página e qualquer área interna.
    document.addEventListener("scroll", aoRolar, { passive: true, capture: true });
    return () => {
      document.removeEventListener("pointerover", aoPassar);
      document.removeEventListener("pointermove", aoMover);
      raiz.removeEventListener("pointerleave", aoSair);
      document.removeEventListener("scroll", aoRolar, { capture: true });
      for (const [el, t] of tempos) {
        window.clearTimeout(t);
        el.removeAttribute("data-rolando");
      }
      marcar(null);
      delete raiz.dataset.barraDiscreta;
    };
  }, []);
  return null;
}
