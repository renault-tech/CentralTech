/**
 * Fundamentos legais citados nas telas do módulo Emendas. Um lugar só, para a redação ficar
 * igual em toda parte e ser revisada por quem entende (jurídico/controle interno).
 *
 * A execução impositiva das emendas de VEREADORES é regida pela Lei Orgânica do Município (art. 98, §§ 9º a 16,
 * e arts. 210 e 211, texto atualizado em 06/07/2026); as regras da CF (art. 166) valem por simetria. Citações da
 * LOM, da IN TCE-MG 05/2025 e da Recomendação MPC-MG 01/2025 conferidas contra o texto das normas em 07/12/2026.
 * A LDO 2026 (Lei 5.138/2025) e o Decreto 6.206/2026 NÃO foram conferidos: citar só depois de lê-los.
 */
export type BaseLegal = { citacao: string; resumo: string };

export const BASES: Record<string, BaseLegal> = {
  impedimento: {
    citacao: "Lei Orgânica de Cataguases, art. 98, §§ 13 e 14, e art. 211, §§ 1º e 2º; CF, art. 166, §§ 13 e 14 (por simetria)",
    resumo:
      "A execução é obrigatória, salvo impedimento de ordem técnica insuperável (rol do art. 211, § 1º, I a XIV da LOM), apurado pelos gestores da execução e comunicado formalmente pelo Executivo. Impedimento cujo prazo de superação inviabilize o empenho ou o pagamento no exercício também conta (inciso XIV).",
  },
  execucao_obrigatoria: {
    citacao: "Lei Orgânica de Cataguases, art. 98, §§ 9º, 11, 12 e 15; CF, art. 166, §§ 9º a 11 (por simetria)",
    resumo: "A execução orçamentária e financeira é obrigatória e equitativa (igualitária e impessoal, sem distinção de autoria). Restos a pagar contam para a execução financeira até 0,5% da receita corrente líquida (art. 98, § 15).",
  },
  saude: {
    citacao: "Lei Orgânica de Cataguases, art. 98, §§ 9º e 10; CF, art. 166, §§ 9º e 9º-A (ADIs 6670 e 7493, STF); IN TCE-MG 05/2025, art. 8º, X",
    resumo: "Metade do limite das emendas individuais é destinada a ações e serviços públicos de saúde, computada no mínimo constitucional, sendo vedada a destinação a pagamento de pessoal ou encargos sociais (art. 98, § 10).",
  },
  exequibilidade: {
    citacao: "Lei Orgânica de Cataguases, art. 98, § 14, e art. 211, § 2º; CF, art. 166, §§ 13 e 14 (por simetria)",
    resumo: "As secretarias analisam, no cronograma fixado pela LDO, se cada emenda é tecnicamente exequível; o impedimento é apurado pelo gestor da execução e comunicado formalmente.",
  },
  empenho: {
    citacao: "Lei 4.320/1964, arts. 58 a 60",
    resumo: "O empenho cria a obrigação de pagamento e não pode exceder o crédito orçamentário concedido (art. 59).",
  },
  contratacao_direta: {
    citacao: "Lei 14.133/2021, arts. 72 e 94",
    resumo: "A contratação direta (dispensa ou inexigibilidade) é instruída em processo próprio, e o ato de autorização ou o extrato é divulgado em site oficial e no PNCP (condição de eficácia do contrato).",
  },
  ordem_da_despesa: {
    citacao: "Lei 4.320/1964, art. 60 (vedada despesa sem prévio empenho) e arts. 62 e 63",
    resumo: "Nenhuma despesa é realizada sem prévio empenho, e o pagamento só ocorre depois da liquidação regular.",
  },
  liquidacao: {
    citacao: "Lei 4.320/1964, arts. 62 e 63",
    resumo: "A liquidação verifica o direito do credor com base nos documentos que comprovam a entrega do bem ou serviço.",
  },
  pagamento: {
    citacao: "Lei 4.320/1964, arts. 62 a 65; Lei 14.133/2021, art. 141",
    resumo: "O pagamento só ocorre depois da liquidação regular e, nas compras públicas, segue a ordem cronológica das exigibilidades.",
  },
  dfd_etp_tr: {
    citacao: "Lei 14.133/2021, arts. 12, VII; 18 e 40",
    resumo: "A fase preparatória reúne o documento de formalização da demanda, o estudo técnico preliminar e o termo de referência.",
  },
  pesquisa_precos: {
    citacao: "Lei 14.133/2021, art. 23",
    resumo: "O valor estimado da contratação decorre de pesquisa de preços em fontes diversas e compatíveis com o mercado.",
  },
  termo_extrato: {
    citacao: "Lei 13.019/2014, art. 38",
    resumo: "O extrato do termo de fomento ou de colaboração deve ser publicado em meio oficial como condição de eficácia.",
  },
  publicidade: {
    citacao: "IN TCE-MG 05/2025, art. 7º e § 2º; Recomendação MPC-MG 01/2025",
    resumo: "Os 17 elementos do art. 7º devem ser divulgados em meio digital de acesso público ANTES da execução orçamentária e financeira da emenda.",
  },
  plano_publico: {
    citacao: "IN TCE-MG 05/2025, art. 7º, IX; ADPF 854 (STF)",
    resumo: "O Plano de Trabalho (objeto, finalidade, metas, estimativa de recursos, classificação corrente/capital, prazo e cronograma) deve ser divulgado antes do recebimento dos recursos.",
  },
  relatorio_gestao: {
    citacao: "IN TCE-MG 05/2025, art. 7º, X e § 1º",
    resumo: "O relatório de gestão dos recursos é divulgado até 30 de junho do ano seguinte ao recebimento e atualizado a cada 30 de junho, até o relatório final.",
  },
  anuencia_sus: {
    citacao: "IN TCE-MG 05/2025, art. 7º, XVII; Recomendação MPC-MG 01/2025, art. 2º, § 3º",
    resumo: "Emendas de saúde devem informar se houve anuência prévia do gestor do SUS e ser aprovadas pelas instâncias de governança do SUS.",
  },
  contabil: {
    citacao: "IN TCE-MG 05/2025, arts. 4º e 5º; Portaria STN/MF 1.307/2024",
    resumo: "Cada despesa deve poder ser ligada à emenda que a originou, por fonte de recurso, código ou identificador único no plano de contas.",
  },
  conta_parceria: {
    citacao: "Lei 13.019/2014, art. 51; IN TCE-MG 05/2025, art. 6º",
    resumo: "Os recursos da parceria ficam em conta bancária específica, aberta para essa finalidade, e não se misturam com outros.",
  },
  prestacao_contas: {
    citacao: "Lei 13.019/2014, art. 69",
    resumo: "A entidade presta contas ao fim da vigência, no prazo definido no termo (até 90 dias, conforme o termo).",
  },
  instrumento_parceria: {
    citacao: "Lei 13.019/2014, art. 2º, I; Lei 11.107/2005, art. 8º",
    resumo: "O termo de fomento e o de colaboração são para organização da sociedade civil (MROSC). Consórcio público e outros entes se relacionam com o Município por convênio ou contrato de rateio.",
  },
  convenio_publicacao: {
    citacao: "IN TCE-MG 05/2025, art. 7º, VIII",
    resumo: "O convênio (contrato de rateio) é um instrumento que deve ser divulgado com o número e o processo administrativo; não se aplica o extrato do termo de fomento (Lei 13.019/2014, art. 38).",
  },
  convenio_conta: {
    citacao: "IN TCE-MG 05/2025, art. 6º",
    resumo: "Conta específica para a transferência, em instituição financeira oficial onde houver. A regra de conta isenta de tarifa da Lei 13.019/2014 (art. 51) é do MROSC e não se aplica ao convênio.",
  },
  convenio_vigencia: {
    citacao: "Lei 11.107/2005, art. 8º, § 1º",
    resumo: "O contrato de rateio é formalizado a cada exercício financeiro e não vai além da vigência das dotações que o suportam; não se aplica a prestação de contas em 90 dias da Lei 13.019/2014 (art. 69).",
  },
  natureza_despesa: {
    citacao: "Portaria Interministerial STN/SOF nº 163/2001",
    resumo: "O 3º grupo da natureza da despesa distingue transferência a entidade sem fins lucrativos (50) de aplicação direta (90).",
  },
  conciliacao: {
    citacao: "Lei 4.320/1964, arts. 58 a 60; orientação do Controle Interno (CGM, 17/11/2026)",
    resumo:
      "O valor contábil (empenhado e pago) fica exato, sem arredondamento. Executado menor que a emenda: registrar o saldo não executado e anular o saldo do empenho. Maior: registrar a fonte de recurso que cobriu o excesso.",
  },
  portal: {
    citacao: "Lei 12.527/2011 (LAI), arts. 8º e 9º; LC 101/2000 (LRF), art. 48-A; IN TCE-MG 05/2025",
    resumo: "Transparência ativa: a execução das emendas é divulgada em meio eletrônico, sem exigir cadastro, em formatos abertos.",
  },
  lgpd: {
    citacao: "Lei 13.709/2018 (LGPD)",
    resumo: "O portal não mostra CPF, dados de dirigentes nem a conta bancária completa (só os 4 últimos dígitos).",
  },
};

/** Fundamento de cada regra de pendência (chave = início de `regra`, sem o que vem depois de ":"). */
export const BASE_DA_PENDENCIA: Record<string, keyof typeof BASES> = {
  impedimento: "impedimento",
  impedimento_regularizacao: "impedimento",
  impedimento_oficio: "impedimento",
  impedimento_vereador: "impedimento",
  empenho_maior: "empenho",
  empenho_sem_tipo_compra: "contratacao_direta",
  compra_direta_a_confirmar: "contratacao_direta",
  pago_antes_empenho: "ordem_da_despesa",
  pagamento_antes_termo: "termo_extrato",
  cadastro_diverge_termo: "termo_extrato",
  pago_maior: "pagamento",
  tipo_incoerente: "natureza_despesa",
  instrumento_incompativel: "instrumento_parceria",
  termo_sem_extrato: "termo_extrato",
  sem_conta: "conta_parceria",
  vigencia: "prestacao_contas",
  nao_iniciada: "execucao_obrigatoria",
  publicidade_incompleta: "publicidade",
  conta_repetida: "conta_parceria",
  conta_banco_nao_oficial: "conta_parceria",
  relatorio_gestao: "relatorio_gestao",
  exequibilidade_vencida: "exequibilidade",
  saldo_nao_executado: "conciliacao",
  anular_saldo_empenho: "conciliacao",
  excesso_sem_fonte: "conciliacao",
};

/** Regras cujo fundamento muda quando o instrumento é convênio (contrato de rateio) e não termo de fomento do MROSC. */
const BASE_DA_PENDENCIA_CONVENIO: Record<string, keyof typeof BASES> = {
  termo_sem_extrato: "convenio_publicacao",
  sem_conta: "convenio_conta",
  conta_repetida: "convenio_conta",
  conta_banco_nao_oficial: "convenio_conta",
  vigencia: "convenio_vigencia",
};

export function baseDaPendencia(regra: string, instrumento?: "termo_fomento" | "convenio" | null): string | undefined {
  const k = regra.split(":")[0];
  const chave = (instrumento === "convenio" ? BASE_DA_PENDENCIA_CONVENIO[k] : undefined) ?? BASE_DA_PENDENCIA[k];
  return chave ? BASES[chave].citacao : undefined;
}

/** Citação curta para chip: só a 1ª norma, até o artigo ("LOM, art. 98"). O texto completo fica para o hover. */
export function baseCurta(base: string): string {
  const primeira = base.split(";")[0].trim();
  const m = primeira.match(/^(.*?art\.\s*\d+[ºo°]?(?:-[A-Z])?)/i);
  const curta = (m ? m[1] : primeira).replace(/Lei Orgânica de Cataguases/gi, "LOM").replace(/Lei Orgânica do Município/gi, "LOM").replace(/Recomendação MPC-MG/gi, "Rec. MPC-MG");
  return curta.length > 34 ? `${curta.slice(0, 33)}…` : curta;
}
