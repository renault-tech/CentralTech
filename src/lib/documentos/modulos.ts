/**
 * Catálogo das pastas do Drive por módulo. Puro (sem servidor): a tela e as ações leem daqui.
 * Estrutura: <Pasta raiz>/<Módulo>/<categoria>/…  Os nomes abaixo são só o PADRÃO: a administração pode
 * renomear qualquer pasta depois (o nome em uso fica em `hub.armazenamento_pastas`).
 * Módulo novo que queira guardar arquivos = uma entrada aqui.
 */
export type ModuloArmazenamento = "emendas" | "frotas" | "imoveis";

export const CATEGORIA_MODULO = "";

type DefinicaoModulo = {
  nome: string;
  /** chave → nome padrão da subpasta. Vazio = só a pasta do módulo (o desenho interno vem quando o módulo ligar o envio). */
  categorias: Record<string, string>;
};

export const MODULOS_ARMAZENAMENTO: Record<ModuloArmazenamento, DefinicaoModulo> = {
  emendas: { nome: "Emendas", categorias: { originais: "Originais (privada)", publicada: "Publicada", internos: "Internos", habilitacao: "Habilitação (interna)" } },
  frotas: { nome: "Frotas", categorias: {} },
  imoveis: { nome: "Imóveis", categorias: {} },
};

export const LISTA_MODULOS_ARMAZENAMENTO = Object.keys(MODULOS_ARMAZENAMENTO) as ModuloArmazenamento[];

export type PastaPrevista = { modulo: ModuloArmazenamento; categoria: string; nomePadrao: string };

/** Todas as pastas que a estrutura prevê, na ordem em que devem ser criadas (módulo antes das categorias). */
export function pastasPrevistas(): PastaPrevista[] {
  return LISTA_MODULOS_ARMAZENAMENTO.flatMap((modulo) => [
    { modulo, categoria: CATEGORIA_MODULO, nomePadrao: MODULOS_ARMAZENAMENTO[modulo].nome },
    ...Object.entries(MODULOS_ARMAZENAMENTO[modulo].categorias).map(([categoria, nomePadrao]) => ({ modulo, categoria, nomePadrao })),
  ]);
}

export function ehModulo(v: string): v is ModuloArmazenamento {
  return Object.prototype.hasOwnProperty.call(MODULOS_ARMAZENAMENTO, v);
}

/** A pasta (módulo, categoria) existe no catálogo? Barra valores forjados vindos do navegador. */
export function pastaExiste(modulo: string, categoria: string): boolean {
  if (!ehModulo(modulo)) return false;
  return categoria === CATEGORIA_MODULO || Object.prototype.hasOwnProperty.call(MODULOS_ARMAZENAMENTO[modulo].categorias, categoria);
}
