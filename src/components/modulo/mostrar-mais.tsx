"use client";

import * as React from "react";

import { CLASSE_BOTAO_SECUNDARIO } from "@/components/modulo/ui";
import { cn } from "@/lib/utils";

/**
 * Lista comprida mostrada aos poucos: os primeiros itens e um botão para ver o resto. A página fica do tamanho que dá
 * para ler; busca e filtros continuam olhando a lista inteira.
 */
export function MostrarMais({ children, inicial = 50, passo = 100, nome = "itens", className, como: Lista = "ul" }: { children: React.ReactNode; inicial?: number; passo?: number; nome?: string; className?: string; como?: "ul" | "ol" }) {
  const itens = React.Children.toArray(children);
  const [vistos, setVistos] = React.useState(inicial);
  const resto = itens.length - vistos;
  return (
    <>
      <Lista className={className}>
        {itens.slice(0, vistos)}
      </Lista>
      {resto > 0 && (
        <button type="button" onClick={() => setVistos((v) => v + passo)} className={cn(CLASSE_BOTAO_SECUNDARIO, "m-3 max-w-[calc(100%-1.5rem)]")}>
          {resto > passo ? `Mostrar mais ${passo} de ${resto.toLocaleString("pt-BR")} ${nome}` : `Mostrar ${resto === 1 ? "o último" : `os últimos ${resto}`}`}
        </button>
      )}
    </>
  );
}
