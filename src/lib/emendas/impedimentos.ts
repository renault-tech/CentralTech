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
  tipo?: string;
  resolvido_em: string | null;
  situacao: "em_regularizacao" | "regularizado" | "nao_regularizado";
  prazo_regularizacao: string | null;
  oficio_numero: number | null;
  oficio_prazo_resposta: string | null;
  /** Protocolo do ofício na Câmara: com ele, a ciência do vereador está registrada e o prazo deixa de cobrar. */
  protocolo_camara?: string | null;
  /** O ofício assinado com a ciência do vereador (passo 5) está anexado e aprovado: o processo foi cumprido até o fim. */
  ciencia_anexada?: boolean;
};

export type EstadoImpedimento =
  | "regularizacao_no_prazo"
  | "regularizacao_vencida"
  | "regularizado"
  | "aguardando_oficio"
  | "oficio_no_prazo"
  | "oficio_vencido"
  | "ciencia_registrada"
  | "encerrado";

/** Estado exibido: junta a situação gravada, os prazos e se já saiu o ofício. */
export function estadoDoImpedimento(i: ImpedimentoBase, hoje: string): EstadoImpedimento {
  if (i.situacao === "regularizado") return "regularizado";
  if (i.ciencia_anexada) return "ciencia_registrada"; // processo cumprido até a ciência do vereador: nada mais a cobrar
  if (i.resolvido_em) return "encerrado"; // fechado por remanejamento depois de não regularizado
  if (i.situacao === "em_regularizacao") return i.prazo_regularizacao && i.prazo_regularizacao < hoje ? "regularizacao_vencida" : "regularizacao_no_prazo";
  if (i.oficio_numero == null) return "aguardando_oficio";
  return !i.protocolo_camara && i.oficio_prazo_resposta && i.oficio_prazo_resposta < hoje ? "oficio_vencido" : "oficio_no_prazo";
}

export const ROTULO_ESTADO: Record<EstadoImpedimento, string> = {
  regularizacao_no_prazo: "Aguardando documentação (em regularização)",
  regularizacao_vencida: "Regularização com prazo vencido",
  regularizado: "Regularizado",
  aguardando_oficio: "Não regularizado — falta o ofício à Câmara",
  oficio_no_prazo: "Ofício emitido — falta a ciência do vereador",
  oficio_vencido: "Ofício emitido — ciência do vereador atrasada",
  ciencia_registrada: "Concluído — vereador ciente",
  encerrado: "Encerrado",
};

/**
 * A pendência de fato de um impedimento aberto, conforme o estado dele (nunca "aguardando definição" quando já há decisão):
 * título curto e orientação do que falta agora. Fonte única para a pendência da emenda e o "próximo passo" do painel.
 */
export function faseDoImpedimento(i: ImpedimentoBase, hoje: string): { titulo: string; detalhe: string } {
  const estado = estadoDoImpedimento(i, hoje);
  switch (estado) {
    case "regularizacao_no_prazo":
      return { titulo: "Impedimento: em regularização", detalhe: `Aguardando a documentação da entidade${i.prazo_regularizacao ? ` até ${i.prazo_regularizacao.split("-").reverse().join("/")}` : ""}. Passado o prazo, marque como não regularizado para seguir ao ofício à Câmara.` };
    case "regularizacao_vencida":
      return { titulo: "Impedimento: prazo de regularização vencido", detalhe: "Regularize ou marque como não regularizado para emitir o ofício à Câmara." };
    case "aguardando_oficio":
      return { titulo: "Impedimento não regularizado: falta o ofício ao vereador", detalhe: "Decisão tomada (não regularizado). Falta emitir o ofício à Câmara e ao vereador autor (aba Documentação, depois do parecer da Procuradoria)." };
    case "oficio_no_prazo":
      return { titulo: "Impedimento: ofício emitido, falta a ciência do vereador", detalhe: "Decisão tomada e ofício emitido. Falta anexar o ofício assinado pelo Prefeito com a ciência do vereador e o protocolo da Câmara." };
    case "oficio_vencido":
      return { titulo: "Impedimento: ciência do vereador atrasada", detalhe: "O prazo do ofício terminou: colha a ciência do vereador e anexe o ofício assinado, com o protocolo da Câmara." };
    case "ciencia_registrada":
      return { titulo: "Impedimento concluído: vereador ciente", detalhe: "O processo foi cumprido até a ciência do vereador. Não há mais providência neste impedimento." };
    default:
      return { titulo: "Impedimento encerrado", detalhe: "" };
  }
}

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

// ------------------------------------------------------------------ processo em 5 passos
/**
 * O impedimento segue o diagrama do Setor de Convênios (igual para impedimento legal, técnico e recusa da entidade):
 *  1 ofício/documento ao Setor de Convênios (é o documento do registro) → 2 pedido de parecer à Procuradoria →
 *  3 parecer devolvido ao Setor → 4 ofício à Câmara e ao vereador autor (modelo padrão, gerado pela plataforma) → 5 ofício assinado pelo Prefeito, com a ciência do vereador e o protocolo da Câmara = vereadores informados.
 * Enquanto vale o prazo de "aguardando documentação" (regularização), os passos 2 e 3 (parecer) já podem andar; o ofício aos
 * vereadores (passo 4) só sai depois de esgotado o prazo ou decidido como não regularizado.
 */
export type PassoImpedimento = 1 | 2 | 3 | 4 | 5;

export const PASSOS_IMPEDIMENTO: { n: PassoImpedimento; titulo: string; quem: string; documento: boolean }[] = [
  { n: 1, titulo: "Ofício ao Setor de Convênios", quem: "Secretaria / entidade", documento: true },
  { n: 2, titulo: "Pedido de parecer à Procuradoria", quem: "Setor de Convênios", documento: true },
  { n: 3, titulo: "Parecer devolvido ao Setor de Convênios", quem: "Procuradoria", documento: true },
  { n: 4, titulo: "Ofício à Câmara e ao vereador autor", quem: "Setor de Convênios", documento: false },
  { n: 5, titulo: "Ofício assinado, com a ciência do vereador", quem: "Prefeito e vereador", documento: true },
];

/** Chave do documento de um passo: o passo 1 usa a chave base (`imp_<id>`), os demais acrescentam `_p2`, `_p3`, `_p5`. */
export function chaveDoPasso(impedimentoId: string, n: PassoImpedimento): string {
  const base = `imp_${impedimentoId.replace(/-/g, "")}`;
  return n === 1 ? base : `${base}_p${n}`;
}

/** Lê a chave de um documento de impedimento: o id (sem hífens) e o passo. */
export function lerChaveDoPasso(chave: string | null | undefined): { idSemHifen: string; n: PassoImpedimento } | null {
  const m = /^imp_([0-9a-f]{32})(?:_p([235]))?$/.exec(chave ?? "");
  return m ? { idSemHifen: m[1], n: (m[2] ? Number(m[2]) : 1) as PassoImpedimento } : null;
}

export type SituacaoPasso = "feito" | "atual" | "bloqueado";
export type PassoCalculado = { n: PassoImpedimento; titulo: string; quem: string; documento: boolean; situacao: SituacaoPasso; motivo: string | null };

/**
 * Situação de cada passo. `anexados` = passos que já têm documento (ligado ou enviado e aguardando aprovação).
 * Em regularização, do passo 4 em diante fica bloqueado com o motivo; além disso, cada passo só libera com o anterior pronto.
 */
export function passosDoImpedimento(i: Pick<ImpedimentoBase, "situacao" | "resolvido_em" | "oficio_numero">, anexados: ReadonlySet<PassoImpedimento>): PassoCalculado[] {
  // Ofício já emitido antes deste fluxo: os passos 2 e 3 (parecer) não foram registrados na época e contam como cumpridos.
  const feito = (n: PassoImpedimento) => (n === 4 ? i.oficio_numero != null : (n === 2 || n === 3) && i.oficio_numero != null ? true : anexados.has(n));
  const emRegularizacao = i.situacao === "em_regularizacao" && !i.resolvido_em;
  let atualAchado = false;
  return PASSOS_IMPEDIMENTO.map((p) => {
    if (feito(p.n)) return { ...p, situacao: "feito" as const, motivo: null };
    const anterior = p.n === 1 ? true : feito((p.n - 1) as PassoImpedimento);
    // O pedido de parecer (2) e o parecer (3) podem andar durante a regularização; o ofício aos vereadores (4) só sai depois dela.
    if (p.n >= 4 && emRegularizacao) return { ...p, situacao: "bloqueado" as const, motivo: "Libera quando o prazo de regularização acabar ou for decidido que não foi regularizado" };
    if (!anterior) return { ...p, situacao: "bloqueado" as const, motivo: `Libera depois do passo ${p.n - 1}` };
    if (!atualAchado) {
      atualAchado = true;
      return { ...p, situacao: "atual" as const, motivo: null };
    }
    return { ...p, situacao: "bloqueado" as const, motivo: `Libera depois do passo ${p.n - 1}` };
  });
}

/** Motivo para NÃO aceitar o documento do passo `n` agora (ou null). O passo 1 é o do registro e não passa por aqui. */
export function motivoPassoBloqueado(i: Pick<ImpedimentoBase, "situacao" | "resolvido_em" | "oficio_numero">, n: PassoImpedimento, anexados: ReadonlySet<PassoImpedimento>): string | null {
  if (i.resolvido_em) return "Este impedimento já foi encerrado.";
  const p = passosDoImpedimento(i, anexados).find((x) => x.n === n);
  return p && p.situacao === "bloqueado" ? `Passo ${n}: ${p.motivo?.toLowerCase()}.` : null;
}

/** Concluído quando o ofício assinado (passo 5) está anexado: vereadores informados. */
export const impedimentoConcluido = (anexados: ReadonlySet<PassoImpedimento>) => anexados.has(5);

/** Passos com documento, a partir dos documentos ligados e dos envios ainda em análise (só os de impedimento). */
export function anexadosDoImpedimento(
  impedimentoId: string,
  ligados: { tipo: string; item_chave?: string | null }[],
  enviados: { tipo: string; item_chave?: string | null; status: string }[]
): Set<PassoImpedimento> {
  const alvo = impedimentoId.replace(/-/g, "");
  const out = new Set<PassoImpedimento>();
  const olha = (tipo: string, chave: string | null | undefined) => {
    if (tipo !== "impedimento") return;
    const k = lerChaveDoPasso(chave);
    if (k && k.idSemHifen === alvo) out.add(k.n);
  };
  for (const d of ligados) olha(d.tipo, d.item_chave);
  for (const e of enviados) if (e.status === "aguardando" || e.status === "aprovado") olha(e.tipo, e.item_chave);
  return out;
}

/** A ciência do vereador está registrada quando o ofício assinado (passo 5) é um documento LIGADO (aprovado) do impedimento. Fonte única para todas as abas. */
export const cienciaDoVereadorAnexada = (impedimentoId: string, ligados: { tipo: string; item_chave?: string | null }[]): boolean =>
  anexadosDoImpedimento(impedimentoId, ligados, []).has(5);
