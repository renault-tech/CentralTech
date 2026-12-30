"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Tabela que NUNCA rola para o lado: enquanto cabe é uma tabela normal; quando o espaço dela fica menor que `ate`, cada linha vira um bloco com
 * "rótulo: valor" (o rótulo vem do cabeçalho da coluna, posto aqui; em `larga`, o bloco tem colunas, com o rótulo em cima do valor). A medida é a do próprio contêiner, não a da janela (CSS em `globals.css`).
 */
export function TabelaAdaptavel({ children, className, ate = "media" }: { children: React.ReactNode; className?: string; ate?: "estreita" | "media" | "larga" }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rotular = () => {
      for (const tabela of el.querySelectorAll("table")) {
        const nomes = Array.from(tabela.querySelectorAll("thead tr:last-child > *")).map((c) => c.textContent?.trim() ?? "");
        for (const tr of tabela.querySelectorAll("tbody > tr, tfoot > tr")) {
          const celulas = Array.from(tr.children) as HTMLTableCellElement[];
          if (celulas.length !== nomes.length) continue; // linha com colspan: ocupa a largura toda, sem rótulo
          celulas.forEach((c, i) => {
            if (c.dataset.rotulo !== nomes[i]) c.dataset.rotulo = nomes[i];
            const longo = (c.textContent?.length ?? 0) > 46;
            if (longo !== (c.dataset.longo !== undefined)) { if (longo) c.dataset.longo = ""; else delete c.dataset.longo; }
          });
        }
      }
    };
    rotular();
    const mo = new MutationObserver(rotular);
    mo.observe(el, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn("tabela-adaptavel", `ta-${ate}`, className)}>
      {children}
    </div>
  );
}
