/**
 * Tipos do schema `emendas` (espelham supabase/migrations/20261021*).
 * Módulo Emendas Impositivas — roda dentro do Hub, mesmo projeto Supabase.
 */

/** Chave de uma fase (`emendas.etapas.chave`). As fixas são `indicada`, `empenhada`,
 * `liquidada`, `paga` e `concluida`; as demais são editáveis em Configurações → Fases. */
export type EtapaEmenda = string;

export type Modalidade = "repasse" | "direta";
/** Tipo de execução da emenda (controle do HTML de 2026): define fluxo de fases e checklist. */
export type TipoExecucao = "direta" | "osc" | "ente";
export type SituacaoFase = "pendente" | "em_andamento" | "concluida" | "nao_se_aplica";
export type EstadoChecklist = "conferido" | "presumido" | "pendente" | "nao_se_aplica";
export type DerivacaoFase = "loa" | "parecer" | "empenho" | "liquidacao" | "pagamento" | "termo" | "extrato";
export type SituacaoEmenda = "normal" | "impedida" | "cancelada";
export type PerfilEmendas = "gestor" | "admin_secretaria" | "operador" | "consulta";
/** `admin` = admin do Hub (não existe em `emendas.usuarios`). */
export type PerfilEfetivo = PerfilEmendas | "admin";
export type TipoMovimento = "empenho" | "liquidacao" | "pagamento" | "anulacao" | "arredondamento_empenho" | "arredondamento_pagamento";
export type TipoImpedimento = "tecnico" | "legal" | "recusa";
export type TipoDocumento =
  | "plano_trabalho"
  | "certidoes"
  | "termo"
  | "pedido"
  | "processo_compra"
  | "nota_empenho"
  | "nota_fiscal"
  | "comprovante_pagamento"
  | "prestacao_contas"
  | "relatorio_gestao"
  | "anuencia_sus"
  | "outro";

export type Exercicio = {
  ano: number;
  cota_por_vereador: number;
  percentual_saude_min: number;
  /** RCL do ano anterior ao envio da emenda (base do teto). */
  rcl: number | null;
  /** RCL realizada no exercício anterior ao da execução (base dos restos a pagar, LOM art. 98, § 15). */
  rcl_restos: number | null;
  percentual_rcl: number | null;
  /** Parecer jurídico ÚNICO do exercício (vale para todas as emendas): data, protocolo e documento no Drive. */
  parecer_juridico_data: string | null;
  parecer_juridico_protocolo: string | null;
  parecer_juridico_drive_id: string | null;
  parecer_juridico_nome: string | null;
  parecer_juridico_conta_email: string | null;
  parecer_juridico_em: string | null;
  parecer_juridico_por: string | null;
  /** Máximo (R$) que pode ficar em restos a pagar em 31/12; null = não informado. */
  restos_teto_valor: number | null;
  /** % da RCL que pode ficar em restos a pagar (ex.: 0,5). */
  restos_teto_pct: number | null;
  /** Valor aprovado na lei (opcional; sem ele vale a soma das emendas). */
  aprovado_loa_valor: number | null;
  situacao: "aberto" | "encerrado";
  criado_em: string;
  data_aprovacao_loa: string | null;
  numero_lei_loa: string | null;
  prazo_exequibilidade: string | null;
  municipio_nome: string | null;
  municipio_cnpj: string | null;
  unidade_parlamentar: string | null;
  secretaria_edita_lancamentos: boolean;
  /** Regras próprias do ano (ver `lib/emendas/ciclo/regras-ano.ts`); vazio = padrão da plataforma para o ano. */
  regras?: Record<string, unknown> | null;
  /** Publicação da LOA: dela correm os prazos de análise e de remanejamento. */
  loa_publicada_em?: string | null;
  /** Portal público: o exercício só aparece depois de publicado por um gestor. */
  portal_publicado_em: string | null;
  portal_publicado_por: string | null;
  portal_ciencia: Record<string, unknown> | null;
};

export type Vereador = {
  id: string;
  numero: number;
  nome: string;
  partido: string | null;
  ativo: boolean;
  criado_em: string;
  substitui_id: string | null;
  inicio_exercicio: string | null;
  fim_exercicio: string | null;
  motivo_saida: string | null;
  tratamento: "vereador" | "vereadora";
};

export type Secretaria = { id: string; nome: string; ordem: number; ativo: boolean };

export type UnidadeOrcamentaria = {
  id: string;
  codigo: string;
  nome: string;
  secretaria_id: string;
  ativo: boolean;
};

export type Beneficiario = {
  id: string;
  nome: string;
  cnpj: string | null;
  cpf: string | null;
  tipo: "entidade" | "orgao_publico" | "pessoa_fisica";
  /** Origem do beneficiário: sugere tipo de execução e instrumento da emenda. */
  categoria: "osc" | "saude_sus" | "consorcio" | "ente_publico" | "orgao_municipal" | "pessoa_fisica";
  endereco: string | null;
  email: string | null;
  telefone: string | null;
  representante: string | null;
  criado_em: string;
};

export type Emenda = {
  id: string;
  ano: number;
  numero: number;
  numero_vereador: number;
  vereador_id: string;
  objeto: string;
  descricao: string;
  valor: number;
  beneficiario_id: string | null;
  unidade_id: string;
  saude: boolean;
  funcional_programatica: string | null;
  natureza_despesa: string | null;
  dotacao_texto: string | null;
  ficha: string | null;
  modalidade: Modalidade;
  tipo_execucao: TipoExecucao | null;
  etapa: EtapaEmenda;
  situacao: SituacaoEmenda;
  etapa_atualizada_em: string;
  criado_em: string;
  criado_por: string | null;
  atualizado_em: string;
};

/** Linha de `emendas.v_emendas` — fonte única das telas. */
export type EmendaResumo = {
  id: string;
  ano: number;
  numero: number;
  numero_vereador: number;
  objeto: string;
  descricao: string;
  valor: number;
  saude: boolean;
  modalidade: Modalidade;
  tipo_execucao: TipoExecucao | null;
  etapa: EtapaEmenda;
  situacao: SituacaoEmenda;
  etapa_atualizada_em: string;
  criado_em: string;
  atualizado_em: string;
  funcional_programatica: string | null;
  natureza_despesa: string | null;
  dotacao_texto: string | null;
  ficha: string | null;
  vereador_id: string;
  vereador_numero: number;
  vereador_nome: string;
  beneficiario_id: string | null;
  beneficiario_nome: string | null;
  beneficiario_cnpj: string | null;
  /** Categoria do beneficiário (vem da view v_emendas). */
  beneficiario_categoria?: "osc" | "saude_sus" | "consorcio" | "ente_publico" | "orgao_municipal" | "pessoa_fisica" | null;
  unidade_id: string;
  unidade_codigo: string;
  unidade_nome: string;
  secretaria_id: string;
  secretaria_nome: string;
  empenhado: number;
  liquidado: number;
  pago: number;
  ultimo_pagamento: string | null;
  remanejada: boolean;
  impedimentos_abertos: number;
  /** Situação de encerramento (view v_emendas): cumprida, cumprida_economia, nao_cumprida, restos_a_pagar ou null. */
  situacao_encerramento?: string | null;
  /** Saldo sem empenhar registrado na conciliação (view v_emendas). */
  saldo_registrado?: number | null;
  /** Anulação do saldo do empenho solicitada (view v_emendas). */
  anulacao_solicitada?: boolean | null;
};

export type ExclusaoJustificada = {
  id: string;
  tipo: "lancamento" | "emenda" | "andamento";
  emenda_id: string;
  emenda_numero: number;
  ano: number;
  detalhe: Record<string, unknown>;
  justificativa: string;
  usuario_id: string;
  em: string;
};

export type Andamento = {
  id: string;
  emenda_id: string;
  etapa: EtapaEmenda;
  data: string;
  documento: string | null;
  observacao: string | null;
  usuario_id: string | null;
  usuario_nome: string | null;
  criado_em: string;
};

export type MovimentoFinanceiro = {
  id: string;
  emenda_id: string;
  tipo: TipoMovimento;
  numero: string | null;
  data: string | null;
  valor: number;
  observacao: string | null;
  usuario_id: string | null;
  criado_em: string;
  /** Só no empenho (execução direta): licitação, dispensa, inexigibilidade… (catálogo `tipos_compra`). */
  tipo_compra: string | null;
};

export type Impedimento = {
  id: string;
  emenda_id: string;
  tipo: TipoImpedimento;
  justificativa: string;
  data: string;
  resolvido_em: string | null;
  resolucao: string | null;
  usuario_id: string | null;
  criado_em: string;
  parecer_ano: number | null;
  parecer_secretaria_id: string | null;
  situacao: "em_regularizacao" | "regularizado" | "nao_regularizado";
  prazo_regularizacao: string | null;
  nao_regularizado_em: string | null;
  nao_regularizado_motivo: string | null;
  oficio_numero: number | null;
  oficio_ano: number | null;
  oficio_emitido_em: string | null;
  oficio_prazo_resposta: string | null;
  oficio_fundamento: string | null;
  oficio_enquadramento: string | null;
  oficio_vereadora: boolean;
  protocolo_camara: string | null;
  protocolo_camara_em: string | null;
};

export type DiligenciaImpedimento = {
  id: string;
  impedimento_id: string;
  data: string;
  descricao: string;
  usuario_id: string | null;
  criado_em: string;
};

export type ConfigImpedimentosRow = {
  id: number;
  prazo_tecnico: number | null;
  prazo_legal: number | null;
  prazo_recusa: number | null;
  prazo_resposta_vereador: number;
  setor_nome: string;
  cargo_signatario: string;
  fundamento: string | null;
  atualizado_em: string;
  atualizado_por: string | null;
};

export type Remanejamento = {
  id: string;
  emenda_id: string;
  data: string;
  ato: string | null;
  motivo: string | null;
  antes: Record<string, unknown>;
  depois: Record<string, unknown>;
  usuario_id: string | null;
  criado_em: string;
};

/** Dados de parceria/execução (1:1 com a emenda; `id` = id da emenda). */
export type ExecucaoEmenda = {
  id: string;
  numero_termo: string | null;
  /** Instrumento da parceria: termo de fomento/colaboração (MROSC) ou convênio (ex.: contrato de rateio). */
  instrumento: "termo_fomento" | "convenio";
  processo_licitatorio: string | null;
  processo_id: string | null;
  numero_contrato: string | null;
  data_envio_pagamento: string | null;
  vigencia_inicio: string | null;
  vigencia_fim: string | null;
  data_publicacao_extrato: string | null;
  /** Publicação do despacho saneador: regulariza o termo cujo extrato saiu depois do repasse (Lei 13.019, art. 38). */
  data_extrato_saneador: string | null;
  /** Quando o atesto de cumprimento foi gerado (execução direta); nulo = não gerado ou desfeito. */
  atesto_gerado_em: string | null;
  conta_bancaria: string | null;
  gestor_osc: string | null;
  gestor_pmc: string | null;
  observacao: string | null;
  atualizado_em: string;
  atualizado_por: string | null;
  /** IN TCE-MG 05/2025, art. 7º */
  localidade: string | null;
  inicio_previsto: string | null;
  termino_previsto: string | null;
  plano_metas: string | null;
  plano_outras_fontes: number | null;
  plano_despesa_corrente: number | null;
  plano_despesa_capital: number | null;
  anuencia_sus: "sim" | "nao" | "nao_se_aplica" | null;
  anuencia_sus_data: string | null;
  identificador_contabil: string | null;
  fonte_recurso: string | null;
};

export type DocumentoEmenda = {
  id: string;
  emenda_id: string;
  tipo: TipoDocumento;
  nome_arquivo: string;
  caminho: string;
  tamanho: number | null;
  competencia?: number | null;
  usuario_id: string | null;
  criado_em: string;
};

export type UsuarioEmendas = {
  id: string;
  perfil: PerfilEmendas;
  secretaria_id: string | null;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
};

export type RegistroAuditoria = {
  id: number;
  tabela: string;
  registro_id: string | null;
  acao: "INSERT" | "UPDATE" | "DELETE";
  usuario_id: string | null;
  em: string;
  antes: Record<string, unknown> | null;
  depois: Record<string, unknown> | null;
};

export type PermissaoSecretaria = {
  usuario_id: string;
  secretaria_id: string;
  pode_ver: boolean;
  pode_editar: boolean;
};

/** `emendas.etapas`: a fase em si (nome/cor/grupo), global aos dois fluxos. */
export type EtapaRegistro = { chave: string; nome: string; cor: string; grupo: 0 | 1 | 2 | 3; fixa: boolean };
/** `emendas.fluxo_etapas`: quais fases cada modalidade usa, em que ordem. */
export type FluxoEtapaRegistro = { modalidade: Modalidade; chave: string; ordem: number; ativa: boolean };

/** `emendas.fluxo_fases`: fases de cada tipo de execução (catálogo). */
export type FaseFluxo = {
  tipo: TipoExecucao;
  chave: string;
  nome: string;
  etapa: EtapaEmenda;
  referencia: string | null;
  derivacao: DerivacaoFase | null;
  ordem: number;
  ativa: boolean;
};
/** Situação de uma fase MANUAL de uma emenda (as derivadas não têm linha). */
export type FaseEmenda = {
  emenda_id: string;
  chave: string;
  situacao: SituacaoFase;
  data: string | null;
  documento: string | null;
  observacao: string | null;
  origem: string | null;
  atualizado_por: string | null;
  atualizado_em: string;
};
export type ItemChecklist = {
  tipo: TipoExecucao;
  chave: string;
  nome: string;
  referencia_legal: string | null;
  condicao: "saude" | "consorcio" | null;
  ordem: number;
  ativo: boolean;
};
export type ChecklistEmenda = {
  emenda_id: string;
  item_chave: string;
  estado: EstadoChecklist;
  documento_id: string | null;
  observacao: string | null;
  conferido_por: string | null;
  conferido_em: string | null;
};
export type ParecerExequibilidade = {
  ano: number;
  secretaria_id: string;
  data: string;
  protocolo: string | null;
  observacao: string | null;
  atualizado_por: string | null;
  atualizado_em: string;
};
export type PendenciaJustificada = {
  emenda_id: string;
  regra: string;
  assinatura: string;
  justificativa: string;
  por: string | null;
  em: string;
};

export type Importacao = {
  id: string;
  formato: string;
  arquivo_nome: string | null;
  sha256: string;
  criado_por: string | null;
  criado_em: string;
  resumo: Record<string, unknown> | null;
};
export type Proposta = {
  id: string;
  importacao_id: string | null;
  emenda_id: string;
  alvo: "execucao" | "emenda_fases" | "emenda_checklist" | "movimentos";
  chave: string | null;
  campo: string | null;
  valor_atual: unknown;
  valor_proposto: unknown;
  origem: "secretaria" | "importacao";
  status: "pendente" | "aprovada" | "rejeitada" | "conflito";
  autor: string | null;
  criado_em: string;
  decidido_por: string | null;
  decidido_em: string | null;
  motivo: string | null;
};

/** Link para um documento no Drive (`emendas.documentos_drive`); nenhum arquivo fica no banco. */
export type DocumentoDriveRow = {
  id: string;
  emenda_id: string;
  tipo: "termo" | "plano_trabalho" | "extrato" | "extrato_saneador" | "anuencia_sus" | "relatorio_gestao" | "jornal_edicao" | "convenio" | "nota_fiscal" | "atesto" | "prestacao_contas" | "habilitacao" | "impedimento" | "termo_aditivo" | "outro_publico" | "outro_interno" | "extratos_integrais";
  item_chave: string | null;
  titulo: string;
  drive_file_id: string;
  drive_versao: string | null;
  publico: boolean;
  /** true = cópia guardada na pasta Publicada criada pela plataforma; abre pelo app, não por link do Drive. */
  no_app: boolean;
  leitura_aviso: string | null;
  ficha: Record<string, unknown>;
  conferido_em: string | null;
  conferido_por: string | null;
  criado_em: string;
  atualizado_em: string;
  /** Data em que o documento foi feito (lida do próprio arquivo e confirmada por quem enviou), não a do envio. */
  data_documento: string | null;
  /** Versões: quando foi substituído por outro documento (vazio = vigente). */
  substituido_em: string | null;
  substituido_por: string | null;
  motivo_substituicao: string | null;
};

/** Documento enviado pela plataforma ao Drive (`emendas.documentos_enviados`); o arquivo fica no Drive, nunca no banco. */
export type DocumentoEnviadoRow = {
  id: string;
  emenda_id: string;
  tipo: DocumentoDriveRow["tipo"];
  nome: string;
  drive_file_id: string;
  pasta: "originais" | "internos" | "habilitacao";
  tamanho: number | null;
  status: "aguardando" | "aprovado" | "devolvido";
  enviado_por: string;
  enviado_em: string;
  decidido_por: string | null;
  decidido_em: string | null;
  motivo: string | null;
  /** Conta do Google onde o arquivo foi guardado. Diferente da conta conectada agora = arquivo na conta anterior. */
  conta_email: string | null;
  /** Cópia tratada (tarjada e comprimida) na pasta Publicada; o original segue em Originais. */
  publicado_drive_file_id: string | null;
  publicado_em: string | null;
  publicado_por: string | null;
  publicado_tamanho: number | null;
  tarjas: number | null;
  item_chave: string | null;
  /** Data em que o documento foi feito (lida do arquivo e confirmada por quem enviou). */
  data_documento: string | null;
};

// ------------------------------------------------------------------ ciclo do exercício (preparação do ano)

export type TipoNorma = "lom" | "ppa" | "ldo" | "loa" | "decreto" | "tce" | "mpc" | "federal" | "outra";
export type NormaRow = {
  id: string;
  ano: number;
  tipo: TipoNorma;
  titulo: string;
  numero: string | null;
  data: string | null;
  ementa: string | null;
  link: string | null;
  drive_file_id: string | null;
  arquivo_nome: string | null;
  conta_email: string | null;
  /** Data em que alguém conferiu os dispositivos contra o texto publicado; vazio = ainda a conferir. */
  conferida_em: string | null;
  conferida_por: string | null;
  criado_por: string | null;
  criado_em: string;
};
export type NormaDispositivoRow = { id: string; norma_id: string; referencia: string; texto: string; regras: string[]; ordem: number; criado_em: string };
export type EntendimentoRow = {
  id: string;
  ano: number;
  origem: "procuradoria" | "controle_interno" | "contabilidade" | "tce" | "outro";
  titulo: string;
  texto: string;
  efeito: "informativo" | "dispensa" | "gravidade";
  regra: string | null;
  escopo_tipo: TipoExecucao | null;
  gravidade: "alta" | "media" | "baixa" | null;
  documento_numero: string | null;
  documento_data: string | null;
  drive_file_id: string | null;
  arquivo_nome: string | null;
  conta_email: string | null;
  situacao: "rascunho" | "vigente" | "revogado";
  copiado_de: string | null;
  criado_por: string | null;
  criado_em: string;
};
export type AreaPrazo = "camara" | "secretarias" | "procuradoria" | "controle_interno" | "contabilidade" | "convenios" | "gabinete";
export type PrazoRow = {
  id: string;
  ano: number;
  chave: string | null;
  area: AreaPrazo;
  titulo: string;
  base_legal: string | null;
  inicio: string | null;
  fim: string;
  concluido_em: string | null;
  concluido_por: string | null;
  observacao: string | null;
  criado_em: string;
};
export type RemessaRow = {
  id: string;
  ano: number;
  origem: "camara" | "devolutiva";
  arquivo_nome: string;
  sha256: string;
  situacao: "vigente" | "substituida";
  total: number;
  quantidade: number;
  avisos: string[];
  documento: string | null;
  /** Só na devolutiva: a planilha da Câmara com que foi comparada. */
  camara_id: string | null;
  criado_por: string | null;
  criado_em: string;
};
export type RemessaLinhaRow = { id: string; remessa_id: string; numero: number; ordem: number; secretaria_id: string | null; dados: Record<string, unknown> };
export type AvaliacaoRow = {
  id: string;
  ano: number;
  /** A planilha da Câmara avaliada: trocou a planilha, a avaliação não vale mais. */
  remessa_id: string;
  numero: number;
  area: "secretarias" | "procuradoria" | "controle_interno" | "contabilidade";
  secretaria_id: string | null;
  resultado: "exequivel" | "ajuste" | "impedimento";
  texto: string | null;
  autor: string;
  avaliado_em: string;
};

type Tabela<Row, Obrigatorios extends keyof Row, Gerados extends keyof Row> = {
  Row: Row;
  Insert: Pick<Row, Obrigatorios> & Partial<Omit<Row, Obrigatorios | Gerados>>;
  Update: Partial<Omit<Row, Gerados>>;
  Relationships: [];
};

export type DatabaseEmendas = {
  emendas: {
    Tables: {
      exercicios: Tabela<Exercicio, "ano" | "cota_por_vereador", "criado_em">;
      normas: Tabela<NormaRow, "ano" | "tipo" | "titulo", "criado_em">;
      norma_dispositivos: Tabela<NormaDispositivoRow, "norma_id" | "referencia" | "texto", "id" | "criado_em">;
      entendimentos: Tabela<EntendimentoRow, "ano" | "origem" | "titulo" | "texto", "criado_em">;
      prazos: Tabela<PrazoRow, "ano" | "area" | "titulo" | "fim", "id" | "criado_em">;
      remessas: Tabela<RemessaRow, "ano" | "origem" | "arquivo_nome" | "sha256", "criado_em">;
      remessa_linhas: Tabela<RemessaLinhaRow, "remessa_id" | "numero" | "ordem" | "dados", "id">;
      avaliacoes: Tabela<AvaliacaoRow, "ano" | "remessa_id" | "numero" | "area" | "resultado" | "autor", "id" | "avaliado_em">;
      vereadores: Tabela<Vereador, "numero" | "nome", "id" | "criado_em">;
      secretarias: Tabela<Secretaria, "nome", "id">;
      unidades_orcamentarias: Tabela<UnidadeOrcamentaria, "codigo" | "nome" | "secretaria_id", "id">;
      beneficiarios: Tabela<Beneficiario, "nome", "id" | "criado_em">;
      emendas: Tabela<
        Emenda,
        "ano" | "numero" | "numero_vereador" | "vereador_id" | "objeto" | "descricao" | "valor" | "unidade_id" | "modalidade",
        "id" | "criado_em" | "atualizado_em" | "etapa_atualizada_em"
      >;
      andamentos: Tabela<Andamento, "emenda_id" | "etapa", "id" | "criado_em">;
      movimentos_financeiros: Tabela<MovimentoFinanceiro, "emenda_id" | "tipo" | "valor", "id" | "criado_em">;
      exclusoes_justificadas: Tabela<ExclusaoJustificada, "tipo" | "emenda_id" | "emenda_numero" | "ano" | "justificativa" | "detalhe" | "usuario_id", "id" | "em">;
      impedimentos: Tabela<Impedimento, "emenda_id" | "tipo" | "justificativa", "criado_em">;
      impedimento_diligencias: Tabela<DiligenciaImpedimento, "impedimento_id" | "descricao", "criado_em" | "id">;
      config_impedimentos: Tabela<ConfigImpedimentosRow, "id", never>;
      remanejamentos: Tabela<Remanejamento, "emenda_id" | "antes" | "depois", "id" | "criado_em">;
      execucao: Tabela<ExecucaoEmenda, "id", never>;
      conciliacoes: Tabela<ConciliacaoRow, "id", never>;
      encerramentos: Tabela<EncerramentoRow, "id" | "situacao", never>;
      acompanhamentos: Tabela<AcompanhamentoRow, "id", never>;
      config_avisos: Tabela<ConfigAvisosRow, "id", never>;
      pendencias_historico: Tabela<PendenciasHistoricoRow, "exercicio" | "data" | "total" | "alta" | "media" | "baixa" | "emendas_afetadas" | "emendas_total", "por_area" | "chaves" | "gravado_em">;
      notas_fiscais: Tabela<NotaFiscalRow, "id" | "emenda_id" | "numero" | "emissao" | "valor" | "fornecedor", never>;
      masters: Tabela<{ usuario_id: string; designado_por: string | null; designado_em: string }, "usuario_id", "designado_por" | "designado_em">;
      documentos: Tabela<DocumentoEmenda, "emenda_id" | "tipo" | "nome_arquivo" | "caminho", "id" | "criado_em">;
      usuarios: Tabela<UsuarioEmendas, "id" | "perfil", "criado_em">;
      permissoes: Tabela<PermissaoSecretaria, "usuario_id" | "secretaria_id", never>;
      auditoria: Tabela<RegistroAuditoria, "tabela" | "acao", "id" | "em">;
      etapas: Tabela<EtapaRegistro, "chave" | "nome" | "cor" | "grupo", never>;
      fluxo_etapas: Tabela<FluxoEtapaRegistro, "modalidade" | "chave" | "ordem", never>;
      fluxo_fases: Tabela<FaseFluxo, "tipo" | "chave" | "nome" | "etapa" | "ordem", never>;
      tipos_compra: Tabela<{ chave: string; nome: string; grupo: "licitacao" | "direta" | "outro" | "pendente"; fundamento: string | null; ordem: number; ativo: boolean }, "chave" | "nome" | "grupo", never>;
      emenda_fases: Tabela<FaseEmenda, "emenda_id" | "chave", never>;
      checklist_itens: Tabela<ItemChecklist, "tipo" | "chave" | "nome" | "ordem", never>;
      emenda_checklist: Tabela<ChecklistEmenda, "emenda_id" | "item_chave", never>;
      pareceres_exequibilidade: Tabela<ParecerExequibilidade, "ano" | "secretaria_id" | "data", never>;
      importacoes: Tabela<Importacao, "formato" | "sha256", "id" | "criado_em">;
      propostas: Tabela<Proposta, "emenda_id" | "alvo" | "valor_proposto", "id" | "criado_em">;
      pendencias_justificadas: Tabela<PendenciaJustificada, "emenda_id" | "regra" | "assinatura" | "justificativa", never>;
      documentos_drive: Tabela<DocumentoDriveRow, "emenda_id" | "tipo" | "titulo" | "drive_file_id", "id" | "criado_em" | "atualizado_em">;
      documentos_enviados: Tabela<DocumentoEnviadoRow, "emenda_id" | "tipo" | "nome" | "drive_file_id" | "pasta", "id" | "enviado_em">;
      anotacoes: Tabela<AnotacaoRow, "autor_id" | "autor_nome" | "texto" | "visibilidade", "id" | "criada_em" | "concluida_por">;
      anotacao_complementos: Tabela<AnotacaoComplementoRow, "anotacao_id" | "autor_id" | "autor_nome" | "texto", "id" | "criado_em">;
      anotacao_leituras: Tabela<AnotacaoLeituraRow, "complemento_id" | "usuario_id", "em">;
      anotacao_ciencias: Tabela<AnotacaoCienciaRow, "anotacao_id" | "usuario_id" | "usuario_nome", "id" | "em">;
      preferencias_exportacao: Tabela<PreferenciaExportacaoRow, "usuario_id", never>;
    };
    Views: {
      v_emendas: { Row: EmendaResumo; Relationships: [] };
    };
    Functions: {
      meu_perfil: { Args: Record<string, never>; Returns: PerfilEfetivo | null };
      eh_gestor: { Args: Record<string, never>; Returns: boolean };
      minha_secretaria: { Args: Record<string, never>; Returns: string | null };
      pode_editar_secretaria: { Args: { p_secretaria: string }; Returns: boolean };
      pode_editar_emenda: { Args: { p_emenda: string }; Returns: boolean };
      registrar_andamento: {
        Args: {
          p_emenda: string;
          p_etapa: EtapaEmenda;
          p_data: string;
          p_documento?: string | null;
          p_observacao?: string | null;
          p_valor?: number | null;
        };
        Returns: string;
      };
      remanejar: {
        Args: { p_emenda: string; p_novo: Record<string, unknown>; p_ato?: string | null; p_motivo?: string | null };
        Returns: string;
      };
      definir_acesso: {
        Args: {
          p_usuario: string;
          p_perfil: PerfilEmendas;
          p_secretaria: string | null;
          p_permissoes: { secretaria_id: string; ver: boolean; editar: boolean }[];
          p_ativo?: boolean;
        };
        Returns: undefined;
      };
      salvar_fluxo: {
        Args: { p_modalidade: Modalidade; p_itens: { chave: string | null; nome: string; cor: string; ativa: boolean; remover?: boolean }[] };
        Returns: undefined;
      };
      importar: {
        Args: { p_ano: number; p_emendas: unknown[] };
        Returns: { criadas: number; ignoradas: number; remanejamentos: number; movimentos: number };
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

/** Conciliação com o IPM (`emendas.conciliacoes`): saldo não executado, anulação do saldo do empenho e fonte do excesso. */
export type ConciliacaoRow = {
  id: string;
  saldo_registrado_em: string | null;
  saldo_valor: number | string | null;
  saldo_observacao: string | null;
  anulacao_solicitada_em: string | null;
  anulacao_documento: string | null;
  anulacao_valor: number | string | null;
  excesso_valor: number | string | null;
  excesso_fonte: string | null;
  excesso_documento: string | null;
  conciliado_ipm_em: string | null;
  observacao: string | null;
  atualizado_em: string;
  atualizado_por: string | null;
};

/** Situação de encerramento da emenda (`emendas.encerramentos`): cumprida, cumprida com economia, não cumprida ou restos a pagar. */
export type EncerramentoRow = {
  id: string;
  situacao: "cumprida" | "cumprida_economia" | "nao_cumprida" | "restos_a_pagar";
  definida_em: string;
  observacao: string | null;
  devolucao_valor: number | string | null;
  devolucao_data: string | null;
  devolucao_documento: string | null;
  definida_por: string | null;
  atualizado_em: string;
};

/** Situação da prestação de contas de um repasse (`emendas.acompanhamentos`): só existe depois que o repasse é encerrado. */
export type AcompanhamentoRow = {
  id: string;
  prestacao_situacao: "pendente" | "entregue" | "em_analise" | "aprovada" | "rejeitada";
  prestacao_entregue_em: string | null;
  prestacao_decisao_em: string | null;
  prestacao_observacao: string | null;
  definida_por: string | null;
  atualizado_em: string;
  /** Conta em banco não oficial com repasse já pago: prestação de contas reforçada (sem termo novo). */
  conta_irregular_em: string | null;
  conta_irregular_por: string | null;
  conta_irregular_motivo: string | null;
  conta_irregular_conta: string | null;
  conta_irregular_valor: number | null;
  conta_irregular_referencia: string | null;
  /** Glosa da prestação de contas (valor sem nexo comprovado) e a data em que foi devolvido ao erário. */
  valor_glosado: number | null;
  glosa_observacao: string | null;
  glosa_devolvida_em: string | null;
};

/** Notas e avisos (`emendas.anotacoes`): post-its com complementos e ciência. */
export type AnotacaoRow = {
  id: string;
  autor_id: string;
  autor_nome: string;
  emenda_id: string | null;
  /** Até 2 emendas além da principal (a nota vale para até 3). */
  emendas_extras: string[];
  texto: string;
  cor: "amarelo" | "azul" | "rosa" | "verde" | "lilas" | "laranja";
  visibilidade: "eu" | "gestores" | "todos";
  fixada: boolean;
  aviso_entrada: boolean;
  validade: string | null;
  criada_em: string;
  concluida_em: string | null;
  concluida_por: string | null;
  concluida_por_nome: string | null;
};
export type AnotacaoComplementoRow = { id: string; anotacao_id: string; autor_id: string; autor_nome: string; texto: string; criado_em: string };
export type PreferenciaExportacaoRow = { usuario_id: string; config: unknown };
export type AnotacaoLeituraRow = { complemento_id: string; usuario_id: string; em: string };
export type AnotacaoCienciaRow = { id: string; anotacao_id: string; usuario_id: string; usuario_nome: string; em: string };

/** Dados conferidos de uma nota fiscal ligada à emenda (`emendas.notas_fiscais`): o atesto lê daqui. */
export type NotaFiscalRow = {
  id: string;
  emenda_id: string;
  numero: string;
  emissao: string;
  valor: number | string;
  fornecedor: string;
  cnpj: string | null;
  conferida_por: string | null;
  conferida_em: string;
};

/** Aviso antecipado dos prazos das parcerias (`emendas.config_avisos`, uma linha só). */
export type ConfigAvisosRow = {
  id: number;
  dias_antecedencia: number;
  avisar_inicio: boolean;
  avisar_prestacao: boolean;
  atualizado_em: string;
  atualizado_por: string | null;
};

/** Retrato diário das pendências do exercício (`emendas.pendencias_historico`). */
export type PendenciasHistoricoRow = {
  exercicio: number;
  data: string;
  total: number;
  alta: number;
  media: number;
  baixa: number;
  emendas_afetadas: number;
  emendas_total: number;
  por_area: Record<string, number>;
  chaves: string[];
  gravado_em: string;
};
