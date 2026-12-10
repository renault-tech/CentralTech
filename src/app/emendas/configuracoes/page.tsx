import { IndiceConfiguracoes } from "@/components/layout/indice-configuracoes";
import { cartoesDaArea } from "@/lib/configuracoes/mapa";

export const metadata = { title: "Configurações · Emendas" };

export default function PaginaConfiguracoesEmendas() {
  return <IndiceConfiguracoes cartoes={cartoesDaArea("emendas")} colunas={2} />;
}
