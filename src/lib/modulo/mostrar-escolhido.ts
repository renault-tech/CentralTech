/**
 * Rola a lista até o item escolhido (`data-id`). Na chegada por link (`?e=`) a área ainda está ganhando altura, então confere de novo pouco
 * depois; na chegada o salto é direto, sem animar a lista inteira. Devolve a função de cancelar.
 */
export function mostrarEscolhido(lista: () => HTMLElement | null, id: string): () => void {
  const ir = (suave: boolean) => {
    const caixa = lista();
    const item = caixa?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
    if (!caixa || !item) return;
    const c = caixa.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    if (r.top >= c.top && r.bottom <= c.bottom) return;
    const longe = Math.abs(r.top - c.top) > c.height * 1.5;
    if (longe) caixa.scrollTo({ top: caixa.scrollTop + r.top - c.top - c.height / 3, behavior: "instant" });
    else item.scrollIntoView({ block: "nearest", behavior: suave ? "smooth" : "instant" });
  };
  const ts = [setTimeout(() => ir(true), 120), setTimeout(() => ir(false), 700)];
  return () => ts.forEach(clearTimeout);
}
