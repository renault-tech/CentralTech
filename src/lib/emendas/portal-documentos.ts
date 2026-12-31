import { urlDocumento, type TipoDrive } from "@/lib/emendas/documentos-drive";
import type { LinhaPortal } from "@/lib/emendas/portal-tipos";

/**
 * Documentos públicos de uma emenda numa lista só, na ordem da vida do recurso. Junta as duas origens (anexos antigos e
 * cópias publicadas): quando o mesmo tipo existe nas duas, vale a cópia publicada. Puro.
 */
export type ArquivoPortal = {
  id: string;
  tipo: TipoDrive;
  nome: string;
  /** Item da norma que manda divulgar. */
  base: string;
  url: string;
  competencia: number | null;
};

export type ItemDocumentoPublico = { tipo: TipoDrive; nome: string; base: string; arquivos: ArquivoPortal[]; /** o que dizer quando ainda não há arquivo */ falta: string };

const IN = "IN TCE-MG 05/2025, art. 7º";

const NOMES: Partial<Record<TipoDrive, { nome: string; base: string }>> = {
  anuencia_sus: { nome: "Anuência do SUS", base: `${IN}, XVII` },
  plano_trabalho: { nome: "Plano de trabalho", base: `${IN}, IX` },
  termo: { nome: "Termo de fomento", base: `${IN}, VIII` },
  convenio: { nome: "Convênio ou contrato de rateio", base: `${IN}, VIII` },
  termo_aditivo: { nome: "Termo aditivo", base: `${IN}, VIII` },
  extrato: { nome: "Extrato publicado", base: "Lei 13.019/2014, art. 38" },
  relatorio_gestao: { nome: "Relatório de gestão", base: `${IN}, X` },
};
const ORDEM: TipoDrive[] = ["anuencia_sus", "plano_trabalho", "termo", "convenio", "termo_aditivo", "extrato", "relatorio_gestao"];

export function arquivosPublicos(l: Pick<LinhaPortal, "documentos" | "docsDrive">): ArquivoPortal[] {
  const novos = l.docsDrive
    .filter((d) => NOMES[d.tipo])
    .map((d) => ({ id: d.id, tipo: d.tipo, ...NOMES[d.tipo]!, url: urlDocumento({ id: d.id, drive_file_id: d.fileId, no_app: d.noApp }, true), competencia: null }));
  const antigos = l.documentos
    .filter((d) => d.tipo === "relatorio_gestao" || !novos.some((n) => n.tipo === d.tipo))
    .map((d) => ({ id: d.id, tipo: d.tipo as TipoDrive, ...NOMES[d.tipo]!, url: `/transparencia/emendas/documento/${d.id}`, competencia: d.competencia }));
  return [...novos, ...antigos].sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo) || (a.competencia ?? 0) - (b.competencia ?? 0));
}

/** Lista completa: o que a norma pede para esta emenda, com o que já está publicado e o que ainda falta (e por quê). */
export function documentosDaEmenda(l: LinhaPortal): ItemDocumentoPublico[] {
  const arquivos = arquivosPublicos(l);
  const repasse = l.tipo !== "direta";
  const convenio = l.instrumento === "convenio";
  const semExecucao = l.empenhado <= 0.004 && l.pago <= 0.004;
  const antes = semExecucao ? "Será publicado antes da execução." : "Ainda não publicado.";
  const pede: TipoDrive[] = [];
  if (l.saude && repasse && l.anuenciaSus !== "nao_se_aplica") pede.push("anuencia_sus");
  if (repasse) pede.push(...((convenio ? ["convenio", "extrato"] : ["plano_trabalho", "termo", "extrato"]) as TipoDrive[]));
  pede.push("relatorio_gestao");
  const tipos = ORDEM.filter((t) => pede.includes(t) || arquivos.some((a) => a.tipo === t));
  return tipos.map((tipo) => ({
    tipo,
    ...NOMES[tipo]!,
    arquivos: arquivos.filter((a) => a.tipo === tipo),
    falta: tipo === "relatorio_gestao" ? prazoRelatorio(l) : antes,
  }));
}

/** Relatório de gestão: até 30 de junho do ano seguinte ao recebimento (art. 7º, § 1º). */
function prazoRelatorio(l: LinhaPortal): string {
  const anos = l.movimentos.filter((m) => m.tipo === "pagamento" && m.data).map((m) => Number(m.data!.slice(0, 4)));
  const ano = anos.length ? Math.min(...anos) : l.pago > 0.004 ? l.ano : null;
  return ano ? `Prazo: 30 de junho de ${ano + 1}.` : "Devido até 30 de junho do ano seguinte ao recebimento do recurso.";
}
