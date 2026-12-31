import "server-only";

import { unstable_cache } from "next/cache";

import { resumirProcessos } from "@/lib/emendas/compras";
import { createHash } from "node:crypto";

import { montarLinhas, type EmendaBruta } from "@/lib/emendas/portal-montagem";
import { criarClienteAdminBruto } from "@/lib/supabase/admin";

/**
 * Dados do portal público de transparência. Rota SEM login: por isso a leitura é feita
 * só aqui, no servidor, com lista fechada de colunas — nada de `select *`, nada de CPF,
 * endereço ou outro dado de pessoa física, nada de observação interna da gestão. Gestor
 * responsável e banco/conta saem completos por exigência da IN TCE-MG 05/2025 (art. 7º,
 * XIV e XVI; decisão do dono, 29/10/2026). Cache de 5 minutos, invalidado pela tag
 * `portal-emendas` quando a gestão grava. Só aparecem exercícios PUBLICADOS por um gestor
 * (`exercicios.portal_publicado_em`), depois da verificação de `/emendas/portal`.
 */
import { TAG_PORTAL } from "@/lib/emendas/portal-tag";
export { TAG_PORTAL };

export { TIPOS_DOCUMENTO_PUBLICO, ROTULO_DOC } from "@/lib/emendas/portal-tipos";
export type { DocumentoPortal, DocDrivePortal, MovimentoPortal, LinhaPortal } from "@/lib/emendas/portal-tipos";
import { ROTULO_DOC, TIPOS_DOCUMENTO_PUBLICO, type DocDrivePortal, type DocumentoPortal, type LinhaPortal, type MovimentoPortal } from "@/lib/emendas/portal-tipos";
import { TIPOS_DRIVE_PORTAL, idDriveValido } from "@/lib/emendas/documentos-drive";

async function carregar(ano: number): Promise<LinhaPortal[]> {
  const db = criarClienteAdminBruto().schema("emendas");
  const { data: emendas, error } = await db
    .from("v_emendas")
    .select(
      "id,ano,numero,objeto,descricao,valor,saude,modalidade,tipo_execucao,etapa,situacao,vereador_nome,secretaria_nome,unidade_codigo,unidade_nome,funcional_programatica,ficha,natureza_despesa,beneficiario_nome,beneficiario_cnpj,beneficiario_categoria,empenhado,liquidado,pago,ultimo_pagamento,situacao_encerramento,saldo_registrado,anulacao_solicitada"
    )
    .eq("ano", ano)
    .neq("situacao", "cancelada")
    .order("numero");
  if (error || !emendas) throw new Error("Portal: falha ao ler as emendas.");
  const ids = emendas.map((e) => e.id as string);

  const [{ data: ex }, { data: vers }] = await Promise.all([
    db.from("exercicios").select("numero_lei_loa,municipio_nome,municipio_cnpj,unidade_parlamentar").eq("ano", ano).maybeSingle(),
    db.from("vereadores").select("nome,partido"),
  ]);
  const partidos = new Map((vers ?? []).map((v) => [v.nome as string, (v.partido as string | null) ?? null]));

  const execucao = new Map<string, Record<string, string | number | null>>();
  const impedimentos = new Map<string, string>();
  const movimentos = new Map<string, MovimentoPortal[]>();
  const documentos = new Map<string, DocumentoPortal[]>();
  const docsDrive = new Map<string, DocDrivePortal[]>();
  const contaReforcada = new Set<string>();
  for (let i = 0; i < ids.length; i += 150) {
    const lote = ids.slice(i, i + 150);
    const [x, imp, mov, doc, drv, acc] = await Promise.all([
      db
        .from("execucao")
        .select(
          "id,numero_termo,instrumento,processo_licitatorio,processo_id,numero_contrato,vigencia_inicio,vigencia_fim,data_publicacao_extrato,data_extrato_saneador,conta_bancaria,gestor_osc,gestor_pmc,localidade,inicio_previsto,termino_previsto,plano_metas,plano_outras_fontes,anuencia_sus,anuencia_sus_data,identificador_contabil,fonte_recurso"
        )
        .in("id", lote),
      db.from("impedimentos").select("emenda_id,tipo,resolvido_em").in("emenda_id", lote).is("resolvido_em", null),
      db.from("movimentos_financeiros").select("emenda_id,tipo,data,valor,numero").in("emenda_id", lote).in("tipo", ["empenho", "liquidacao", "pagamento", "anulacao"]).order("data"),
      db.from("documentos").select("id,emenda_id,tipo,competencia,nome_arquivo").in("emenda_id", lote).in("tipo", [...TIPOS_DOCUMENTO_PUBLICO]).order("criado_em"),
      // Lista fechada de tipos e só o que a gestão marcou como público; certidão, RG etc. nunca estão nesta tabela como público.
      db.from("documentos_drive").select("id,emenda_id,tipo,titulo,drive_file_id,drive_versao,no_app,item_chave").in("emenda_id", lote).is("substituido_em", null).eq("publico", true).in("tipo", [...TIPOS_DRIVE_PORTAL]).order("titulo"),
      // Só o sinal (sim/não) de prestação reforçada: nada do motivo, da glosa ou da entidade vai ao público.
      db.from("acompanhamentos").select("id").in("id", lote).not("conta_irregular_em", "is", null),
    ]);
    for (const r of acc.data ?? []) contaReforcada.add(r.id as string);
    for (const r of ((drv.data ?? []) as { tipo: string; item_chave?: string | null; id: string; emenda_id: string; titulo: string; drive_file_id: string; drive_versao: string | null; no_app: boolean | null }[])) {
      if (!idDriveValido(r.drive_file_id as string)) continue;
      const k = r.emenda_id as string;
      docsDrive.set(k, [...(docsDrive.get(k) ?? []), { id: r.id as string, tipo: r.tipo as DocDrivePortal["tipo"], titulo: r.titulo as string, fileId: r.drive_file_id as string, versao: (r.drive_versao as string | null) ?? null, noApp: Boolean(r.no_app) }]);
    }
    for (const r of x.data ?? []) execucao.set(r.id as string, r as Record<string, string | number | null>);
    for (const r of imp.data ?? []) impedimentos.set(r.emenda_id as string, String(r.tipo));
    for (const r of mov.data ?? []) {
      const k = r.emenda_id as string;
      movimentos.set(k, [...(movimentos.get(k) ?? []), { tipo: r.tipo as MovimentoPortal["tipo"], data: (r.data as string | null) ?? null, valor: Number(r.valor), numero: (r.numero as string | null) ?? null }]);
    }
    for (const r of doc.data ?? []) {
      const k = r.emenda_id as string;
      const t = r.tipo as DocumentoPortal["tipo"];
      documentos.set(k, [...(documentos.get(k) ?? []), { id: r.id as string, tipo: t, rotulo: ROTULO_DOC[t], competencia: (r.competencia as number | null) ?? null, nome: r.nome_arquivo as string }]);
    }
  }
  // Processo e contrato ligados ao Compras valem como o número do processo/contrato: não se pede de novo.
  const compras = await resumirProcessos([...execucao.values()].map((r) => r.processo_id as string | null).filter((v): v is string => !!v)).catch(() => new Map());

  return montarLinhas({ emendas: emendas as EmendaBruta[], ex: ex ?? null, partidos, execucao, impedimentos, movimentos, documentos, docsDrive, contaReforcada, compras });
}

export type PacotePortal = { linhas: LinhaPortal[]; geradoEm: string; versao: string };

async function carregarPacote(ano: number): Promise<PacotePortal> {
  const linhas = await carregar(ano);
  const versao = createHash("sha1").update(JSON.stringify(linhas)).digest("hex").slice(0, 16);
  return { linhas, geradoEm: new Date().toISOString(), versao };
}

/** Linhas + carimbo de quando foram lidas + "versão" (hash): o navegador compara a versão para se atualizar sozinho. */
export const pacoteDoPortal = unstable_cache(carregarPacote, ["portal-emendas-pacote"], { revalidate: 300, tags: [TAG_PORTAL] });

export async function dadosDoPortal(ano: number): Promise<LinhaPortal[]> {
  return (await pacoteDoPortal(ano)).linhas;
}

/** Exercícios visíveis no portal: só os publicados (ou todos, para a prévia da gestão). */
export async function anosDoPortal(opcoes?: { incluirNaoPublicados?: boolean }): Promise<number[]> {
  const db = criarClienteAdminBruto().schema("emendas");
  let q = db.from("exercicios").select("ano").order("ano", { ascending: false });
  if (!opcoes?.incluirNaoPublicados) q = q.not("portal_publicado_em", "is", null);
  const { data } = await q;
  return (data ?? []).map((x) => x.ano as number);
}

export type MetaPortal = {
  ano: number;
  cota: number;
  saudeMinPct: number;
  publicadoEm: string | null;
  leiLoa: string | null;
  dataLoa: string | null;
  municipio: string | null;
  municipioCnpj: string | null;
  unidadeParlamentar: string | null;
  vereadoresSemPartido: string[];
};

/** Dados do exercício que o portal e a verificação usam (cota, saúde, LOA, publicação). */
export const metaDoPortal = unstable_cache(carregarMeta, ["portal-emendas-meta"], { revalidate: 300, tags: [TAG_PORTAL] });

async function carregarMeta(ano: number): Promise<MetaPortal | null> {
  const db = criarClienteAdminBruto().schema("emendas");
  const [{ data: ex }, { data: vers }] = await Promise.all([
    db
      .from("exercicios")
      .select("ano,cota_por_vereador,percentual_saude_min,portal_publicado_em,numero_lei_loa,data_aprovacao_loa,municipio_nome,municipio_cnpj,unidade_parlamentar")
      .eq("ano", ano)
      .maybeSingle(),
    db.from("vereadores").select("nome,partido"),
  ]);
  if (!ex) return null;
  return {
    ano: ex.ano as number,
    cota: Number(ex.cota_por_vereador),
    saudeMinPct: Number(ex.percentual_saude_min),
    publicadoEm: (ex.portal_publicado_em as string | null) ?? null,
    leiLoa: (ex.numero_lei_loa as string | null) ?? null,
    dataLoa: (ex.data_aprovacao_loa as string | null) ?? null,
    municipio: (ex.municipio_nome as string | null) ?? null,
    municipioCnpj: (ex.municipio_cnpj as string | null) ?? null,
    unidadeParlamentar: (ex.unidade_parlamentar as string | null) ?? null,
    vereadoresSemPartido: (vers ?? []).filter((v) => !String(v.partido ?? "").trim()).map((v) => v.nome as string),
  };
}

export async function nomesDasEtapas(): Promise<Record<string, string>> {
  const db = criarClienteAdminBruto().schema("emendas");
  const { data } = await db.from("etapas").select("chave,nome");
  return Object.fromEntries((data ?? []).map((e) => [e.chave as string, e.nome as string]));
}
