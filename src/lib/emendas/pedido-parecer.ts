import { brl, dataBr } from "@/lib/emendas/regras";
import { dataPorExtenso } from "@/lib/emendas/atesto";
import { ROTULO_IMPEDIMENTO, motivoDoOficio, type ConfigImpedimentos, type TipoImpedimento } from "@/lib/emendas/impedimentos";
import type { ConteudoOficio } from "@/lib/emendas/oficio-impedimento";

/**
 * Pedido de parecer à Procuradoria sobre o impedimento de uma emenda (passo 2 do processo do impedimento). Texto puro e testado,
 * no mesmo formato do ofício aos vereadores (sai no papel timbrado, assinado só pelo cargo). Os dados vêm do cadastro da emenda,
 * do impedimento, das diligências e do documento do passo 1 (o ofício da secretaria ou da entidade).
 */
export type DadosPedidoParecer = {
  /** AAAA-MM-DD (data de hoje, em Brasília). */
  data: string;
  config: ConfigImpedimentos;
  vereador: string;
  emenda: { numero: number; ano: number; valor: number; objeto: string; secretaria: string; beneficiario: string | null };
  impedimento: { numero: number; tipo: TipoImpedimento; data: string; justificativa: string };
  /** Documento que comprova o impedimento (passo 1). */
  documento: { nome: string; dataDocumento: string | null } | null;
  diligencias: { data: string; descricao: string }[];
};

const PERGUNTA: Record<TipoImpedimento, string> = {
  tecnico: "se o impedimento técnico apontado inviabiliza a execução da emenda nos termos da Lei Orgânica do Município e da legislação aplicável, e quais providências devem ser adotadas, inclusive quanto ao remanejamento da indicação",
  legal: "se a pendência ou vedação legal apontada impede a execução da emenda e se é passível de regularização, indicando as providências cabíveis, inclusive quanto ao remanejamento da indicação",
  recusa: "quais as providências cabíveis diante da recusa formal da entidade beneficiária, inclusive quanto ao remanejamento da indicação e ao enquadramento do caso no rol de impedimentos da Lei Orgânica do Município",
};

export function montarPedidoParecer(d: DadosPedidoParecer): ConteudoOficio {
  const e = d.emenda;
  const dados: [string, string][] = [
    ["Emenda", `nº ${e.numero}/${e.ano} — ${brl(e.valor)}`],
    ["Vereador(a)", d.vereador],
    ["Objeto", e.objeto],
    ...(e.beneficiario ? ([["Beneficiário", e.beneficiario]] as [string, string][]) : []),
    ["Secretaria", e.secretaria],
    ["Impedimento", `nº ${d.impedimento.numero} — ${ROTULO_IMPEDIMENTO[d.impedimento.tipo]}, registrado em ${dataBr(d.impedimento.data)}`],
  ];

  const paragrafos: string[] = [];
  paragrafos.push(`O impedimento foi assim registrado: ${d.impedimento.justificativa}`);
  if (d.documento) {
    paragrafos.push(`O impedimento está comprovado por documento${d.documento.dataDocumento ? ` datado de ${dataBr(d.documento.dataDocumento)}` : ""}, que segue anexo e está arquivado na plataforma das emendas impositivas.`);
  }
  if (d.diligencias.length) {
    paragrafos.push(`O Município buscou regularizar a situação: ${d.diligencias.map((x) => `em ${dataBr(x.data)}, ${x.descricao.replace(/[.\s]+$/, "")}`).join("; ")}.`);
  }
  paragrafos.push(`Diante do exposto, solicitamos a manifestação dessa Procuradoria sobre ${PERGUNTA[d.impedimento.tipo]}.`);

  return {
    titulo: `SOLICITAÇÃO DE PARECER — ${d.config.setorNome.toUpperCase()}`,
    data: `Cataguases, ${dataPorExtenso(d.data)}.`,
    destinatario: ["À Procuradoria-Geral do Município", "Prefeitura Municipal de Cataguases"],
    assunto: `Assunto: Solicitação de parecer — impedimento na Emenda Impositiva nº ${e.numero}/${e.ano}.`,
    abertura: `Senhor(a) Procurador(a), encaminhamos para parecer jurídico o caso da emenda impositiva acima identificada, na qual ${motivoDoOficio(d.impedimento.tipo)}.`,
    dados,
    paragrafos,
    fechamento: "Atenciosamente,",
    cargo: d.config.cargoSignatario,
    setor: d.config.setorNome,
  };
}
