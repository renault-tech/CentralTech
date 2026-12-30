import { redirect } from "next/navigation";

import { FormularioImovel } from "@/components/imoveis/formulario-imovel";
import { Cartao, TituloPagina } from "@/components/imoveis/ui";
import { carregarTudo } from "@/lib/imoveis/carregar";
import { obterContextoImoveis } from "@/lib/imoveis/dados";

export const metadata = { title: "Novo imóvel · Imóveis e Consumo" };

export default async function NovoImovel() {
  const ctx = await obterContextoImoveis();
  if (ctx.situacao !== "ok" || !ctx.gestor) redirect("/imoveis/imoveis?aviso=restrito");
  const { secretarias, imobiliarias } = await carregarTudo();
  return (
    <>
      <TituloPagina titulo="Novo imóvel" />
      <Cartao>
        <FormularioImovel imovel={null} secretarias={secretarias} imobiliarias={imobiliarias} voltarPara="/imoveis/imoveis" />
      </Cartao>
    </>
  );
}
