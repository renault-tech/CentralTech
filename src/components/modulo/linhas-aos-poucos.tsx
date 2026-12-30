"use client";

import * as React from "react";

import { CLASSE_BOTAO_SECUNDARIO } from "@/components/modulo/ui";

/** Corpo de tabela comprida mostrado aos poucos: as primeiras linhas e um botão para ver as outras (na própria tabela). */
export function LinhasAosPoucos({ children, colunas, inicial = 25, passo = 50, nome = "linhas" }: { children: React.ReactNode; colunas: number; inicial?: number; passo?: number; nome?: string }) {
  const linhas = React.Children.toArray(children);
  const [vistas, setVistas] = React.useState(inicial);
  const resto = linhas.length - vistas;
  return (
    <>
      <tbody>{linhas.slice(0, vistas)}</tbody>
      {resto > 0 && (
        <tbody className="print:hidden">
          <tr className="border-t border-slate-200">
            <td colSpan={colunas} className="px-4 py-3 text-center">
              <button type="button" onClick={() => setVistas((v) => v + passo)} className={CLASSE_BOTAO_SECUNDARIO}>
                {`Mostrar mais ${Math.min(passo, resto)} de ${resto.toLocaleString("pt-BR")} ${nome}`}
              </button>
            </td>
          </tr>
        </tbody>
      )}
    </>
  );
}
