export const ehDesktop = () => typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches;

/**
 * Mantém `el` com a altura que vai do seu topo até o pé da janela (menos o respiro dos contêineres), remedindo quando algo acima muda.
 * No celular solta a altura (a página rola). `travarPagina` tira a rolagem da página enquanto a área cabe. Devolve a função de desligar.
 */
export function manterAlturaAteOPe(el: HTMLElement, { travarPagina = false }: { travarPagina?: boolean } = {}): () => void {
  // Altura = o que sobra da janela abaixo do topo da área, menos só o respiro de baixo (preenchimentos/bordas dos contêineres por onde
  // ela passa). Medir isso, em vez de usar um número fixo, faz a área ir até o pé da janela em qualquer tamanho, zoom ou altura de
  // cabeçalho. Não soma a altura de irmãos: se algo invisível sobrasse abaixo, a área encolheria e deixaria uma faixa vazia.
  const MINIMO = 320; // px (não rem: com zoom do texto o rem cresceria e a página passaria a rolar)
  const html = document.documentElement;
  const rolagemOriginal = html.style.overflowY;
  const ajustar = () => {
    if (!ehDesktop()) {
      el.style.height = "";
      html.style.overflowY = rolagemOriginal;
      delete html.dataset.ws;
      return;
    }
    if (travarPagina) html.dataset.ws = "true"; // antes de medir: o shell pode reduzir o respiro de baixo, e a medida já o considera
    const topo = el.getBoundingClientRect().top + window.scrollY;
    let reserva = 0;
    for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      reserva += (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
      if (n !== el) reserva += parseFloat(cs.marginBottom) || 0;
    }
    const ideal = Math.floor(window.innerHeight - topo - reserva);
    const altura = Math.max(MINIMO, ideal);
    if (Math.abs((parseFloat(el.style.height) || 0) - altura) >= 1) el.style.height = `${altura}px`;
    // A página não rola enquanto a área cabe na janela (é o que ela promete); numa janela minúscula (mínimo vencendo) a rolagem volta.
    if (travarPagina) html.style.overflowY = ideal >= MINIMO ? "hidden" : rolagemOriginal;
    if (ideal < MINIMO) delete html.dataset.ws; // janela minúscula: a página rola de novo e o respiro de baixo volta
    if (ideal >= MINIMO && window.scrollY > 0) window.scrollTo(0, 0);
  };
  ajustar();
  // Observa o corpo, o pai e tudo o que vem ANTES da área (cabeçalho, avisos, abas): se qualquer um mudar de altura, remede.
  const ro = new ResizeObserver(ajustar);
  ro.observe(document.body);
  if (el.parentElement) ro.observe(el.parentElement);
  for (let n: HTMLElement | null = el; n && n !== document.body; n = n.parentElement) {
    for (let irmao = n.previousElementSibling as HTMLElement | null; irmao; irmao = irmao.previousElementSibling as HTMLElement | null) ro.observe(irmao);
  }
  window.addEventListener("resize", ajustar);
  void document.fonts?.ready.then(ajustar);
  const timers = [150, 400, 1000, 2500].map((ms) => setTimeout(ajustar, ms)); // depois da animação de entrada, da fonte e de avisos que chegam tarde
  return () => {
    ro.disconnect();
    window.removeEventListener("resize", ajustar);
    timers.forEach(clearTimeout);
    html.style.overflowY = rolagemOriginal;
    delete html.dataset.ws;
  };
}
