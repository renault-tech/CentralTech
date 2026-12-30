/**
 * Leitura dos registros de auditoria (todas as tabelas `auditoria` da plataforma): o que mudou num registro e
 * como chamá-lo. Puro e testado; a tela e a exportação usam só isto.
 */

export type Valor = unknown;
export type Mudanca = { campo: string; antes: Valor; depois: Valor };

/** Colunas que mudam sozinhas a cada gravação e não interessam a quem audita. */
const RUIDO = new Set(["atualizado_em", "atualizado_por", "criado_em", "ultimo_acesso_origem", "veio_do_hub_em", "em"]);

function igual(a: Valor, b: Valor): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/** Campos alterados (UPDATE), preenchidos (INSERT) ou apagados (DELETE), sem as colunas de ruído. */
export function mudancas(acao: string, antes: Record<string, Valor> | null, depois: Record<string, Valor> | null): Mudanca[] {
  const a = antes ?? {};
  const d = depois ?? {};
  const campos = new Set([...Object.keys(a), ...Object.keys(d)]);
  const out: Mudanca[] = [];
  for (const campo of campos) {
    if (RUIDO.has(campo) || campo === "id") continue;
    const va = a[campo];
    const vd = d[campo];
    if (acao === "INSERT" && (vd === null || vd === undefined || vd === "")) continue;
    if (acao === "DELETE" && (va === null || va === undefined || va === "")) continue;
    if (acao === "UPDATE" && igual(va, vd)) continue;
    out.push({ campo, antes: acao === "INSERT" ? undefined : va, depois: acao === "DELETE" ? undefined : vd });
  }
  return out.sort((x, y) => x.campo.localeCompare(y.campo));
}

/** Texto curto de um valor para a tela: datas e números como estão, objetos resumidos. */
export function textoDoValor(v: Valor, max = 120): string {
  if (v === null || v === undefined || v === "") return "vazio";
  if (typeof v === "boolean") return v ? "sim" : "não";
  const t = typeof v === "object" ? JSON.stringify(v) : String(v);
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** Palavras de campo do banco com o acento de volta (o banco não usa acento). */
const COM_ACENTO: Record<string, string> = Object.fromEntries(
  (
    "ação análise aprovação área até avaliação beneficiário bancária câmara capítulo categoria código competência condição conclusão conferência contábil decisão declaração " +
    "definição descrição destinação devolução dotação edição endereço execução exercício existência explicação início inscrição instituição justificativa licitação licitatório " +
    "localização município natureza número observação orçamento orçamentária ordenação órgão parâmetro período permissão placa prestação previsão providência publicação " +
    "referência regularização relatório responsável restrição retenção saúde sanção seção situação solicitação substituição término título última último unitário usuário vigência veículo índice imóvel " +
    "município matrícula água funcional programática opção contratação histórico técnico jurídico público pública anuência"
  )
    .split(" ")
    .map((p) => [p.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), p])
);

/** Nome do campo legível ("vigencia_inicio" → "vigência início", "tipo_execucao" → "tipo execução", "unidade_id" → "unidade"). */
export function nomeDoCampo(campo: string): string {
  return campo
    .replace(/_id$/, "")
    .split("_")
    .map((p) => COM_ACENTO[p] ?? p)
    .join(" ");
}

const CAMPOS_IDENTIFICACAO = ["numero", "placa", "nome", "titulo", "credor", "chave", "numero_termo", "email", "modulo", "ano"];

/** Como identificar o registro na lista: número, placa, nome… do próprio registro. */
export function identificacao(antes: Record<string, Valor> | null, depois: Record<string, Valor> | null): string | null {
  const r = depois ?? antes ?? {};
  for (const c of CAMPOS_IDENTIFICACAO) {
    const v = r[c];
    if (v !== null && v !== undefined && v !== "") return `${c === "numero" ? "nº " : ""}${textoDoValor(v, 60)}`;
  }
  return null;
}

export const ROTULO_ACAO: Record<string, string> = { INSERT: "Criou", UPDATE: "Alterou", DELETE: "Apagou" };

export const ROTULO_ORIGEM: Record<string, string> = {
  tela: "Pela tela",
  servidor: "Pelo sistema, em nome da pessoa",
  servidor_sem_autor: "Pelo sistema (sem pessoa)",
  agendador: "Rotina automática",
  sql: "Manutenção no banco",
};

/** Nome das tabelas para quem audita (as que não estão aqui aparecem com o nome técnico sem "_"). */
export const ROTULO_TABELA: Record<string, string> = {
  emendas: "Emenda",
  execucao: "Parceria e execução",
  andamentos: "Andamento",
  movimentos_financeiros: "Lançamento financeiro",
  documentos_drive: "Documento ligado",
  documentos_enviados: "Documento enviado",
  anotacoes: "Nota",
  anotacao_complementos: "Complemento de nota",
  anotacao_ciencias: "Ciência de nota",
  emenda_fases: "Fase da emenda",
  impedimentos: "Impedimento",
  impedimento_diligencias: "Diligência de impedimento",
  conciliacoes: "Conciliação",
  encerramentos: "Encerramento",
  acompanhamentos: "Prestação de contas",
  notas_fiscais: "Nota fiscal",
  pendencias_justificadas: "Justificativa de pendência",
  propostas: "Proposta de alteração",
  remanejamentos: "Remanejamento",
  permissoes: "Permissão",
  usuarios: "Usuário",
  masters: "Gestor master",
  beneficiarios: "Beneficiário",
  exercicios: "Exercício",
  normas: "Lei ou norma",
  norma_dispositivos: "Artigo de norma",
  entendimentos: "Entendimento",
  prazos: "Prazo do exercício",
  remessas: "Planilha do exercício",
  avaliacoes: "Avaliação técnica",
  vereadores: "Vereador",
  secretarias: "Secretaria",
  unidades_orcamentarias: "Unidade orçamentária",
  fluxo_fases: "Fase do catálogo",
  fluxo_etapas: "Etapa por modalidade",
  etapas: "Etapa",
  checklist_itens: "Item de checklist",
  emenda_checklist: "Checklist da emenda",
  pareceres_exequibilidade: "Parecer de exequibilidade",
  config_avisos: "Configuração de avisos",
  config_impedimentos: "Configuração de impedimentos",
  exclusoes_justificadas: "Exclusão justificada",
  importacoes: "Importação",
  acessos_modulo: "Acesso a módulo",
  permissoes_documentos: "Permissão de documentos",
  config_modulo: "Login direto",
  armazenamento_config: "Conexão do Drive",
  armazenamento_pastas: "Pasta do Drive",
  config_notificacoes: "Configuração de avisos",
  contratos_vigentes: "Contrato",
  contratos_aditivos: "Termo aditivo",
  modalidades: "Modalidade",
  fases_fluxo: "Fase do fluxo",
  campos_wizard: "Campo do cadastro",
  setores: "Setor",
  perfis_fluxo: "Fluxo",
  config_prazo: "Prazos",
  veiculos: "Veículo",
  manutencoes: "Manutenção",
  notas_combustivel: "NF de combustível",
  fornecedores: "Fornecedor",
  parametros: "Limites dos alertas",
  imoveis: "Imóvel",
  unidades: "Unidade de consumo",
  contas: "Conta de água/luz",
  entregas: "Entrega",
  imobiliarias: "Imobiliária",
};

export function nomeDaTabela(t: string): string {
  return ROTULO_TABELA[t] ?? nomeDoCampo(t);
}
