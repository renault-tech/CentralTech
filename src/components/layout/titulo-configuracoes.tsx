"use client";

import { usePathname } from "next/navigation";

import { TituloNoCabecalho } from "@/components/modulo/titulo-no-cabecalho";
import { MAPA_CONFIGURACOES, type AreaConfiguracao } from "@/lib/configuracoes/mapa";

/** Título das configurações no cabeçalho: o nome da área no índice, o nome da tela dentro dela. */
export function TituloConfiguracoes({ area }: { area: AreaConfiguracao }) {
  const caminho = usePathname();
  const mapa = MAPA_CONFIGURACOES[area];
  const item = mapa.grupos.flatMap((g) => g.itens).find((i) => caminho === i.href || caminho.startsWith(`${i.href}/`));
  return <TituloNoCabecalho titulo={item?.titulo ?? mapa.titulo} info={item?.descricao} grande />;
}
