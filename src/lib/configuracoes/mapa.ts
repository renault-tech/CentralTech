import {
  Bell,
  BookOpen,
  Building,
  Building2,
  CalendarRange,
  FileSpreadsheet,
  FileWarning,
  FolderOpen,
  Gauge,
  GitBranch,
  History,
  Inbox,
  Landmark,
  ListChecks,
  Scale,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";

/**
 * Mapa das Configurações de cada área: UMA lista por módulo, agrupada por seção. O menu lateral e o índice de
 * cartões leem daqui, então tela nova de configuração = uma entrada aqui (e a página).
 */
export type ItemConfiguracao = { href: string; titulo: string; descricao: string; Icone: LucideIcon; cor: string };
export type GrupoConfiguracao = { titulo: string; itens: ItemConfiguracao[] };
export type AreaConfiguracao = "central" | "emendas" | "frotas" | "imoveis";

export const MAPA_CONFIGURACOES: Record<AreaConfiguracao, { titulo: string; raiz: string; grupos: GrupoConfiguracao[] }> = {
  central: {
    titulo: "Configurações",
    raiz: "/configuracoes",
    grupos: [
      {
        titulo: "Acesso",
        itens: [
          { href: "/configuracoes/solicitacoes", titulo: "Solicitações de acesso", descricao: "Pedidos de acesso: aprovar por módulo ou recusar.", Icone: Inbox, cor: "#2563A8" },
          { href: "/configuracoes/usuarios", titulo: "Usuários e acessos", descricao: "Contas, módulos de cada pessoa, administradores e links de primeiro acesso.", Icone: Users, cor: "#639922" },
          { href: "/configuracoes/login-direto", titulo: "Login direto por aplicativo", descricao: "Quanto cada app já migrou para a Central e o bloqueio do login próprio.", Icone: ShieldAlert, cor: "#D98614" },
        ],
      },
      {
        titulo: "Integrações",
        itens: [
          { href: "/configuracoes/documentos", titulo: "Documentos (Google Drive)", descricao: "Conta conectada, pastas por módulo e quem envia ou analisa documentos.", Icone: FolderOpen, cor: "#6B4FBB" },
        ],
      },
      {
        titulo: "Auditoria",
        itens: [
          { href: "/configuracoes/auditoria", titulo: "Histórico de alterações", descricao: "Quem alterou o quê e quando, em todos os módulos.", Icone: History, cor: "#0C1D33" },
        ],
      },
    ],
  },
  emendas: {
    titulo: "Configurações de Emendas",
    raiz: "/emendas/configuracoes",
    grupos: [
      {
        titulo: "Exercício e regras",
        itens: [
          { href: "/emendas/configuracoes/exercicio", titulo: "Exercício", descricao: "Abrir e encerrar o ano, cota por vereador, limites legais, regras do ano e dados de publicação.", Icone: CalendarRange, cor: "#6B4FBB" },
          { href: "/emendas/configuracoes/leis", titulo: "Leis e normas", descricao: "LOA, LDO, PPA, Lei Orgânica e outras, por exercício, ligadas às cobranças da plataforma.", Icone: BookOpen, cor: "#2563A8" },
          { href: "/emendas/configuracoes/entendimentos", titulo: "Entendimentos", descricao: "Orientações da Procuradoria e do Controle Interno, com o parecer anexado e o efeito em cada cobrança.", Icone: Scale, cor: "#0D9488" },
          { href: "/emendas/configuracoes/exequibilidade", titulo: "Exequibilidade", descricao: "Parecer por secretaria e impedimentos técnicos em lote.", Icone: ShieldCheck, cor: "#D98614" },
          { href: "/emendas/configuracoes/impedimentos", titulo: "Impedimentos e ofício", descricao: "Prazos de regularização, prazo do vereador e dados do ofício.", Icone: FileWarning, cor: "#C63B22" },
          { href: "/emendas/configuracoes/avisos", titulo: "Avisos de prazos", descricao: "Antecedência dos avisos de início da execução e da prestação de contas.", Icone: Bell, cor: "#D98614" },
        ],
      },
      {
        titulo: "Fluxo e documentos",
        itens: [
          { href: "/emendas/configuracoes/fases", titulo: "Etapas por modalidade", descricao: "Etapas da lista e do portal (repasse e aplicação direta) e a ordem delas.", Icone: GitBranch, cor: "#2563A8" },
          { href: "/emendas/configuracoes/catalogo", titulo: "Fases e documentos por tipo", descricao: "Fases e checklist de habilitação de cada tipo de execução.", Icone: ListChecks, cor: "#0D9488" },
        ],
      },
      {
        titulo: "Cadastros",
        itens: [
          { href: "/emendas/configuracoes/vereadores", titulo: "Vereadores", descricao: "Vereadores, partidos e substituições.", Icone: Landmark, cor: "#7C3AED" },
          { href: "/emendas/configuracoes/secretarias", titulo: "Secretarias e unidades", descricao: "Secretarias (unidade de permissão) e unidades orçamentárias.", Icone: Building2, cor: "#0D9488" },
          { href: "/emendas/configuracoes/beneficiarios", titulo: "Beneficiários", descricao: "Entidades e órgãos que recebem as emendas, com categoria e CNPJ.", Icone: ScanSearch, cor: "#962A52" },
        ],
      },
      {
        titulo: "Acesso e dados",
        itens: [
          { href: "/emendas/configuracoes/usuarios", titulo: "Usuários e permissões", descricao: "Perfil, secretarias, gestor master e administradores.", Icone: Users, cor: "#639922" },
          { href: "/emendas/configuracoes/importar", titulo: "Importar planilha", descricao: "Carga e ajustes de emendas por planilha, com prévia antes de gravar.", Icone: FileSpreadsheet, cor: "#E24B4A" },
          { href: "/emendas/configuracoes/auditoria", titulo: "Histórico de alterações", descricao: "Quem alterou o quê e quando no módulo.", Icone: History, cor: "#0C1D33" },
        ],
      },
    ],
  },
  frotas: {
    titulo: "Configurações de Frotas",
    raiz: "/frotas/configuracoes",
    grupos: [
      {
        titulo: "Regras",
        itens: [
          { href: "/frotas/configuracoes/limites", titulo: "Limites dos alertas", descricao: "Dias de atenção e crítico, percentuais de custo e ISS padrão.", Icone: Gauge, cor: "#D98614" },
          { href: "/frotas/configuracoes/avisos", titulo: "Avisos e acesso", descricao: "Quem recebe os avisos no sino e como o acesso ao módulo é concedido.", Icone: Bell, cor: "#2563A8" },
        ],
      },
      {
        titulo: "Cadastros",
        itens: [
          { href: "/frotas/configuracoes/secretarias", titulo: "Secretarias", descricao: "Catálogo de secretarias e quais controlam combustível.", Icone: Building2, cor: "#0D9488" },
          { href: "/frotas/configuracoes/fornecedores", titulo: "Postos, oficinas e locadoras", descricao: "Fornecedores usados nas NFs e nas manutenções.", Icone: Wrench, cor: "#5C7A1F" },
        ],
      },
      {
        titulo: "Auditoria",
        itens: [
          { href: "/frotas/configuracoes/auditoria", titulo: "Histórico de alterações", descricao: "Quem alterou o quê e quando no módulo.", Icone: History, cor: "#0C1D33" },
        ],
      },
    ],
  },
  imoveis: {
    titulo: "Configurações de Imóveis e Consumo",
    raiz: "/imoveis/configuracoes",
    grupos: [
      {
        titulo: "Regras",
        itens: [
          { href: "/imoveis/configuracoes/limites", titulo: "Limites dos alertas", descricao: "Consumo fora da média, meses da média, fim de contrato, atraso e conta sem lançamento.", Icone: Gauge, cor: "#D98614" },
        ],
      },
      {
        titulo: "Cadastros",
        itens: [
          { href: "/imoveis/configuracoes/secretarias", titulo: "Secretarias", descricao: "Quem usa cada imóvel; também define o que o perfil “secretaria” enxerga.", Icone: Building2, cor: "#0E7490" },
          { href: "/imoveis/configuracoes/imobiliarias", titulo: "Imobiliárias", descricao: "Cadastro único, reaproveitado entre os contratos.", Icone: Building, cor: "#5C7A1F" },
        ],
      },
      {
        titulo: "Auditoria",
        itens: [
          { href: "/imoveis/configuracoes/auditoria", titulo: "Histórico de alterações", descricao: "Quem alterou o quê e quando no módulo.", Icone: History, cor: "#0C1D33" },
        ],
      },
    ],
  },
};

/** Cartões do índice, já com o nome da seção. */
export function cartoesDaArea(area: AreaConfiguracao, contagens: Record<string, number> = {}) {
  return MAPA_CONFIGURACOES[area].grupos.flatMap((g) => g.itens.map((i) => ({ ...i, grupo: g.titulo, contagem: contagens[i.href] })));
}
