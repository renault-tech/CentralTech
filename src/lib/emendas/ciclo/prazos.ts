import { diasAte, somarDias } from "@/lib/emendas/acompanhamento";
import { estimativaDaLoa, limiteDoEmpenho, regrasDoExercicio, type ExercicioComRegras } from "@/lib/emendas/ciclo/regras-ano";

/**
 * Prazos do exercício por ÁREA responsável. Puro e testado. O modelo nasce da publicação da LOA e das regras do ano; depois cada
 * data é editável. Prazo de lei traz a base; prazo combinado entre as áreas é marcado como interno, para ninguém confundir os dois.
 */
export const AREAS = ["camara", "secretarias", "procuradoria", "controle_interno", "contabilidade", "convenios", "gabinete"] as const;
export type Area = (typeof AREAS)[number];

export const NOME_AREA: Record<Area, string> = {
  camara: "Câmara Municipal",
  secretarias: "Secretarias",
  procuradoria: "Procuradoria",
  controle_interno: "Controle Interno",
  contabilidade: "Contabilidade",
  convenios: "Convênios",
  gabinete: "Gabinete",
};

export type PrazoNovo = { chave: string; area: Area; titulo: string; base_legal: string | null; inicio: string | null; fim: string };
export type Prazo = PrazoNovo & { id: string; concluido_em: string | null; observacao: string | null };

const INTERNO = "Prazo interno, combinado entre as áreas";

/** Prazos que contam da publicação da LOA: enquanto ela não sai, a data é estimada. */
export const DEPENDEM_DA_LOA = new Set(["analise_secretarias", "analise_controle", "analise_procuradoria", "comunicar_camara", "remanejamento", "dotacoes", "publicidade"]);

/** Modelo de prazos. Sem a publicação da LOA ninguém fica sem prazo: contam da data estimada e são refeitos quando ela sai. */
export function modeloDePrazos(ex: ExercicioComRegras): PrazoNovo[] {
  const r = regrasDoExercicio(ex);
  const loa = ex.loa_publicada_em ?? estimativaDaLoa(ex);
  const ano = ex.ano;
  const ldo = `LDO de ${ano}, cronograma das emendas impositivas`;
  const out: PrazoNovo[] = [];
  const fimAnalise = somarDias(loa, r.dias_analise);
  const fimRem = somarDias(fimAnalise, r.dias_remanejamento);
  // As áreas terminam antes do prazo legal para sobrar tempo de reunir tudo e oficiar a Câmara.
  const meta = (parte: number) => somarDias(loa, Math.max(1, Math.round(r.dias_analise * parte)));
  out.push(
    { chave: "analise_secretarias", area: "secretarias", titulo: "Avaliar a execução de cada emenda da pasta", base_legal: INTERNO, inicio: loa, fim: meta(0.6) },
    { chave: "analise_controle", area: "controle_interno", titulo: "Conferir limites, saúde e regras de transparência", base_legal: INTERNO, inicio: loa, fim: meta(0.75) },
    { chave: "analise_procuradoria", area: "procuradoria", titulo: "Emitir parecer sobre os impedimentos e as emendas com dúvida", base_legal: INTERNO, inicio: loa, fim: meta(0.85) },
    { chave: "comunicar_camara", area: "gabinete", titulo: "Comunicar os impedimentos à Câmara", base_legal: ldo, inicio: loa, fim: fimAnalise },
    { chave: "remanejamento", area: "camara", titulo: "Indicar os remanejamentos e devolver a lista consolidada", base_legal: ldo, inicio: fimAnalise, fim: fimRem },
    { chave: "dotacoes", area: "contabilidade", titulo: "Ajustar as dotações das emendas remanejadas", base_legal: INTERNO, inicio: fimRem, fim: somarDias(fimRem, 30) },
    { chave: "publicidade", area: "convenios", titulo: "Publicar os dados das emendas antes da execução", base_legal: "IN TCE-MG 05/2025, art. 7º, § 2º", inicio: fimAnalise, fim: somarDias(fimRem, 30) },
    { chave: "empenho", area: "contabilidade", titulo: "Empenhar as emendas do exercício", base_legal: "Lei 4.320/1964, arts. 35 e 36", inicio: `${ano}-01-01`, fim: limiteDoEmpenho(ex) },
    { chave: "relatorio_gestao", area: "convenios", titulo: "Publicar o relatório de gestão das emendas pagas", base_legal: "IN TCE-MG 05/2025, art. 7º, X e § 1º", inicio: `${ano + 1}-01-01`, fim: `${ano + 1}-06-30` },
  );
  return out;
}

/**
 * Mudou a data da LOA ou um prazo da LDO: quais prazos já criados acompanham. Só os que ninguém mexeu (ainda iguais ao modelo antigo)
 * e que não foram concluídos; data ajustada à mão fica como está.
 */
export function prazosARemarcar(antes: ExercicioComRegras, depois: ExercicioComRegras, atuais: Pick<Prazo, "id" | "chave" | "inicio" | "fim" | "concluido_em">[]): { id: string; inicio: string | null; fim: string }[] {
  const velho = new Map(modeloDePrazos(antes).map((p) => [p.chave, p]));
  const novo = new Map(modeloDePrazos(depois).map((p) => [p.chave, p]));
  return atuais.flatMap((p) => {
    const [v, n] = [velho.get(p.chave), novo.get(p.chave)];
    if (!v || !n || p.concluido_em || p.inicio !== v.inicio || p.fim !== v.fim || (n.inicio === v.inicio && n.fim === v.fim)) return [];
    return [{ id: p.id, inicio: n.inicio, fim: n.fim }];
  });
}

export type EstadoPrazo = "concluido" | "vencido" | "hoje" | "proximo" | "em_curso" | "futuro";

/** `proximo` = vence em até 10 dias. */
export function estadoDoPrazo(p: Pick<Prazo, "inicio" | "fim" | "concluido_em">, hoje: string): { estado: EstadoPrazo; dias: number; texto: string } {
  const dias = diasAte(p.fim, hoje);
  if (p.concluido_em) return { estado: "concluido", dias, texto: p.concluido_em > p.fim ? "Concluído com atraso" : "Concluído" };
  const n = Math.abs(dias);
  const d = n === 1 ? "1 dia" : `${n} dias`;
  if (dias < 0) return { estado: "vencido", dias, texto: `Vencido há ${d}` };
  if (dias === 0) return { estado: "hoje", dias, texto: "Vence hoje" };
  if (p.inicio && p.inicio > hoje) return { estado: "futuro", dias, texto: `Começa em ${diasAte(p.inicio, hoje)} dias` };
  return { estado: dias <= 10 ? "proximo" : "em_curso", dias, texto: `Faltam ${d}` };
}

export function agruparPorArea<T extends { area: Area; fim: string }>(prazos: T[]): { area: Area; prazos: T[] }[] {
  return AREAS.map((area) => ({ area, prazos: prazos.filter((p) => p.area === area).sort((a, b) => a.fim.localeCompare(b.fim)) })).filter((g) => g.prazos.length > 0);
}

/** O prazo aberto mais urgente: vencido primeiro, depois o que vence antes. */
export function prazoMaisUrgente<T extends Pick<Prazo, "inicio" | "fim" | "concluido_em">>(prazos: T[], hoje: string): T | null {
  return prazos.filter((p) => !p.concluido_em && !(p.inicio && p.inicio > hoje)).sort((a, b) => a.fim.localeCompare(b.fim))[0] ?? null;
}
