import { IndiceConfiguracoes } from "@/components/layout/indice-configuracoes";
import { cartoesDaArea } from "@/lib/configuracoes/mapa";

export const metadata = { title: "Configurações · Imóveis e Consumo" };

export default function PaginaConfiguracoesImoveis() {
  return <IndiceConfiguracoes cartoes={cartoesDaArea("imoveis")} colunas={2} />;
}
