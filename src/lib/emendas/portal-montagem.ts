import { ehCategoria } from "@/lib/emendas/categorias";
import type { ResumoCompras } from "@/lib/emendas/fases";
import { NOTA_PUBLICA_CONTA, mascararConta } from "@/lib/emendas/conta-irregular";
import { gndDaNatureza, identificadorDaFicha } from "@/lib/emendas/conformidade";
import { estadoFinanceiro } from "@/lib/emendas/estado-financeiro";
import { tipoDaEmenda } from "@/lib/emendas/fases";
import type { DocDrivePortal, DocumentoPortal, LinhaPortal, MovimentoPortal } from "@/lib/emendas/portal-tipos";
import type { TipoExecucao } from "@/types/emendas";

/**
 * Montagem pura das linhas do portal (sem banco): recebe o que `portal.ts` leu e devolve só o que pode ir ao público.
 * O dinheiro sai de `estadoFinanceiro`, a MESMA regra do módulo Emendas: o portal nunca refaz a conta por outro caminho.
 */
export type EmendaBruta = Record<string, string | number | boolean | null>;
export type BrutosPortal = {
  emendas: EmendaBruta[];
  ex: { numero_lei_loa?: unknown; municipio_nome?: unknown; municipio_cnpj?: unknown; unidade_parlamentar?: unknown } | null;
  partidos: Map<string, string | null>;
  execucao: Map<string, Record<string, string | number | null>>;
  impedimentos: Map<string, string>;
  movimentos: Map<string, MovimentoPortal[]>;
  documentos: Map<string, DocumentoPortal[]>;
  docsDrive: Map<string, DocDrivePortal[]>;
  contaReforcada: Set<string>;
  compras: Map<string, ResumoCompras>;
};

export function montarLinhas(b: BrutosPortal): LinhaPortal[] {
  const { emendas, ex, partidos, execucao, impedimentos, movimentos, documentos, docsDrive, contaReforcada, compras } = b;
  const NOME_IMPEDIMENTO: Record<string, string> = { tecnico: "Impedimento técnico", legal: "Impedimento legal", recusa: "Recusa da entidade" };
  return emendas.map((e) => {
    const x = execucao.get(e.id as string);
    const imp = impedimentos.get(e.id as string);
    const tipo = tipoDaEmenda({ tipo_execucao: e.tipo_execucao as TipoExecucao | null, modalidade: e.modalidade as "repasse" | "direta" });
    const g = gndDaNatureza(e.natureza_despesa as string | null);
    const municipioCnpj = (ex?.municipio_cnpj as string | null) ?? null;
    const s = (v: unknown) => (v === null || v === undefined || v === "" ? null : String(v));
    return {
      numero: e.numero as number,
      ano: e.ano as number,
      vereador: e.vereador_nome as string,
      partido: partidos.get(e.vereador_nome as string) ?? null,
      unidadeParlamentar: (ex?.unidade_parlamentar as string | null) ?? null,
      leiLoa: (ex?.numero_lei_loa as string | null) ?? null,
      municipio: (ex?.municipio_nome as string | null) ?? null,
      municipioCnpj,
      objeto: e.objeto as string,
      descricao: (e.descricao as string) ?? "",
      localidade: s(x?.localidade),
      valor: Number(e.valor),
      saude: !!e.saude,
      tipo,
      secretaria: e.secretaria_nome as string,
      unidade: `${e.unidade_codigo} ${e.unidade_nome}`,
      funcional: (e.funcional_programatica as string | null) ?? null,
      natureza: (e.natureza_despesa as string | null) ?? null,
      gnd: g ? `GND ${g.gnd} — ${g.nome}` : null,
      categoria: g?.categoria === "corrente" ? "Despesa corrente" : g?.categoria === "capital" ? "Despesa de capital" : null,
      beneficiario: (e.beneficiario_nome as string | null) ?? null,
      categoriaBeneficiario: ehCategoria(e.beneficiario_categoria) ? e.beneficiario_categoria : null,
      cnpj: tipo === "direta" && !e.beneficiario_cnpj ? municipioCnpj : ((e.beneficiario_cnpj as string | null) ?? null),
      etapa: e.etapa as string,
      situacao: e.situacao as LinhaPortal["situacao"],
      empenhado: Number(e.empenhado),
      liquidado: Number(e.liquidado),
      pago: Number(e.pago),
      ...financeiroPublico(e),
      ultimoPagamento: (e.ultimo_pagamento as string | null) ?? null,
      movimentos: movimentos.get(e.id as string) ?? [],
      termo: s(x?.numero_termo),
      instrumento: x?.instrumento === "convenio" ? "convenio" : "termo_fomento",
      processo: s(x?.processo_licitatorio) ?? (x?.processo_id ? (compras.get(x.processo_id as string)?.numero_licitacao ?? compras.get(x.processo_id as string)?.numero ?? null) : null),
      contrato: s(x?.numero_contrato) ?? (x?.processo_id ? (compras.get(x.processo_id as string)?.contrato_numero ?? null) : null),
      inicioPrevisto: s(x?.inicio_previsto),
      terminoPrevisto: s(x?.termino_previsto),
      vigenciaInicio: s(x?.vigencia_inicio),
      vigenciaFim: s(x?.vigencia_fim),
      extratoPublicadoEm: s(x?.data_publicacao_extrato),
      extratoSaneadorEm: s(x?.data_extrato_saneador),
      conta: contaReforcada.has(e.id as string) ? mascararConta(s(x?.conta_bancaria)) : s(x?.conta_bancaria),
      contaNota: contaReforcada.has(e.id as string) ? NOTA_PUBLICA_CONTA : null,
      gestorPrefeitura: s(x?.gestor_pmc),
      gestorEntidade: s(x?.gestor_osc),
      anuenciaSus: (x?.anuencia_sus as LinhaPortal["anuenciaSus"]) ?? null,
      identificadorContabil: identificadorDaFicha(e.ficha as string | null, e.natureza_despesa as string | null) ?? s(x?.identificador_contabil),
      fonteRecurso: s(x?.fonte_recurso),
      planoMetas: s(x?.plano_metas),
      planoOutrasFontes: x?.plano_outras_fontes != null ? Number(x.plano_outras_fontes) : null,
      documentos: documentos.get(e.id as string) ?? [],
      docsDrive: docsDrive.get(e.id as string) ?? [],
      anuenciaSusData: s(x?.anuencia_sus_data),
      impedimento: imp ? NOME_IMPEDIMENTO[imp] ?? "Impedimento" : null,
    };
  });
}

/** A pagar, a empenhar e não utilizado, pela regra única do módulo (saldo registrado e encerramento já descontados). */
function financeiroPublico(e: EmendaBruta): Pick<LinhaPortal, "aPagar" | "aEmpenhar" | "naoUtilizado"> {
  const f = estadoFinanceiro({
    valor: Number(e.valor),
    empenhado: Number(e.empenhado),
    pago: Number(e.pago),
    situacao: e.situacao as string,
    situacao_encerramento: (e.situacao_encerramento as string | null) ?? null,
    saldo_registrado: (e.saldo_registrado as number | null) ?? null,
    anulacao_solicitada: (e.anulacao_solicitada as boolean | null) ?? null,
  });
  const naoUtilizado = e.situacao === "impedida" ? 0 : Math.max(0, Math.round((f.semEmpenharBruto - f.faltaEmpenhar) * 100) / 100);
  return { aPagar: f.aPagar, aEmpenhar: f.faltaEmpenhar, naoUtilizado };
}
