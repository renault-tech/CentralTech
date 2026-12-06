import { brl, dataBr } from "@/lib/emendas/regras";
import { dataPorExtenso } from "@/lib/emendas/atesto";
import { ROTULO_IMPEDIMENTO, motivoDoOficio, type ConfigImpedimentos, type TipoImpedimento } from "@/lib/emendas/impedimentos";

/**
 * Ofício ao vereador sobre o impedimento de uma emenda (texto puro e testado). Sai do Setor de Convênios da Secretaria de
 * Administração, assinado só pelo cargo (nunca o nome: o titular muda). Os dados vêm do cadastro da emenda, do impedimento, das
 * diligências e do documento que o comprova (com a data em que foi feito).
 */

export type DadosOficio = {
  numero: number;
  ano: number;
  emitidoEm: string; // AAAA-MM-DD
  prazoResposta: string; // AAAA-MM-DD
  config: ConfigImpedimentos;
  vereador: string;
  emenda: { numero: number; ano: number; valor: number; objeto: string; secretaria: string; beneficiario: string | null };
  impedimento: { tipo: TipoImpedimento; data: string; justificativa: string; naoRegularizadoMotivo: string | null };
  documento: { nome: string; dataDocumento: string | null } | null;
  diligencias: { data: string; descricao: string }[];
};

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

export function montarOficio(d: DadosOficio): ConteudoOficio {
  const numero = `${String(d.numero).padStart(3, "0")}/${d.ano}`;
  const e = d.emenda;
  const dados: [string, string][] = [
    ["Emenda", `nº ${e.numero}/${e.ano} — ${brl(e.valor)}`],
    ["Objeto", e.objeto],
    ...(e.beneficiario ? ([["Beneficiário", e.beneficiario]] as [string, string][]) : []),
    ["Secretaria", e.secretaria],
    ["Impedimento", `${ROTULO_IMPEDIMENTO[d.impedimento.tipo]}, de ${dataBr(d.impedimento.data)}`],
  ];

  const paragrafos: string[] = [];
  paragrafos.push(`O impedimento foi assim registrado: ${d.impedimento.justificativa}`);
  if (d.documento) {
    paragrafos.push(
      `O impedimento está comprovado por documento${d.documento.dataDocumento ? ` datado de ${dataBr(d.documento.dataDocumento)}` : ""}, arquivado na plataforma das emendas impositivas.`
    );
  }
  if (d.diligencias.length) {
    paragrafos.push(
      `Antes de comunicar V. Exa., o Município tentou regularizar a situação: ${d.diligencias.map((x) => `em ${dataBr(x.data)}, ${x.descricao.replace(/[.\s]+$/, "")}`).join("; ")}.`
    );
  }
  paragrafos.push(d.impedimento.naoRegularizadoMotivo ? `Não foi possível regularizar o impedimento: ${d.impedimento.naoRegularizadoMotivo.replace(/[.\s]+$/, "")}.` : "Não foi possível regularizar o impedimento.");
  if (d.config.fundamento) paragrafos.push(d.config.fundamento);
  paragrafos.push(
    `Diante disso, solicitamos a V. Exa. que se manifeste, no prazo de ${prazoEmDias(d.emitidoEm, d.prazoResposta)} dias, até ${dataBr(d.prazoResposta)}, indicando a nova destinação da emenda (remanejamento) ou as providências que entender cabíveis, para que o valor não permaneça sem execução.`
  );

  return {
    titulo: `OFÍCIO Nº ${numero} — ${d.config.setorNome.toUpperCase()}`,
    data: `Cataguases, ${dataPorExtenso(d.emitidoEm)}.`,
    destinatario: ["A Sua Excelência o(a) Senhor(a)", `Vereador(a) ${d.vereador}`, "Câmara Municipal de Cataguases"],
    assunto: `Assunto: Impedimento na execução da Emenda Impositiva nº ${e.numero}/${e.ano}.`,
    abertura: `Senhor(a) Vereador(a), comunicamos que, quanto à emenda impositiva acima identificada, ${motivoDoOficio(d.impedimento.tipo)}.`,
    dados,
    paragrafos,
    fechamento: "Atenciosamente,",
    cargo: d.config.cargoSignatario,
    setor: d.config.setorNome,
  };
}

function prazoEmDias(de: string, ate: string): number {
  const a = Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10));
  const b = Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10));
  return Math.round((b - a) / 86400000);
}
