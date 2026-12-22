"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Info } from "lucide-react";

import { CaixaInfo } from "@/components/modulo/caixa-info";

/* O cabeçalho avisa quando o lugar do título existe (ou deixa de existir). Procurar o elemento uma vez só falhava quando ele era criado,
   ou trocado, depois do título: em parte dos carregamentos o nome da tela sumia. */
let alvoAtual: HTMLElement | null = null;
const ouvintes = new Set<() => void>();
const aoAssumir = new Set<() => void>();
function assinarAlvo(aviso: () => void) {
  ouvintes.add(aviso);
  aoAssumir.forEach((f) => f());
  return () => void ouvintes.delete(aviso);
}
const semAssinatura = () => () => {};
function registrarAlvo(el: HTMLDivElement | null) {
  alvoAtual = el;
  ouvintes.forEach((avisar) => avisar());
}

/**
 * Lugar do título dentro do cabeçalho do módulo. Na primeira carga o conteúdo da tela chega ao navegador antes de ficar interativo (só
 * então o título de verdade entra aqui); até lá mostra o texto do `h1` que já veio na página, para a tela nunca ficar sem nome.
 */
export function EspacoDoTitulo() {
  const [provisorio, setProvisorio] = React.useState("");
  React.useEffect(() => {
    const procurar = () => {
      if (ouvintes.size > 0) return true; // o título de verdade já assumiu
      const texto = document.querySelector("#conteudo h1.sr-only")?.textContent ?? "";
      if (texto) setProvisorio(texto);
      return !!texto;
    };
    const assumir = () => setProvisorio("");
    aoAssumir.add(assumir);
    const vigia = new MutationObserver(() => procurar() && vigia.disconnect());
    if (!procurar()) vigia.observe(document.body, { childList: true, subtree: true });
    return () => {
      vigia.disconnect();
      aoAssumir.delete(assumir);
    };
  }, []);
  return (
    <div ref={registrarAlvo} id="titulo-cabecalho" className="max-sm:sr-only flex min-w-0 flex-1 items-center">
      {/* Nunca `provisorio && …`: o texto vazio viraria o conteúdo da div e o React apagaria o título de verdade, que chega por portal. */}
      {provisorio ? (
        <span aria-hidden className="flex min-w-0 items-center gap-2 text-base font-medium text-slate-100 [&:not(:only-child)]:hidden">
          <span className="text-slate-400">›</span>
          <span className="truncate">{provisorio}</span>
        </span>
      ) : null}
    </div>
  );
}

/**
 * Título da tela levado ao cabeçalho da Central ("Emendas › Conformidade · 2026"), para a página não gastar uma
 * faixa inteira só com o nome. O `h1` continua na página, só para leitor de tela (`sr-only`); se o cabeçalho não
 * tiver o espaço (`#titulo-cabecalho`), o título aparece normal, no lugar de sempre. `info` (subtítulo, base legal,
 * "Como usar") fica atrás de um ícone ⓘ que abre ao passar o mouse ou focar.
 */
export function TituloNoCabecalho({ titulo, selo, info, grande }: { titulo: string; selo?: React.ReactNode; info?: React.ReactNode; grande?: boolean }) {
  const alvo = React.useSyncExternalStore(assinarAlvo, () => alvoAtual, () => null);
  const pronto = React.useSyncExternalStore(semAssinatura, () => true, () => false);

  const dica = info ? (
    <CaixaInfo largura={380} conteudo={<div className="text-[0.8125rem] leading-relaxed text-slate-700">{info}</div>}>
      <button
        type="button"
        aria-label={`Sobre ${titulo}`}
        className="inline-flex h-7 w-7 flex-none items-center justify-center rounded-full text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
      >
        <Info className="h-4 w-4" aria-hidden strokeWidth={1.8} />
      </button>
    </CaixaInfo>
  ) : null;

  if (alvo) {
    return (
      <>
        <h1 className="sr-only">{titulo}</h1>
        {createPortal(
          <span className="flex min-w-0 items-center gap-2 text-base font-medium text-slate-100">
            <span aria-hidden className="text-slate-400">›</span>
            <span className="truncate" title={titulo}>{titulo}</span>
            {selo && <span className="hidden flex-none rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold text-slate-100 lg:inline">{selo}</span>}
            {dica}
          </span>,
          alvo,
        )}
      </>
    );
  }
  // Antes de montar o título fica só para leitor de tela (evita o "pulo" de aparecer na página e ir para o cabeçalho).
  if (!pronto) return <h1 className="sr-only">{titulo}</h1>;
  // Sem cabeçalho na tela: título normal.
  return (
    <div className="flex flex-wrap items-center gap-2">
      <h1 className={grande ? "text-2xl font-semibold tracking-tight text-cataguases-marinho" : "!text-[1.25rem] font-semibold leading-tight tracking-[-0.02em] text-cataguases-marinho"}>
        {titulo}
      </h1>
      {selo && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{selo}</span>}
      {info && <div className="max-w-3xl text-sm text-slate-600">{info}</div>}
    </div>
  );
}
