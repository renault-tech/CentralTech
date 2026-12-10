import { IndiceConfiguracoes } from "@/components/layout/indice-configuracoes";
import { cartoesDaArea } from "@/lib/configuracoes/mapa";
import { contarSolicitacoesPendentes } from "@/lib/dados/solicitacoes";

export const dynamic = "force-dynamic";

/** Índice de Configurações da Central: cartões agrupados por seção (mapa único em `lib/configuracoes/mapa.ts`). */
export default async function PaginaConfiguracoes() {
  const pendentes = await contarSolicitacoesPendentes();
  return <IndiceConfiguracoes cartoes={cartoesDaArea("central", { "/configuracoes/solicitacoes": pendentes })} colunas={2} />;
}
