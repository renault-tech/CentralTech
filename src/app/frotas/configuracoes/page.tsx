import { IndiceConfiguracoes } from "@/components/layout/indice-configuracoes";
import { cartoesDaArea } from "@/lib/configuracoes/mapa";

export const metadata = { title: "Configurações · Frotas" };

export default function PaginaConfiguracoesFrotas() {
  return <IndiceConfiguracoes cartoes={cartoesDaArea("frotas")} colunas={2} />;
}
