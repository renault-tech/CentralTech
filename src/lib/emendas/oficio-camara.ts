import { brl } from "@/lib/emendas/regras";
import { dataPorExtenso } from "@/lib/emendas/atesto";
import type { TipoImpedimento } from "@/lib/emendas/impedimentos";

/**
 * Ofício final do impedimento (texto puro e testado). Modelo padrão aprovado pelo Setor de Convênios: vai à Câmara Municipal,
 * ao vereador autor, assinado pelo Prefeito, com o bloco de ciência do vereador no pé. O ofício comunica o impedimento
 * insuperável e NÃO trata de remanejamento. Os trechos que mudam de caso para caso (fundamento e enquadramento) são
 * preenchidos por quem gera o ofício; o resto sai do cadastro.
 */

export const ASSINANTE_OFICIO = { nome: "José Henriques", cargo: "Prefeito de Cataguases" };

export type DadosOficioCamara = {
  numero: number;
  ano: number;
  emitidoEm: string; // AAAA-MM-DD
  vereador: string;
  vereadora: boolean;
  emenda: { numero: number; ano: number; valor: number; objeto: string; beneficiario: string | null };
  fundamento: string;
  enquadramento: string;
};

export type ConteudoOficioCamara = {
  numero: string;
  data: string;
  destinatario: string[];
  assunto: string;
  paragrafos: string[];
  fechamento: string;
  assinatura: { nome: string; cargo: string };
  manifestacao: { titulo: string; opcao: string; texto: string; data: string; vereador: string };
};

/** Enquadramento sugerido por tipo (o gestor confere e ajusta ao caso). Referências: Lei Orgânica, art. 211, § 1º; LDO 2026, art. 48, § 2º. */
export function enquadramentoPadrao(tipo: TipoImpedimento, ano: number): string {
  const lo = tipo === "legal" ? "Lei Orgânica, art. 211, § 1º, XII e XIV" : "Lei Orgânica, art. 211, § 1º, XIV";
  return `${lo}; LDO ${ano}, art. 48, § 2º, VIII.`;
}

const pontua = (t: string) => {
  const s = t.replace(/\s+/g, " ").trim();
  return /[.!?]$/.test(s) ? s : `${s}.`;
};

function objetoCurto(o: string): string {
  const s = o.replace(/\s+/g, " ").replace(/[.\s]+$/, "").trim();
  return s.length > 150 ? `${s.slice(0, 147).trimEnd()}...` : s;
}

export function montarOficioCamara(d: DadosOficioCamara): ConteudoOficioCamara {
  const e = d.emenda;
  const num = `${e.numero}/${e.ano}`;
  const autor = d.vereadora ? "Vereadora" : "Vereador";
  const detalhe = [`${autor} ${d.vereador}`, brl(e.valor), objetoCurto(e.objeto) + (e.beneficiario ? `, a favor de ${e.beneficiario}` : "")].join("; ");
  return {
    numero: `${String(d.numero).padStart(3, "0")}/${d.ano}`,
    data: `Cataguases, ${dataPorExtenso(d.emitidoEm)}.`,
    destinatario: ["À CÂMARA MUNICIPAL DE CATAGUASES", d.vereadora ? `À Excelentíssima Senhora Vereadora ${d.vereador}` : `Ao Excelentíssimo Senhor Vereador ${d.vereador}`],
    assunto: `Assunto: Emenda Impositiva nº ${num} — impedimento de ordem técnica insuperável.`,
    paragrafos: [
      `Comunicamos, nos termos do art. 211, § 2º, da Lei Orgânica, que a Emenda Impositiva nº ${num} (${detalhe}) não será executada, por impedimento de ordem técnica insuperável.`,
      pontua(d.fundamento),
      `Enquadramento: ${pontua(d.enquadramento)} Não há prazo para o empenho até 31/12/${e.ano}. A programação deixa de ser de execução obrigatória (Lei Orgânica, art. 98, § 13).`,
      "Seguem anexos o ofício e o parecer citados.",
    ],
    fechamento: "Atenciosamente,",
    assinatura: ASSINANTE_OFICIO,
    manifestacao: {
      titulo: "MANIFESTAÇÃO DO AUTOR DA EMENDA",
      opcao: "Aceito e de acordo",
      texto: ` com o impedimento de ordem técnica comunicado neste ofício, referente à Emenda Impositiva nº ${num}.`,
      data: "Cataguases, ____ de ______________ de 20____.",
      vereador: d.vereador,
    },
  };
}
