/**
 * Estrutura comum dos ofícios em PDF do papel timbrado (pedido de parecer à Procuradoria, termo aditivo e despacho saneador),
 * desenhados por `gerarPdfOficio`. O ofício final do impedimento, à Câmara, tem modelo próprio: ver `oficio-camara.ts`.
 */
export type ConteudoOficio = {
  titulo: string;
  data: string;
  destinatario: string[];
  assunto: string;
  abertura: string;
  dados: [string, string][];
  paragrafos: string[];
  fechamento: string;
  cargo: string;
  setor: string;
};
