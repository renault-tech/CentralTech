import type { TipoDrive } from "@/lib/emendas/documentos-drive";
import type { TipoExecucao } from "@/types/emendas";

/** Tipos do portal público (sem `server-only`: usados também no navegador e nos testes). */
export type DocumentoPortal = { id: string; tipo: "plano_trabalho" | "relatorio_gestao" | "anuencia_sus"; rotulo: string; competencia: number | null; nome: string };
/** Documento de publicação guardado no Drive da Prefeitura: o portal mostra a ficha e um link para o original. */
export type DocDrivePortal = { id: string; tipo: TipoDrive; titulo: string; fileId: string; versao: string | null; noApp: boolean };
export type MovimentoPortal = { tipo: "empenho" | "liquidacao" | "pagamento" | "anulacao"; data: string | null; valor: number; numero: string | null };

/** Documentos que o portal publica por exigência da IN TCE-MG 05/2025 (art. 7º, IX, X e XVII). Nenhum outro anexo sai daqui. */
export const TIPOS_DOCUMENTO_PUBLICO = ["plano_trabalho", "relatorio_gestao", "anuencia_sus"] as const;
export const ROTULO_DOC = { plano_trabalho: "Plano de trabalho", relatorio_gestao: "Relatório de gestão", anuencia_sus: "Anuência do SUS" } as const;

export type LinhaPortal = {
  numero: number;
  ano: number;
  vereador: string;
  partido: string | null;
  unidadeParlamentar: string | null;
  leiLoa: string | null;
  municipio: string | null;
  municipioCnpj: string | null;
  objeto: string;
  descricao: string;
  localidade: string | null;
  valor: number;
  saude: boolean;
  tipo: TipoExecucao;
  secretaria: string;
  unidade: string;
  funcional: string | null;
  natureza: string | null;
  gnd: string | null;
  categoria: string | null;
  beneficiario: string | null;
  /** CNPJ do recebedor (beneficiário; na execução direta, o do Município). */
  cnpj: string | null;
  etapa: string;
  situacao: "normal" | "impedida" | "cancelada";
  empenhado: number;
  liquidado: number;
  pago: number;
  /** Empenhado e ainda não pago. */
  aPagar: number;
  /** O que ainda falta empenhar, pela regra do módulo (saldo já registrado e emenda concluída não contam). */
  aEmpenhar: number;
  /** Parte do valor que não precisou ser gasta (a contratação saiu por menos). */
  naoUtilizado: number;
  ultimoPagamento: string | null;
  /** Data(s) de disponibilização do recurso: empenhos, liquidações e pagamentos. */
  movimentos: MovimentoPortal[];
  termo: string | null;
  /** Termo de fomento (padrão) ou convênio / contrato de rateio. */
  instrumento?: "termo_fomento" | "convenio";
  /** Origem do beneficiário (OSC, consórcio, hospital SUS…); só o rótulo vai ao portal. */
  categoriaBeneficiario?: "osc" | "saude_sus" | "consorcio" | "ente_publico" | "orgao_municipal" | "pessoa_fisica" | null;
  processo: string | null;
  contrato: string | null;
  inicioPrevisto: string | null;
  terminoPrevisto: string | null;
  vigenciaInicio: string | null;
  vigenciaFim: string | null;
  extratoPublicadoEm: string | null;
  /** Banco e conta da movimentação dos recursos (IN 05/2025, art. 7º, XVI): conta de pessoa jurídica, divulgada por exigência da norma. */
  conta: string | null;
  /** Nota neutra da ficha pública para parceria com prestação de contas reforçada (a conta sai mascarada). */
  contaNota: string | null;
  gestorPrefeitura: string | null;
  gestorEntidade: string | null;
  anuenciaSus: "sim" | "nao" | "nao_se_aplica" | null;
  identificadorContabil: string | null;
  fonteRecurso: string | null;
  planoMetas: string | null;
  planoOutrasFontes: number | null;
  documentos: DocumentoPortal[];
  /** Termo, plano, extrato, anuência e relatório no Drive (só os marcados como públicos). */
  docsDrive: DocDrivePortal[];
  anuenciaSusData?: string | null;
  impedimento: string | null;
};

