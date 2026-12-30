import type { TipoNorma } from "@/types/emendas";

/**
 * Normas de partida para um exercício. Os textos são RESUMOS (os mesmos de `base-legal.ts`, conferidos na LOM, na IN do TCE-MG e na
 * Recomendação do MPC-MG em 07/12/2026) e entram marcados como "a conferir": quem publica a base é o jurídico do Município.
 * Os da LDO vêm de pareceres da Procuradoria de 2026 que a citam, não da leitura da própria lei.
 *
 * É o único ponto da preparação que cita normas de UM município: outra prefeitura troca este arquivo e cadastra as suas na tela.
 */
export type NormaReferencia = {
  tipo: TipoNorma;
  titulo: string;
  numero: string | null;
  data: string | null;
  ementa: string | null;
  dispositivos: { referencia: string; texto: string; regras: string[] }[];
};

const IMPEDIMENTOS = ["impedimento", "impedimento_regularizacao", "impedimento_oficio", "impedimento_vereador"];

export function normasDeReferencia(ano: number): NormaReferencia[] {
  const de2026 = ano === 2026;
  return [
    {
      tipo: "lom",
      titulo: "Lei Orgânica do Município",
      numero: null,
      data: null,
      ementa: "Emendas impositivas: art. 98, §§ 9º a 16, e arts. 210 e 211.",
      dispositivos: [
        { referencia: "Art. 98, §§ 9º e 10", texto: "Define o limite das emendas individuais sobre a receita corrente líquida e destina metade à saúde, vedado o uso para pessoal e encargos.", regras: ["pessoal_na_saude", "saude_fora_do_fundo"] },
        { referencia: "Art. 98, §§ 11 e 12", texto: "A execução orçamentária e financeira é obrigatória e equitativa, sem distinção de autoria.", regras: ["sem_empenho", "empenho_parcial", "nao_iniciada"] },
        { referencia: "Art. 98, §§ 13 e 14", texto: "A execução deixa de ser obrigatória quando há impedimento de ordem técnica, comunicado formalmente e no prazo.", regras: IMPEDIMENTOS },
        { referencia: "Art. 98, § 15", texto: "Os restos a pagar contam para a execução financeira até 0,5% da receita corrente líquida realizada no exercício anterior.", regras: ["saldo_nao_executado"] },
        { referencia: "Art. 211, § 1º, I a XIV", texto: "Relaciona os casos de impedimento técnico, incluído o de prazo de superação que inviabilize o empenho ou o pagamento no exercício.", regras: ["impedimento", "ente_publico_como_osc", "objeto_sem_finalidade", "obra"] },
        { referencia: "Art. 211, § 2º", texto: "O impedimento é apurado pelos gestores responsáveis pela execução.", regras: ["exequibilidade_vencida", "impedimento"] },
      ],
    },
    { tipo: "ppa", titulo: "Plano Plurianual", numero: null, data: null, ementa: "Confira se o programa e a ação da emenda estão previstos no PPA do período.", dispositivos: [] },
    {
      tipo: "ldo",
      titulo: `Lei de Diretrizes Orçamentárias de ${ano}`,
      numero: de2026 ? "Lei 5.138/2025" : null,
      data: null,
      ementa: "Cronograma da análise, comunicação dos impedimentos e remanejamento.",
      dispositivos: de2026
        ? [
            { referencia: "Art. 33", texto: "Transferência a outros entes da Federação depende das condições do art. 25 da Lei de Responsabilidade Fiscal.", regras: ["ente_publico_como_osc", "instrumento_incompativel"] },
            { referencia: "Art. 35", texto: "Repasse a outro ente exige plano de trabalho e convênio.", regras: ["ente_publico_como_osc", "instrumento_incompativel"] },
            { referencia: "Art. 48, §§ 1º e 2º", texto: "Não é obrigatória a execução com impedimento técnico não afastado; o § 2º diz o que é impedimento, incluído o insuperável ou com prazo que inviabilize a execução no exercício.", regras: IMPEDIMENTOS },
            { referencia: "Art. 48, § 3º", texto: "Falta de pessoal ou de estrutura da Prefeitura não é impedimento.", regras: ["impedimento"] },
            { referencia: "Art. 49, § 2º", texto: "O saldo que não for usado pode ser fonte de créditos adicionais.", regras: ["saldo_nao_executado"] },
            { referencia: "Art. 49, § 3º", texto: "Contado da publicação da LOA: 60 dias para o Executivo comunicar os impedimentos e 30 dias para a indicação dos remanejamentos. Depois do consolidado não se altera beneficiário, objeto nem valor.", regras: ["exequibilidade_vencida", "impedimento_vereador", "impedimento_oficio"] },
          ]
        : [],
    },
    { tipo: "loa", titulo: `Lei Orçamentária Anual de ${ano}`, numero: de2026 ? "Lei 5.165/2025" : null, data: de2026 ? "2025-12-23" : null, ementa: "Aprova as emendas e abre a contagem dos prazos.", dispositivos: [] },
    {
      tipo: "tce",
      titulo: "Instrução Normativa do TCE-MG sobre emendas",
      numero: "IN 05/2025",
      data: null,
      ementa: "Transparência e rastreabilidade das emendas parlamentares.",
      dispositivos: [
        { referencia: "Art. 5º", texto: "Cada despesa deve poder ser ligada à emenda que a originou, por fonte de recurso ou identificador próprio.", regras: ["publicidade_incompleta"] },
        { referencia: "Art. 6º", texto: "O recurso transferido fica em conta específica, em instituição financeira oficial onde houver.", regras: ["sem_conta", "conta_repetida", "conta_banco_nao_oficial"] },
        { referencia: "Art. 7º, I a XVII, e § 2º", texto: "Os dados de cada emenda são divulgados em meio digital de acesso público antes da execução.", regras: ["publicidade_incompleta"] },
        { referencia: "Art. 7º, X e § 1º", texto: "O relatório de gestão é divulgado até 30 de junho do ano seguinte ao recebimento e atualizado todo ano até o relatório final.", regras: ["relatorio_gestao"] },
      ],
    },
    { tipo: "mpc", titulo: "Recomendação do Ministério Público de Contas de Minas Gerais", numero: "01/2025", data: null, ementa: null, dispositivos: [{ referencia: "Art. 2º", texto: "Plano de trabalho prévio e aprovação das emendas de saúde pelas instâncias do SUS.", regras: ["publicidade_incompleta"] }] },
    {
      tipo: "federal",
      titulo: "Normas gerais de finanças, parcerias e contratações",
      numero: "Leis 4.320/1964, 13.019/2014 e 14.133/2021",
      data: null,
      ementa: null,
      dispositivos: [
        { referencia: "Lei 4.320, arts. 58 a 65", texto: "Empenho prévio, liquidação e pagamento, nesta ordem; o empenho não passa do crédito concedido.", regras: ["empenho_maior", "pago_maior", "pago_antes_empenho", "pago_sem_empenho", "anular_saldo_empenho", "excesso_sem_fonte"] },
        { referencia: "Lei 13.019, art. 38", texto: "O extrato da parceria é publicado como condição de eficácia.", regras: ["termo_sem_extrato", "data_fora_de_ordem", "pagamento_antes_termo"] },
        { referencia: "Lei 13.019, arts. 51 e 69", texto: "Conta específica para a parceria e prestação de contas depois do fim da vigência.", regras: ["sem_conta", "vigencia", "conta_irregular_extratos", "glosa_a_devolver"] },
        { referencia: "Lei 14.133, arts. 72 e 94", texto: "A contratação direta é instruída em processo próprio e divulgada no PNCP.", regras: ["empenho_sem_tipo_compra", "compra_direta_a_confirmar"] },
      ],
    },
  ];
}

/**
 * Entendimentos que costumam faltar por escrito na virada do ano. Entram como RASCUNHO, sem efeito nenhum, para a Procuradoria e o
 * Controle Interno ajustarem ou apagarem.
 */
export const RASCUNHOS_DE_ENTENDIMENTO: { origem: "procuradoria" | "controle_interno"; titulo: string; texto: string; regra: string | null }[] = [
  { origem: "controle_interno", titulo: "Emenda que só reforça uma dotação", texto: "Como tratar a emenda cujo objeto é apenas reforçar dotação, sem dizer o que será feito. Definir quando ela pode ser executada (por exemplo, se a despesa já está prevista no plano) e quando deve voltar à Câmara.", regra: "objeto_sem_finalidade" },
  { origem: "controle_interno", titulo: "Cumprimento pelo valor da emenda", texto: "Quando o objeto pode ser dividido, definir se a emenda é cumprida comprando até o limite do valor. Quando não pode e o valor não basta, definir se é impedimento técnico já na análise.", regra: "obra" },
  { origem: "procuradoria", titulo: "Quando os prazos começam se a LOA atrasar", texto: "Definir se os prazos de análise e de remanejamento contam só da publicação da LOA quando ela não estiver em vigor em 1º de janeiro, e o que pode ser executado até lá.", regra: "exequibilidade_vencida" },
  { origem: "procuradoria", titulo: "Repasse a órgão público de outra esfera", texto: "Definir o instrumento e as condições para emenda destinada a órgão estadual ou federal, que não recebe por termo de fomento.", regra: "ente_publico_como_osc" },
];
