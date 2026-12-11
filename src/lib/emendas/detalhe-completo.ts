import "server-only";

import { buscarProcessoPorId, resumoDoProcesso, type ProcessoCompras } from "@/lib/emendas/compras";
import {
  listarBeneficiarios,
  listarFasesCatalogo,
  listarItensChecklist,
  listarPareceres,
  listarUnidades,
  listarVereadores,
  obterCatalogoEtapas,
  obterContextoEmendas,
  obterDetalheEmenda,
  podeEditarSecretaria,
  resolverExercicio,
  type DetalheEmenda,
} from "@/lib/emendas/dados";
import { tipoDaEmenda } from "@/lib/emendas/fases";
import { itensHabilitacao, type ItemHabilitacao } from "@/lib/emendas/habilitacao";
import { calcularEmendas, type CalculoEmenda } from "@/lib/emendas/resumo";
import { ehGestor, type CatalogoEtapas } from "@/lib/emendas/regras";
import { estadoDoArmazenamento } from "@/lib/documentos/config";
import { permissoesDocumentos } from "@/lib/documentos/permissoes";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Beneficiario, DocumentoEnviadoRow, Exercicio, TipoExecucao, UnidadeOrcamentaria } from "@/types/emendas";

export type LinhaAuditoria = { id: number; tabela: string; acao: string; em: string; usuario_id: string | null; antes: Record<string, unknown> | null; depois: Record<string, unknown> | null };
export type ExclusaoJustificada = { em: string; usuario_id: string; justificativa: string; tipo: string };

/** Tudo o que a emenda aberta mostra (página inteira e painel ao lado da lista): lido sob a RLS de quem pede. */
export type DetalheCompleto = {
  detalhe: DetalheEmenda;
  catalogo: CatalogoEtapas;
  beneficiarios: Beneficiario[];
  unidades: UnidadeOrcamentaria[];
  auditoria: LinhaAuditoria[];
  exclusoes: ExclusaoJustificada[];
  nomesUsuarios: Record<string, string>;
  calculo: CalculoEmenda;
  processoCompras: ProcessoCompras | null;
  exercicio: Exercicio | null;
  podeEditar: boolean;
  gestor: boolean;
  tipo: TipoExecucao;
  /** Envio de documentos pela plataforma: `pronto` = Drive conectado e pastas criadas; `pode` = esta pessoa envia nesta emenda. */
  envio: { pronto: boolean; pode: boolean; excluir: boolean; enviados: DocumentoEnviadoRow[]; contaAtual: string | null; habilitacao: ItemHabilitacao[] };
};

export type ResultadoDetalheCompleto = { situacao: "sem_acesso" } | { situacao: "nao_encontrada" } | ({ situacao: "ok" } & DetalheCompleto);

export async function carregarDetalheCompleto(id: string): Promise<ResultadoDetalheCompleto> {
  // Tudo o que não depende de outra resposta sai junto. Antes eram 5 rodadas em sequência (contexto → cadastro →
  // filhos → exercício/processo → documentos enviados → nomes); agora o caminho mais longo é cadastro → exercício.
  const silencio = <T,>(p: Promise<T>) => (p.catch(() => {}), p); // rejeição tratada mais abaixo, nunca solta
  const promessaCtx = obterContextoEmendas();
  const promessaDetalhe = silencio(obterDetalheEmenda(id));
  const promessaRef = silencio(Promise.all([obterCatalogoEtapas(), listarBeneficiarios(), listarUnidades(), listarFasesCatalogo(), listarVereadores()]));
  // Dependem só do cadastro (ano, processo): encadeados nele, em paralelo com o resto.
  const promessaAno = silencio(promessaDetalhe.then((d) => (d ? Promise.all([resolverExercicio(String(d.emenda.ano)), listarPareceres(d.emenda.ano)]) : null)));
  const promessaProcesso = silencio(
    promessaDetalhe.then((d) => (d?.execucao?.processo_id ? buscarProcessoPorId(d.execucao.processo_id).catch(() => null) : null))
  );
  const promessaEnvio = silencio(
    Promise.all([
      estadoDoArmazenamento(),
      criarClienteEmendas().then((c) => c.from("documentos_enviados").select("*").eq("emenda_id", id).order("enviado_em", { ascending: false }).limit(50)),
    ])
  );
  const ctx = await promessaCtx;
  if (ctx.situacao !== "ok") return { situacao: "sem_acesso" };

  // A auditoria e as exclusões só são lidas por gestor; os nomes de quem mexeu saem logo depois delas.
  const gestor = ehGestor(ctx.perfil);
  const promessaAuditoria = gestor
    ? Promise.all([
        criarClienteEmendas().then((c) =>
          // Tudo o que mexeu nesta emenda: o cadastro (registro_id = emenda) e os registros filhos
          // (lançamentos, andamentos, impedimentos, anexos, remanejamentos), que guardam a emenda no JSON.
          c
            .from("auditoria")
            .select("*")
            .or(`registro_id.eq.${id},antes->>emenda_id.eq.${id},depois->>emenda_id.eq.${id}`)
            .order("em", { ascending: false })
            .limit(300)
        ),
        criarClienteEmendas().then((c) => c.from("exclusoes_justificadas").select("em,usuario_id,justificativa,tipo").eq("emenda_id", id).order("em", { ascending: false })),
      ]).then(async ([a, x]) => {
        const registros = (a.data ?? []) as LinhaAuditoria[];
        const exclusoes = (x.data ?? []) as ExclusaoJustificada[];
        const ids = Array.from(new Set([...registros.map((r) => r.usuario_id), ...exclusoes.map((e) => e.usuario_id)].filter((v): v is string => !!v)));
        const nomes: Record<string, string> = {};
        if (ids.length) {
          const hub = await criarClienteServidor();
          const { data } = await hub.from("usuarios").select("id,nome").in("id", ids);
          for (const u of data ?? []) nomes[u.id] = u.nome;
        }
        return { registros, exclusoes, nomes };
      })
    : Promise.resolve({ registros: [] as LinhaAuditoria[], exclusoes: [] as ExclusaoJustificada[], nomes: {} as Record<string, string> });

  const [detalhe, [catalogo, beneficiarios, unidades, fasesCatalogo, vereadores], ano, processoCompras, [estadoDrive, enviadosRes], perms, hist, itensChecklist] = await Promise.all([
    promessaDetalhe,
    promessaRef,
    promessaAno,
    promessaProcesso,
    promessaEnvio,
    permissoesDocumentos(ctx.usuario.id, ctx.perfil),
    promessaAuditoria,
    listarItensChecklist(),
  ]);
  if (!detalhe || !ano) return { situacao: "nao_encontrada" };
  const { emenda, movimentos, execucao } = detalhe;
  const tipo = tipoDaEmenda(emenda);
  const [{ exercicio }, pareceres] = ano;
  const calculo = calcularEmendas({
    emendas: [emenda],
    fasesCatalogo,
    manuais: detalhe.fasesManuais,
    movimentos,
    compras: processoCompras && execucao?.processo_id ? new Map([[execucao.processo_id, resumoDoProcesso(processoCompras)]]) : undefined,
    execucoes: execucao ? [execucao] : [],
    conciliacoes: detalhe.conciliacao ? [detalhe.conciliacao] : [],
    encerramentos: detalhe.encerramento ? [detalhe.encerramento] : [],
    exercicio,
    pareceres,
    justificadas: detalhe.justificadas,
    catalogo,
    // Documentos antigos (tabela `documentos`) e os ligados ao Drive: as regras tratam os dois como entregues.
    documentos: [
      ...detalhe.documentos.map((d) => ({ emenda_id: d.emenda_id, tipo: d.tipo, competencia: d.competencia ?? null })),
      ...detalhe.docsDrive.map((d) => ({ emenda_id: emenda.id, tipo: d.tipo, competencia: null, item_chave: d.item_chave ?? null })),
    ],
    itensChecklist,
    partidos: new Map(vereadores.map((v) => [v.id, v.partido])),
    hoje: new Date().toISOString().slice(0, 10),
  }).get(emenda.id)!;

  const registros = hist.registros;
  const listaExclusoes = hist.exclusoes;
  const nomesUsuarios = hist.nomes;

  return {
    situacao: "ok",
    detalhe,
    catalogo,
    beneficiarios,
    unidades,
    auditoria: registros,
    exclusoes: listaExclusoes,
    nomesUsuarios,
    calculo,
    processoCompras,
    exercicio,
    podeEditar: podeEditarSecretaria(ctx, emenda.secretaria_id),
    gestor,
    tipo,
    envio: { pronto: estadoDrive.pronto, contaAtual: estadoDrive.conta, excluir: perms.excluir, pode: estadoDrive.pronto && perms.enviar && podeEditarSecretaria(ctx, emenda.secretaria_id), enviados: (enviadosRes.data ?? []) as DocumentoEnviadoRow[], habilitacao: itensHabilitacao(tipo, itensChecklist, { saude: emenda.saude, consorcio: emenda.beneficiario_categoria === "consorcio" }) },
  };
}
