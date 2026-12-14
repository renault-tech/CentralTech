import type { ReactNode } from "react";

import { TituloNoCabecalho } from "@/components/modulo/titulo-no-cabecalho";


/**
 * Título de tela do módulo Emendas: o mesmo em todas as abas. Uma linha de título (com selo opcional, ex.: o exercício),
 * subtítulo de apoio e as ações à direita. Substitui o cabeçalho azul grande, que repetia a identidade que o cabeçalho
 * da Central já dá; o respiro vai para o conteúdo.
 */
export function TituloTela({ titulo, subtitulo, selo, acao }: { titulo: string; subtitulo?: ReactNode; selo?: ReactNode; acao?: ReactNode }) {
  return (
    <>
      <TituloNoCabecalho titulo={titulo} selo={selo} info={subtitulo} grande />
      {acao && <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">{acao}</div>}
    </>
  );
}
