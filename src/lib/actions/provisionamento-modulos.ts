/**
 * Provisionamento de conta compartilhada + perfil por módulo — extraído de
 * `solicitacoes.ts` para ser reaproveitado também pela concessão direta de
 * acesso em Configurações → Usuários e acessos (`configuracoes.ts`).
 *
 * Antes desta extração, "Conceder acesso" em Configurações só gravava o
 * cartão em `hub.acessos_modulo` (via `hub.definir_acesso`) — nunca criava a
 * conta de autenticação nem o cadastro dentro do módulo (Compras/
 * Requerimentos/Numera), então marcar um módulo ali dava a impressão de
 * acesso concedido sem conceder nada de fato. `hub.definir_acesso` e
 * `requerimentos.definir_acesso` também exigem que `auth.users` já tenha o
 * e-mail — por isso o erro "A pessoa precisa já ter login em algum módulo da
 * plataforma" aparecia mesmo sendo essa a TELA pensada para dar o primeiro
 * acesso. As funções `aprovar*` abaixo resolvem os dois problemas juntas:
 * criam a conta quando não existe e chamam a RPC de cada módulo de verdade.
 * Reaproveitadas pelos dois fluxos (aprovação de solicitação e concessão
 * direta) — só o bookkeeping do Hub em si (`sincronizarBookkeepingHub`, no
 * fim deste arquivo) é específico da aprovação de solicitação, porque a
 * concessão direta precisa de uma semântica diferente (ver comentário lá).
 */

import { escaparLike } from "@/lib/seguranca/escapar-like";
import { criarClienteAdminBruto } from "@/lib/supabase/admin";
import { criarClienteCompras } from "@/lib/supabase/compras-cliente";
import { criarClienteRequerimentos } from "@/lib/supabase/requerimentos-cliente";
import { criarClienteNumeraAdmin } from "@/lib/supabase/numera-admin";
import { criarClienteEmendas } from "@/lib/supabase/emendas-cliente";
import { criarClienteFrotas } from "@/lib/supabase/frotas-cliente";
import { criarClienteImoveis } from "@/lib/supabase/imoveis-cliente";
import { criarClienteServidor } from "@/lib/supabase/server";
import { origemDaRequisicao } from "@/lib/origem";
import { garantirConvite, linkDoConvite } from "@/lib/auth/convite";
import { enviarEmailPrimeiroAcesso } from "@/lib/email/primeiro-acesso";
import { CHAVES_COMPRAS, GRUPOS_COMPRAS } from "@/lib/permissoes/catalogo";
import type { Modulo } from "@/types/database";

/** `contratosVer`/`contratosEditar` (opcionais): permissões de Contratos no Compras. Ausentes = padrão (perfil de Contratos ganha só a leitura). */
export type DecisaoCompras = { perfil: string; setorId: string | null; contratosVer?: boolean; contratosEditar?: boolean };
export type DecisaoRequerimentos = { perfil: string; secretariaId: string | null };
export type DecisaoNumera = { role: string; documentos: string[] };
/** Acesso inicial ao Emendas: perfil + secretaria "própria" + se vê as
 * outras. O ajuste fino secretaria a secretaria fica na matriz de
 * permissões do próprio módulo (Emendas → Configurações → Usuários). */
export type DecisaoEmendas = {
  perfil: "gestor" | "admin_secretaria" | "operador" | "consulta";
  secretariaId: string | null;
  verOutras: boolean;
};

/** Acesso ao Frotas: só o perfil (Setor de Frotas = gestor; os demais, consulta). */
export type DecisaoFrotas = { perfil: "gestor" | "consulta" };

/** Acesso ao Imóveis: perfil e, para a secretaria, qual (ela só vê os próprios imóveis). */
export type DecisaoImoveis = { perfil: "gestor" | "consulta" | "secretaria"; secretariaId: string | null };

export type DecisaoAprovacao = {
  compras?: DecisaoCompras;
  requerimentos?: DecisaoRequerimentos;
  numera?: DecisaoNumera;
  emendas?: DecisaoEmendas;
  frotas?: DecisaoFrotas;
  imoveis?: DecisaoImoveis;
};

export type ResultadoModulo = { sucesso: boolean; mensagem?: string; linkPrimeiroAcesso?: string };

export type PessoaAlvo = { nome: string; email: string; secretariaSugerida?: string | null };

export type ClienteComAuthAdmin = {
  auth: {
    admin: {
      createUser: (args: {
        email: string;
        password: string;
        email_confirm: boolean;
        user_metadata?: Record<string, unknown>;
      }) => Promise<{ data: { user: { id: string } | null }; error: { message: string } | null }>;
      listUsers: (args: {
        page: number;
        perPage: number;
      }) => Promise<{
        data: { users: { id: string; email?: string | null }[] } | null;
        error: { message: string } | null;
      }>;
      generateLink: (args: {
        type: "invite" | "recovery";
        email: string;
      }) => Promise<{
        data: { properties?: { action_link?: string; hashed_token?: string } | null } | null;
        error: { message: string } | null;
      }>;
    };
  };
};

/** Paginação manual (a mesma técnica do importador do Numera) — nenhum dos
 * dois projetos deste ecossistema tem contas suficientes para justificar
 * uma busca por e-mail mais sofisticada. */
async function encontrarAuthIdPorEmail(admin: ClienteComAuthAdmin, email: string): Promise<string | null> {
  const alvo = email.toLowerCase();
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data) return null;
    const achado = data.users.find((u) => u.email?.toLowerCase() === alvo);
    if (achado) return achado.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

/** Cria a conta no Auth se ainda não existir (mesmo padrão do importador do
 * Numera): tenta criar, e se já existir, localiza pelo e-mail. */
export async function encontrarOuCriarConta(
  admin: ClienteComAuthAdmin,
  email: string,
  nome: string
): Promise<{ id: string; criadaAgora: boolean } | null> {
  const { data: criado, error } = await admin.auth.admin.createUser({
    email,
    password: crypto.randomUUID(),
    email_confirm: true,
    user_metadata: { nome },
  });
  if (!error && criado.user) {
    return { id: criado.user.id, criadaAgora: true };
  }
  const id = await encontrarAuthIdPorEmail(admin, email);
  if (!id) return null;
  return { id, criadaAgora: false };
}

/**
 * Link de primeiro acesso ("defina sua senha"). Dois bugs reais corrigidos
 * em 30/09/2026:
 * - era `type: "invite"`, mas a conta já acabou de ser criada por
 *   `encontrarOuCriarConta` — o GoTrue recusa convite para e-mail já
 *   cadastrado, então o link simplesmente não era gerado (as contas do Hub
 *   criadas assim ficaram com uma senha aleatória que ninguém conhece);
 * - o `action_link` passa pelo `/verify` do GoTrue, que ignora o destino
 *   pedido se ele não estiver na allow-list e cai na "Site URL"
 *   (`localhost:3000` no Numera).
 * Agora é `recovery` (vale para conta existente) e só o `hashed_token` é
 * usado: `montarLink` leva a um endpoint nosso que valida no servidor.
 */
export async function gerarLinkPrimeiroAcesso(
  admin: ClienteComAuthAdmin,
  email: string,
  montarLink: (tokenHash: string) => string
): Promise<string | undefined> {
  const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) {
    console.error("[gerarLinkPrimeiroAcesso] falhou:", error);
    return undefined;
  }
  return montarLink(tokenHash);
}

/**
 * Link de primeiro acesso ÚNICO da pessoa, persistente (`hub.convites_acesso`):
 * vale para todos os módulos (uma senha só — a do Numera é alinhada quando ela
 * define a senha) e continua disponível para o admin até o primeiro acesso de
 * fato. Substitui os links de uso único do Supabase, que expiravam em ~1 hora.
 */
export async function linkPrimeiroAcessoDaConta(usuarioId: string): Promise<string | undefined> {
  try {
    return linkDoConvite(await origemDaRequisicao(), await garantirConvite(usuarioId));
  } catch (e) {
    console.error("[linkPrimeiroAcessoDaConta] falhou:", e);
    return undefined;
  }
}

/**
 * Conta nova: manda o link de primeiro acesso por e-mail e registra o
 * resultado na mensagem dos módulos que levam o link (a tela do admin mostra
 * isso junto do link copiável, que continua valendo se o e-mail falhar).
 */
export async function enviarLinkNoEmailEAnotar(
  pessoa: PessoaAlvo,
  link: string | undefined,
  modulos: Modulo[],
  resultados: Partial<Record<Modulo, ResultadoModulo>>
): Promise<void> {
  if (!link) return;
  const enviado = await enviarEmailPrimeiroAcesso({ nome: pessoa.nome, email: pessoa.email, link, modulos });
  const aviso = enviado
    ? `Link de primeiro acesso enviado para ${pessoa.email}.`
    : "Não foi possível enviar o e-mail agora — copie o link abaixo e envie à pessoa.";
  for (const r of Object.values(resultados)) {
    if (r?.linkPrimeiroAcesso) r.mensagem = r.mensagem ? `${r.mensagem} ${aviso}` : aviso;
  }
}

/** Primeiro acesso no Numera: passa pelo Hub (`/api/numera/abrir-link`). */
export function linkPrimeiroAcessoNumera(origemHub: string) {
  return (tokenHash: string) =>
    `${origemHub}/api/numera/abrir-link?token_hash=${encodeURIComponent(tokenHash)}&type=recovery`;
}

/**
 * Grava `contratos_ver` / `contratos_editar` em `public.permissoes` (só o admin do Compras escreve ali pela RLS: o Hub
 * usa a chave de serviço, depois de checar admin_hub no chamador). Atualiza a linha se existe, senão cria. Exige conta no Compras.
 */
export async function gravarPermissoesDeContratos(
  usuarioId: string,
  ver: boolean,
  editar: boolean
): Promise<{ sucesso: true } | { sucesso: false; erro: string }> {
  const admin = criarClienteAdminBruto();
  const { data: conta } = await admin.schema("public").from("usuarios").select("id").eq("id", usuarioId).maybeSingle();
  if (!conta) return { sucesso: false, erro: "Esta pessoa não tem conta no Compras." };
  for (const [chave, permitido] of [["contratos_ver", ver], ["contratos_editar", editar]] as const) {
    const { data: existente } = await admin.schema("public").from("permissoes").select("id").eq("usuario_id", usuarioId).eq("chave", chave).maybeSingle();
    const { error } = existente
      ? await admin.schema("public").from("permissoes").update({ permitido }).eq("id", existente.id)
      : await admin.schema("public").from("permissoes").insert({ usuario_id: usuarioId, chave, permitido });
    if (error) {
      console.error("[gravarPermissoesDeContratos] falha:", error);
      return { sucesso: false, erro: "Não foi possível gravar a permissão agora." };
    }
  }
  return { sucesso: true };
}

export async function aprovarCompras(
  authId: string,
  pessoa: PessoaAlvo,
  decisao: DecisaoCompras,
  linkPrimeiroAcesso: string | undefined,
  ativo: boolean = true
): Promise<ResultadoModulo> {
  const compras = await criarClienteCompras();
  const adminBruto = criarClienteAdminBruto();

  const { data: existente } = await adminBruto
    .schema("public")
    .from("usuarios")
    .select("id")
    .eq("id", authId)
    .maybeSingle();

  // admin_criar_usuario não tem parâmetro p_ativo (conta nova sempre nasce
  // ativa, por definição da própria RPC) — `ativo` só se aplica ao
  // atualizar uma conta existente.
  const { error } = existente
    ? await compras.rpc("admin_atualizar_usuario", {
        p_usuario_id: authId,
        p_nome: pessoa.nome,
        p_perfil: decisao.perfil,
        p_setor_id: decisao.setorId,
        p_ativo: ativo,
      })
    : await compras.rpc("admin_criar_usuario", {
        p_id: authId,
        p_nome: pessoa.nome,
        p_email: pessoa.email,
        p_perfil: decisao.perfil,
        p_setor_id: decisao.setorId,
      });

  if (error) {
    console.error("[aprovarCompras] falha:", error);
    return { sucesso: false, mensagem: error.message };
  }
  // Contratos: o perfil sozinho não dá a leitura (precisa de `contratos_ver`). Se o admin escolheu no formulário, vale o que ele marcou;
  // senão, perfil do setor de Contratos ganha só a leitura (só ACRESCENTA: nunca tira o que o admin do Compras decidiu).
  if (decisao.contratosVer !== undefined || decisao.contratosEditar !== undefined) {
    const editar = decisao.contratosEditar === true;
    const r = await gravarPermissoesDeContratos(authId, decisao.contratosVer === true || editar, editar);
    if (!r.sucesso) console.error("[aprovarCompras] permissões de contratos não gravadas:", r.erro);
  } else if (decisao.perfil === "serv_contratos" || decisao.perfil === "coord_contratos") {
    const { data: ja } = await adminBruto.schema("public").from("permissoes").select("id").eq("usuario_id", authId).eq("chave", "contratos_ver").maybeSingle();
    if (!ja) {
      const { error: erroPerm } = await adminBruto.schema("public").from("permissoes").insert({ usuario_id: authId, chave: "contratos_ver", permitido: true });
      if (erroPerm) console.error("[aprovarCompras] contratos_ver não gravada:", erroPerm);
    }
  }
  return { sucesso: true, linkPrimeiroAcesso };
}

export async function aprovarRequerimentos(
  pessoa: PessoaAlvo,
  decisao: DecisaoRequerimentos,
  linkPrimeiroAcesso: string | undefined,
  ativo: boolean = true
): Promise<ResultadoModulo> {
  const requerimentos = await criarClienteRequerimentos();
  const { error } = await requerimentos.rpc("definir_acesso", {
    p_email: pessoa.email,
    p_nome: pessoa.nome,
    p_perfil: decisao.perfil,
    p_secretaria_id: decisao.secretariaId,
    p_ativo: ativo,
  });

  if (error) {
    console.error("[aprovarRequerimentos] falha:", error);
    return { sucesso: false, mensagem: error.message };
  }
  return { sucesso: true, linkPrimeiroAcesso };
}

export async function aprovarNumera(
  pessoa: PessoaAlvo,
  decisao: DecisaoNumera,
  ativo: boolean = true,
  linkCompartilhado?: string
): Promise<ResultadoModulo> {
  let numeraAdmin;
  try {
    numeraAdmin = criarClienteNumeraAdmin();
  } catch {
    return {
      sucesso: false,
      mensagem:
        "NUMERA_SUPABASE_SERVICE_ROLE_KEY não configurada nesta implantação — cole a chave nas variáveis de ambiente (ver changelog) antes de aprovar o módulo Numera.",
    };
  }

  const { data: existente } = await numeraAdmin
    .from("users")
    .select("id")
    .ilike("email", escaparLike(pessoa.email))
    .maybeSingle();

  let userId = existente?.id as string | undefined;
  let criadaAgora = false;

  if (!userId) {
    // Achado real (caso da Leandra Delgado, 29/09/2026): o Numera tem
    // usuários migrados de antes do cadastro unificado cujo e-mail lá é
    // DIFERENTE do e-mail cadastrado no Hub (ex.: conta antiga sem e-mail
    // próprio, resolvida na migração com um e-mail pessoal informado à
    // parte). Sem checar por nome também, a busca por e-mail exato não
    // encontra ninguém e cria uma conta NOVA duplicada — foi exatamente
    // isso que aconteceu, precisou de limpeza manual no banco depois.
    // Nome igual (trim + case-insensitive) com e-mail diferente é sinal
    // forte demais pra decidir sozinho (risco de juntar duas pessoas
    // diferentes homônimas) — para, e deixa o admin resolver olhando os
    // dois cadastros antes de tentar de novo.
    const { data: porNome } = await numeraAdmin
      .from("users")
      .select("id, email, username")
      .ilike("name", escaparLike(pessoa.nome.trim()));
    // Exceção segura: UMA única conta de mesmo nome, e ela está inativa (approved=false — ninguém a
    // usa; típico de conta removida ou cadastro antigo parado). Adota essa conta em vez de travar:
    // passa a valer o e-mail do Hub (login e cadastro) e ela é reativada pelas regras abaixo.
    const unicaInativa =
      porNome && porNome.length === 1
        ? await numeraAdmin.from("users").select("id, approved").eq("id", porNome[0].id).maybeSingle()
        : null;
    if (porNome && porNome.length === 1 && unicaInativa?.data && unicaInativa.data.approved === false) {
      const { error: erroEmail } = await numeraAdmin.auth.admin.updateUserById(porNome[0].id, {
        email: pessoa.email,
        email_confirm: true,
      });
      if (erroEmail) {
        return { sucesso: false, mensagem: `Conta antiga encontrada, mas não foi possível trocar o e-mail: ${erroEmail.message}` };
      }
      userId = porNome[0].id;
    } else if (porNome && porNome.length > 0) {
      const emails = porNome.map((u) => u.email || u.username).join(", ");
      return {
        sucesso: false,
        mensagem: `Já existe conta no Numera com o mesmo nome, mas e-mail diferente (${emails}) — provável cadastro antigo. Confirme com a pessoa qual é a conta certa antes de aprovar (evita duplicar).`,
      };
    }

    if (!userId) {
      const conta = await encontrarOuCriarConta(numeraAdmin, pessoa.email, pessoa.nome);
      if (!conta) {
        return { sucesso: false, mensagem: "Não foi possível criar a conta no projeto do Numera." };
      }
      userId = conta.id;
      criadaAgora = conta.criadaAgora;
    }
  }

  const camposComuns: Record<string, unknown> = {
    email: pessoa.email,
    name: pessoa.nome,
    role: decisao.role,
    allowed_documents: decisao.documentos,
    approved: ativo,
  };
  if (pessoa.secretariaSugerida) {
    camposComuns.secretaria = pessoa.secretariaSugerida;
  }

  // Achado real (Ana Carolina Marinho Pacheco, 29/09/2026): `upsert(...,
  // {onConflict:"id"})` falhava com "null value in column username
  // violates not-null constraint" mesmo quando a linha JÁ EXISTIA (ia
  // atualizar, não inserir) — o Postgres valida as colunas NOT NULL sem
  // default da parte INSERT do `insert ... on conflict do update` ANTES
  // de decidir se vai mesmo inserir ou só atualizar, então omitir
  // `username`/`password` do payload (o que este código fazia sempre que
  // `existente` era true) quebra mesmo sem nunca chegar a tentar inserir
  // de verdade. Trocado por dois caminhos explícitos — update quando a
  // linha já existe, insert só quando não existe — em vez de depender
  // dessa lacuna do `upsert`.
  // Bug real (Thalia, 01/10/2026): conta NOVA no Numera falhava aqui com
  // `duplicate key ... users_pkey`. `existente` só olha a linha ANTES de
  // criar a conta de Auth, mas o gatilho `criar_perfil_usuario` do Numera
  // grava a linha em `public.users` NO MOMENTO em que `auth.users` é criado
  // (nome = usuário, `approved=false`, sem documentos). O insert abaixo
  // então batia na linha do próprio gatilho, o cadastro ficava incompleto e
  // a pessoa aparecia como pendente DENTRO do Numera — uma segunda
  // aprovação que não deveria existir (o que o Hub libera vale direto).
  // Agora decide por update/insert olhando a linha DEPOIS de criar a conta.
  const { data: linhaDoPerfil } = await numeraAdmin
    .from("users")
    .select("id")
    .eq("id", userId)
    .maybeSingle();

  const { error: erroGravar } = linhaDoPerfil
    ? await numeraAdmin.from("users").update(camposComuns).eq("id", userId)
    : await numeraAdmin.from("users").insert({
        id: userId,
        username: `${pessoa.email.split("@")[0]?.toLowerCase().replace(/[^a-z0-9._-]/g, "") || "usuario"}.${userId.slice(0, 6)}`,
        // PR4: não grava mais uma senha aleatória aqui — a credencial de
        // verdade mora em auth.users, criada por encontrarOuCriarConta()
        // acima. `password` é NOT NULL sem default; usa a mesma string
        // vazia que o trigger `criar_perfil_usuario` (PR1, projeto do
        // Numera) já grava como placeholder para contas criadas só pela
        // Admin API — mesma convenção dos dois lados.
        password: "",
        ...camposComuns,
      });
  if (erroGravar) {
    console.error("[aprovarNumera] falha ao gravar users:", erroGravar);
    return { sucesso: false, mensagem: erroGravar.message };
  }

  // Conta que nunca entrou (inclusive a que ficou pela metade numa
  // tentativa anterior que falhou) também precisa do link de primeiro
  // acesso — sem ele a pessoa fica com a senha aleatória do provisionamento.
  let precisaPrimeiroAcesso = criadaAgora;
  if (!precisaPrimeiroAcesso) {
    const { data: contaNumera } = await numeraAdmin.auth.admin.getUserById(userId);
    precisaPrimeiroAcesso = !!contaNumera.user && !contaNumera.user.last_sign_in_at;
  }

  // Conta nova da plataforma: vale o link único da pessoa (a senha escolhida
  // nele é replicada no Numera). Só cai no link próprio do Numera quando a
  // conta de lá é antiga e o chamador não tem um link compartilhado.
  const linkPrimeiroAcesso = linkCompartilhado
    ? precisaPrimeiroAcesso
      ? linkCompartilhado
      : undefined
    : precisaPrimeiroAcesso
    ? await gerarLinkPrimeiroAcesso(
        numeraAdmin,
        pessoa.email,
        linkPrimeiroAcessoNumera(await origemDaRequisicao())
      )
    : undefined;

  return { sucesso: true, linkPrimeiroAcesso };
}

/**
 * Emendas mora no MESMO projeto (conta compartilhada já resolvida pelo
 * chamador) e dentro do próprio Hub: nada de conta nova nem link de
 * primeiro acesso próprio — só o perfil/permissões via
 * `emendas.definir_acesso`, com a sessão do admin (a RPC confere
 * `emendas.meu_perfil()` = admin/gestor).
 */
export async function aprovarEmendas(
  authId: string,
  decisao: DecisaoEmendas,
  linkPrimeiroAcesso: string | undefined,
  ativo: boolean = true
): Promise<ResultadoModulo> {
  const emendas = await criarClienteEmendas();
  const { data: secretarias, error: erroSecretarias } = await emendas.from("secretarias").select("id");
  if (erroSecretarias) {
    console.error("[aprovarEmendas] secretarias:", erroSecretarias);
    return {
      sucesso: false,
      mensagem:
        "Não foi possível ler as secretarias do módulo Emendas (o schema “emendas” está exposto na API do Supabase?).",
    };
  }

  const editaPropria = decisao.perfil === "admin_secretaria" || decisao.perfil === "operador";
  const permissoes =
    decisao.perfil === "gestor"
      ? []
      : (secretarias ?? []).map((s) => {
          const propria = s.id === decisao.secretariaId;
          return { secretaria_id: s.id, ver: propria || decisao.verOutras, editar: propria && editaPropria };
        });

  const { error } = await emendas.rpc("definir_acesso", {
    p_usuario: authId,
    p_perfil: decisao.perfil,
    p_secretaria: decisao.secretariaId,
    p_permissoes: permissoes,
    p_ativo: ativo,
  });
  if (error) {
    console.error("[aprovarEmendas] falha:", error);
    return { sucesso: false, mensagem: error.message };
  }
  return { sucesso: true, linkPrimeiroAcesso };
}

/**
 * Frotas e Imóveis só aceitam definir acesso de quem já existe em `hub.usuarios` (a RPC confere), mas esse registro nasce no
 * bookkeeping (`hub.definir_acesso`), que roda DEPOIS dos módulos. Para uma pessoa nova isso dava "Usuário não encontrado na
 * Central". Aqui o registro é garantido antes, sem mexer no de quem já existe (não sobrescreve nome nem perfil de administrador).
 */
async function garantirUsuarioNaCentral(authId: string): Promise<string | null> {
  const admin = criarClienteAdminBruto();
  const { data: existe } = await admin.schema("hub").from("usuarios").select("id").eq("id", authId).maybeSingle();
  if (existe) return null;
  const { data: conta } = await admin.auth.admin.getUserById(authId);
  const email = conta.user?.email;
  if (!email) return "Conta não encontrada para registrar na Central.";
  const nome = (conta.user?.user_metadata?.nome as string | undefined) || (conta.user?.user_metadata?.name as string | undefined) || email;
  const { error } = await admin.schema("hub").from("usuarios").upsert({ id: authId, nome, email, admin_hub: false, ativo: true }, { onConflict: "id", ignoreDuplicates: true });
  if (error) {
    console.error("[garantirUsuarioNaCentral]", error);
    return error.message;
  }
  return null;
}

/**
 * Frotas não guarda "ativo" próprio: o acesso é `frotas.usuarios` (perfil) +
 * o módulo marcado em `hub.acessos_modulo` (gravado pelo bookkeeping). Tirar
 * o módulo na Central já corta o acesso e marcar de novo devolve, sem cascata.
 */
export async function aprovarFrotas(
  authId: string,
  decisao: DecisaoFrotas,
  linkPrimeiroAcesso: string | undefined
): Promise<ResultadoModulo> {
  const falhaCentral = await garantirUsuarioNaCentral(authId);
  if (falhaCentral) return { sucesso: false, mensagem: falhaCentral };
  const frotas = await criarClienteFrotas();
  const { error } = await frotas.rpc("definir_acesso", { p_usuario: authId, p_perfil: decisao.perfil });
  if (error) {
    console.error("[aprovarFrotas] falha:", error);
    return {
      sucesso: false,
      mensagem: `${error.message} (o schema “frotas” está exposto na API do Supabase?)`,
    };
  }
  return { sucesso: true, linkPrimeiroAcesso };
}

/** Imóveis, como o Frotas: sem `ativo` próprio; o acesso é `imoveis.usuarios` + módulo marcado no Hub. */
export async function aprovarImoveis(
  authId: string,
  decisao: DecisaoImoveis,
  linkPrimeiroAcesso: string | undefined
): Promise<ResultadoModulo> {
  if (decisao.perfil === "secretaria" && !decisao.secretariaId) {
    return { sucesso: false, mensagem: "Escolha a secretaria para o perfil de secretaria." };
  }
  const falhaCentral = await garantirUsuarioNaCentral(authId);
  if (falhaCentral) return { sucesso: false, mensagem: falhaCentral };
  const imoveis = await criarClienteImoveis();
  const { error } = await imoveis.rpc("definir_acesso", {
    p_usuario: authId,
    p_perfil: decisao.perfil,
    p_secretaria: decisao.perfil === "secretaria" ? decisao.secretariaId : null,
  });
  if (error) {
    console.error("[aprovarImoveis] falha:", error);
    return { sucesso: false, mensagem: `${error.message} (o schema “imoveis” está exposto na API do Supabase?)` };
  }
  return { sucesso: true, linkPrimeiroAcesso };
}

/** Soma os módulos aprovados nesta chamada aos que a pessoa já tinha, e
 * grava via `hub.definir_acesso` — nunca revoga aqui (revogar é uma ação à
 * parte). Usada só por `aprovarSolicitacao`: uma solicitação nunca pede pra
 * TIRAR um módulo, só somar, então "união com o que já existia" é a
 * semântica certa aqui. A concessão direta em Configurações
 * (`definirAcesso`) precisa do comportamento oposto — o conjunto final é
 * exatamente o que o admin marcou no formulário, inclusive podendo
 * DESMARCAR um módulo — por isso ela grava o bookkeeping com sua própria
 * chamada a `hub.definir_acesso`, sem passar por esta função. */
export async function sincronizarBookkeepingHub(
  hub: Awaited<ReturnType<typeof criarClienteServidor>>,
  authId: string,
  pessoa: PessoaAlvo,
  resultados: Partial<Record<Modulo, ResultadoModulo>>
): Promise<void> {
  const modulosAprovados = (Object.keys(resultados) as Modulo[]).filter((m) => resultados[m]?.sucesso);
  if (modulosAprovados.length === 0) return;

  const [{ data: existentes }, { data: hubUsuario }] = await Promise.all([
    hub.from("acessos_modulo").select("modulo").eq("usuario_id", authId),
    hub.from("usuarios").select("admin_hub").eq("id", authId).maybeSingle(),
  ]);

  const conjunto = new Set<Modulo>([...(existentes ?? []).map((a) => a.modulo), ...modulosAprovados]);

  const { error } = await hub.rpc("definir_acesso", {
    p_email: pessoa.email,
    p_nome: pessoa.nome,
    p_admin_hub: hubUsuario?.admin_hub ?? false,
    p_modulos: Array.from(conjunto),
    p_ativo: true,
  });
  if (error) {
    console.error("[sincronizarBookkeepingHub] hub.definir_acesso falhou:", error);
  }
}

/**
 * Grava permissões avulsas do Compras (só as chaves em `definidas`, só chaves do catálogo). `true` concede (cria/atualiza a linha);
 * `false` retira: atualiza a linha se existe e, se o perfil da pessoa já daria a permissão, cria a linha `false` (retirada explícita).
 * Respeita as dependências (editar contratos exige ver contratos).
 */
export async function gravarPermissoesCompras(
  usuarioId: string,
  definidas: Record<string, boolean>
): Promise<{ sucesso: true } | { sucesso: false; erro: string }> {
  const admin = criarClienteAdminBruto();
  const { data: conta } = await admin.schema("public").from("usuarios").select("id, perfil").eq("id", usuarioId).maybeSingle();
  if (!conta) return { sucesso: false, erro: "Esta pessoa não tem conta no Compras." };
  const itens = GRUPOS_COMPRAS.flatMap((g) => g.itens);
  const alvo: Record<string, boolean> = {};
  for (const [chave, valor] of Object.entries(definidas)) if (CHAVES_COMPRAS.includes(chave)) alvo[chave] = valor;
  for (const i of itens) {
    if (i.exige && alvo[i.chave] === true) alvo[i.exige] = true;
    if (alvo[i.exige ?? ""] === false) alvo[i.chave] = false;
  }
  const { data: atuais } = await admin.schema("public").from("permissoes").select("id, chave, permitido").eq("usuario_id", usuarioId).in("chave", CHAVES_COMPRAS);
  const porChave = new Map((atuais ?? []).map((l) => [l.chave as string, l]));
  for (const [chave, permitido] of Object.entries(alvo)) {
    const linha = porChave.get(chave);
    if (linha && linha.permitido === permitido) continue;
    const padrao = itens.find((i) => i.chave === chave)?.padraoPerfis?.includes(String(conta.perfil)) ?? false;
    if (!linha && !permitido && !padrao) continue;
    const { error } = linha
      ? await admin.schema("public").from("permissoes").update({ permitido }).eq("id", linha.id)
      : await admin.schema("public").from("permissoes").insert({ usuario_id: usuarioId, chave, permitido });
    if (error) {
      console.error("[gravarPermissoesCompras] falha:", error);
      return { sucesso: false, erro: "Não foi possível gravar as permissões agora." };
    }
  }
  return { sucesso: true };
}
