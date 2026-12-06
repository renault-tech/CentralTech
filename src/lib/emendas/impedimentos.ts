/**
 * Impedimentos da emenda (regras puras e testadas). Três tipos:
 *  - técnico: surgiu DEPOIS do prazo de análise técnica (algo que aconteceu depois de a emenda ser aceita), enviado pela secretaria;
 *  - legal: pendência documental ou vedação ligada à entidade/à lei;
 *  - recusa: a entidade recusa a emenda depois de aprovada.
 * Todos exigem um documento (negativa da entidade, relatório técnico…). Antes de virar ofício ao vereador há uma fase de
 * regularização (tentativa de sanar), com prazo configurável por tipo; só se não regularizado nasce o ofício.
 * Referência de boa prática: LC 210/2024, art. 10, § 2º (analisar e diligenciar para regularizar "sempre que possível").
 */

export const TIPOS_IMPEDIMENTO = ["tecnico", "legal", "recusa"] as const;
export type TipoImpedimento = (typeof TIPOS_IMPEDIMENTO)[number];

export const ROTULO_IMPEDIMENTO: Record<TipoImpedimento, string> = {
  tecnico: "Impedimento técnico",
  legal: "Impedimento legal",
  recusa: "Recusa da entidade",
};

export const DESCRICAO_IMPEDIMENTO: Record<TipoImpedimento, string> = {
  tecnico: "Surgiu depois da análise técnica, mesmo com a emenda já aceita. Enviado pela secretaria, com o documento que o comprova.",
  legal: "Documento pendente da entidade ou vedação legal. Anexe o documento que mostra a pendência.",
  recusa: "A entidade recusa a emenda depois de aprovada. Anexe o documento da recusa.",
};

export const DOCUMENTO_IMPEDIMENTO: Record<TipoImpedimento, string> = {
  tecnico: "Documento da secretaria (relatório ou parecer técnico)",
  legal: "Documento que mostra a pendência ou a vedação",
  recusa: "Documento da entidade informando a recusa",
};

export type ConfigImpedimentos = {
  prazoTecnico: number | null;
  prazoLegal: number | null;
  /** Nulo: a recusa da entidade não tem fase de regularização e vai direto ao ofício. */
  prazoRecusa: number | null;
  prazoRespostaVereador: number;
  setorNome: string;
  cargoSignatario: string;
  fundamento: string | null;
};

export const CONFIG_IMPEDIMENTOS_PADRAO: ConfigImpedimentos = {
  prazoTecnico: 15,
  prazoLegal: 30,
  prazoRecusa: null,
  prazoRespostaVereador: 15,
  setorNome: "Setor de Convênios",
  cargoSignatario: "Secretário(a) Municipal de Administração",
  fundamento: null,
};

export function addDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d + dias));
  return dt.toISOString().slice(0, 10);
}

/** Dias de regularização do tipo (nulo = sem fase de regularização). */
export function diasDeRegularizacao(tipo: TipoImpedimento, c: ConfigImpedimentos): number | null {
  return tipo === "tecnico" ? c.prazoTecnico : tipo === "legal" ? c.prazoLegal : c.prazoRecusa;
}

/** Situação inicial ao registrar: com prazo = em regularização; sem prazo = vai direto ao ofício. */
export function situacaoInicial(tipo: TipoImpedimento, c: ConfigImpedimentos, dataRegistro: string): { situacao: "em_regularizacao" | "nao_regularizado"; prazoRegularizacao: string | null } {
  const dias = diasDeRegularizacao(tipo, c);
  if (dias == null) return { situacao: "nao_regularizado", prazoRegularizacao: null };
  return { situacao: "em_regularizacao", prazoRegularizacao: addDias(dataRegistro, dias) };
}

export type ImpedimentoBase = {
  resolvido_em: string | null;
  situacao: "em_regularizacao" | "regularizado" | "nao_regularizado";
  prazo_regularizacao: string | null;
  oficio_numero: number | null;
  oficio_prazo_resposta: string | null;
};

export type EstadoImpedimento =
  | "regularizacao_no_prazo"
  | "regularizacao_vencida"
  | "regularizado"
  | "aguardando_oficio"
  | "oficio_no_prazo"
  | "oficio_vencido"
  | "encerrado";

/** Estado exibido: junta a situação gravada, os prazos e se já saiu o ofício. */
export function estadoDoImpedimento(i: ImpedimentoBase, hoje: string): EstadoImpedimento {
  if (i.situacao === "regularizado") return "regularizado";
  if (i.resolvido_em) return "encerrado"; // fechado por remanejamento depois de não regularizado
  if (i.situacao === "em_regularizacao") return i.prazo_regularizacao && i.prazo_regularizacao < hoje ? "regularizacao_vencida" : "regularizacao_no_prazo";
  if (i.oficio_numero == null) return "aguardando_oficio";
  return i.oficio_prazo_resposta && i.oficio_prazo_resposta < hoje ? "oficio_vencido" : "oficio_no_prazo";
}

export const ROTULO_ESTADO: Record<EstadoImpedimento, string> = {
  regularizacao_no_prazo: "Em regularização",
  regularizacao_vencida: "Regularização com prazo vencido",
  regularizado: "Regularizado",
  aguardando_oficio: "Não regularizado — falta o ofício ao vereador",
  oficio_no_prazo: "Ofício enviado — aguardando o vereador",
  oficio_vencido: "Ofício enviado — prazo do vereador vencido",
  encerrado: "Encerrado",
};

/** Texto-base do motivo no ofício, por tipo (o gestor complementa com a justificativa e as diligências). */
export function motivoDoOficio(tipo: TipoImpedimento): string {
  switch (tipo) {
    case "tecnico":
      return "foi identificado impedimento de ordem técnica, posterior à análise técnica da indicação, que obsta a execução da emenda";
    case "legal":
      return "foi identificado impedimento de ordem legal, relacionado à documentação ou à regularidade da entidade beneficiária, que obsta a execução da emenda";
    case "recusa":
      return "a entidade beneficiária formalizou a recusa da emenda após a sua aprovação, o que impede a execução da indicação";
  }
}
