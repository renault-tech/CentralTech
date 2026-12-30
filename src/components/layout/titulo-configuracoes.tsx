"use client";

import { usePathname } from "next/navigation";

import { TituloNoCabecalho } from "@/components/modulo/titulo-no-cabecalho";
import { MAPA_CONFIGURACOES, type AreaConfiguracao } from "@/lib/configuracoes/mapa";

/** Título das configurações no cabeçalho: o nome da área no índice, o nome da tela dentro dela. */
export function TituloConfiguracoes({ area }: { area: AreaConfiguracao }) {
  const caminho = usePathname();
  const mapa = MAPA_CONFIGURACOES[area];
  const item = mapa.grupos.flatMap((g) => g.itens).find((i) => caminho === i.href || caminho.startsWith(`${i.href}/`));
  const titulo = item?.titulo ?? mapa.titulo;
  // No celular, a lista suspensa das áreas já diz onde a pessoa está; só o índice precisa do nome.
  return (
    <>
      <TituloNoCabecalho titulo={titulo} info={item?.descricao} grande />
      {!item && <p aria-hidden className="text-lg font-semibold tracking-tight text-cataguases-marinho sm:hidden">{titulo}</p>}
    </>
  );
}
