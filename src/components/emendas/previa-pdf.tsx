"use client";

import * as React from "react";

import { abrirPdf, renderizarPagina } from "@/lib/documentos/pdf-cliente";

const BOTAO = "inline-flex min-h-9 items-center justify-center rounded-lg bg-[#6B4FBB] px-4 py-1 text-sm font-medium text-white hover:bg-[#5B3FA8] disabled:opacity-50";
const BOTAO_2 = "inline-flex min-h-9 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-1 text-sm text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50";

/**
 * Prévia do PDF final DENTRO da página: as páginas são desenhadas aqui (pdf.js), sem depender do visualizador de PDF do navegador
 * nem de abrir uma aba em branco enquanto o arquivo é gerado. Mostra exatamente o que será publicado.
 */
export function PreviaPdf({ bytes, titulo, urlOutraAba, ocupado, aoFechar, aoPublicar }: { bytes: Uint8Array; titulo: string; urlOutraAba: string; ocupado: boolean; aoFechar: () => void; aoPublicar: () => void }) {
  const area = React.useRef<HTMLDivElement>(null);
  const [andamento, definirAndamento] = React.useState("Preparando a prévia…");

  React.useEffect(() => {
    let cancelado = false;
    const alvo = area.current;
    (async () => {
      const pdf = await abrirPdf(bytes);
      for (let n = 1; n <= pdf.paginas; n++) {
        if (cancelado) return;
        definirAndamento(`Desenhando a página ${n} de ${pdf.paginas}…`);
        const canvas = await renderizarPagina(pdf.doc, n, 100);
        if (cancelado || !alvo) return;
        canvas.style.cssText = "width:100%;height:auto;display:block;border:1px solid #cbd5e1;background:#fff;margin:0 auto 12px;box-shadow:0 1px 3px rgba(0,0,0,.12)";
        canvas.setAttribute("aria-label", `Página ${n} de ${pdf.paginas}`);
        alvo.appendChild(canvas);
      }
      if (!cancelado) definirAndamento(`${pdf.paginas} página(s). Confira as tarjas e publique.`);
    })().catch(() => !cancelado && definirAndamento("Não foi possível desenhar a prévia. Use “Abrir em outra aba”."));
    return () => {
      cancelado = true;
      alvo?.replaceChildren();
    };
  }, [bytes]);

  React.useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aoFechar]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-3" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="flex h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-xl">
        <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-semibold text-cataguases-marinho">{titulo}</h2>
            <p className="text-xs text-slate-500" role="status">
              {andamento}
            </p>
          </div>
          <a href={urlOutraAba} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-[#5B3FA8] hover:underline">
            Abrir em outra aba
          </a>
          <button type="button" className={BOTAO_2} onClick={aoFechar}>
            Voltar e ajustar
          </button>
          <button type="button" className={BOTAO} disabled={ocupado} onClick={aoPublicar}>
            Publicar
          </button>
        </header>
        <div ref={area} className="flex-1 overflow-y-auto bg-slate-100 p-4" />
      </div>
    </div>
  );
}
