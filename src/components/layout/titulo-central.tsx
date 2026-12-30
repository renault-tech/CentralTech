import { TituloNoCabecalho } from "@/components/modulo/titulo-no-cabecalho";

/** Título das telas da Central (Configurações, Minha conta, Feedback, Novidades): mora no cabeçalho, como nos módulos. No celular, onde o
 *  cabeçalho não tem espaço para ele, aparece no alto da página. */
export function TituloCentral({ titulo, info }: { titulo: string; info?: string }) {
  return (
    <>
      <TituloNoCabecalho titulo={titulo} info={info} grande />
      <p aria-hidden className="mb-3 text-lg font-semibold tracking-tight text-cataguases-marinho sm:hidden">
        {titulo}
      </p>
    </>
  );
}
