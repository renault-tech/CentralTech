"use server";

import { redirect } from "next/navigation";

import { MODULOS } from "@/lib/modulos-info";
import { excedeuLimite, ipDoCliente } from "@/lib/seguranca/limite-requisicoes";
import { origemDaRequisicao } from "@/lib/origem";
import { alinharSenhaComNumera } from "@/lib/auth/senha-numera";
import { marcarConviteUsado, sincronizarSenhaNumera, temConvitePendente } from "@/lib/auth/convite";
import { completarNoTempoMinimo } from "@/lib/anti-enumeracao";
import { enviarEmailBrevo, REMETENTE_CENTRAL } from "@/lib/email/brevo";
import { criarClienteAdminBruto } from "@/lib/supabase/admin";
import { destinoSeguro } from "@/lib/seguranca/destino-seguro";
import { criarClienteServidor } from "@/lib/supabase/server";
import { criarClienteSchemaComSessao } from "@/lib/supabase/schema-com-sessao";
import {
  esquemaLogin,
  esquemaNovaSenha,
  esquemaRecuperacao,
  esquemaMudarSenhaLogado,
} from "@/lib/validacao/auth";

/**
 * Hub, Compras e Requerimentos compartilham o MESMO `auth.users` (mesmo
 * projeto Supabase, só schemas diferentes) — Numera é um projeto à parte,
 * fora deste alcance. Uma senha válida aqui não significa cadastro aqui:
 * achado real, uma usuária só do Numera (com conta TAMBÉM neste projeto,
 * de uma época anterior) foi parar na recuperação de senha do Compras,
 * trocou a senha normalmente e só travou tentando logar lá — sem pista
 * nenhuma de que faltava usar o app certo. Mesma classe de bug corrigida
 * aqui e no Compras: quando a autenticação funciona mas não há cadastro
 * neste schema, checa os outros dois (`public`=Compras,
 * `requerimentos`) antes de cair no texto genérico. Roda só depois de
 * senha já validada (não é consulta de enumeração), nunca atrasa o
 * caminho comum — timeout curto por schema, qualquer falha cai no
 * genérico.
 */
async function sugestaoOutroAppSeExistir(usuarioId: string, accessToken: string): Promise<string> {
  const GENERICA = "Usuário autenticado, mas sem cadastro na plataforma. Contate o administrador.";
  const ALVOS = [
    { schema: "public" as const, modulo: MODULOS.compras },
    { schema: "requerimentos" as const, modulo: MODULOS.requerimentos },
  ];
  try {
    const achados = await Promise.all(
      ALVOS.map(async ({ schema, modulo }) => {
        try {
          const cliente = criarClienteSchemaComSessao(schema, accessToken);
          const consulta = cliente.from("usuarios").select("id").eq("id", usuarioId).maybeSingle();
          const resultado = await Promise.race([
            consulta,
            new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000)),
          ]);
          if (!resultado || resultado.error || !resultado.data) return null;
          return modulo;
        } catch {
          return null;
        }
      })
    );
    const encontrados = achados.filter((m): m is (typeof MODULOS)[keyof typeof MODULOS] => m !== null);
    if (encontrados.length === 0) return GENERICA;
    const lista = encontrados.map((m) => `${m.nomeCurto} (${m.url})`).join(", ");
    return `Esta conta não tem acesso ao Hub — ela tem acesso a: ${lista}. Acesse direto por lá.`;
  } catch (e) {
    console.error("[sugestaoOutroAppSeExistir] falha inesperada:", e);
    return GENERICA;
  }
}

export type EstadoLogin = {
  erro?: string;
};

export type EstadoRecuperacao = {
  erro?: string;
  enviado?: boolean;
};

export type EstadoNovaSenha = {
  erro?: string;
};

export type EstadoMudarSenhaLogado = {
  erro?: string;
  sucesso?: boolean;
};

export async function entrar(
  _estadoAnterior: EstadoLogin,
  formData: FormData
): Promise<EstadoLogin> {
  const analise = esquemaLogin.safeParse({
    email: formData.get("email"),
    senha: formData.get("senha"),
  });

  if (!analise.success) {
    return { erro: analise.error.issues[0]?.message ?? "Dados inválidos" };
  }

  if (await excedeuLimite("login", await ipDoCliente(), 30, 60)) {
    return { erro: "Muitas tentativas. Aguarde um minuto e tente de novo." };
  }

  const supabase = await criarClienteServidor();

  let { data, error } = await supabase.auth.signInWithPassword({
    email: analise.data.email,
    password: analise.data.senha,
  });

  if ((error || !data.user) && (await alinharSenhaComNumera(analise.data.email, analise.data.senha))) {
    ({ data, error } = await supabase.auth.signInWithPassword({
      email: analise.data.email,
      password: analise.data.senha,
    }));
  }

  if (error || !data.user) {
    // Senha errada é o caso comum: fica como aviso (só erro inesperado do Auth vai como erro).
    (error?.code === "invalid_credentials" ? console.warn : console.error)("[entrar] erro do Supabase Auth:", error?.code ?? error?.message);
    return { erro: "E-mail ou senha incorretos." };
  }

  const { data: usuario, error: erroUsuario } = await supabase
    .from("usuarios")
    .select("ativo")
    .eq("id", data.user.id)
    .single();

  if (erroUsuario || !usuario) {
    const accessToken = data.session?.access_token;
    const erro = accessToken
      ? await sugestaoOutroAppSeExistir(data.user.id, accessToken)
      : "Usuário autenticado, mas sem cadastro na plataforma. Contate o administrador.";
    await supabase.auth.signOut();
    return { erro };
  }

  if (!usuario.ativo) {
    await supabase.auth.signOut();
    return { erro: "Usuário desativado. Contate o administrador." };
  }

  // Entrou de verdade: se havia um link de primeiro acesso pendente, ele
  // não precisa mais aparecer para o admin.
  await marcarConviteUsado(data.user.id);

  const proximo = formData.get("proximo");
  // `/dashboard` não existe no Hub (herdado do App-Compras): a Início é `/`.
  redirect(destinoSeguro(typeof proximo === "string" ? proximo : null, "/"));
}

export async function sair(): Promise<void> {
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  redirect("/login");
}

/**
 * Envia o e-mail de recuperação de senha (Supabase Auth). Responde sempre
 * com sucesso genérico, sem revelar se o e-mail existe.
 *
 * Achado real (bug reportado pelo usuário): o `redirectTo` apontava para
 * `/auth/confirm?next=/redefinir-senha`, uma rota de SERVIDOR que só sabe
 * ler `code`/`token_hash` da query string. Mas o link padrão do e-mail de
 * recuperação passa primeiro pelo endpoint hospedado do próprio GoTrue
 * (`.../auth/v1/verify`, confirmado nos logs: `GET /verify` com
 * `auth_event.action: "login"`, sucesso) — que autentica e só então
 * redireciona para o `redirectTo`, anexando os tokens como FRAGMENTO da
 * URL (`#access_token=...&type=recovery`), não como query string. Um
 * fragmento nunca chega ao servidor (o navegador não o envia na
 * requisição HTTP) — por isso `/auth/confirm` sempre caía no fallback
 * `/login?motivo=link_invalido`, exatamente o sintoma relatado ("o link
 * me leva de volta pro login"). Corrigido apontando direto para
 * `/redefinir-senha` (uma página de CLIENTE): o cliente Supabase do
 * navegador (`criarClienteNavegador`, `detectSessionInUrl` ligado por
 * padrão) lê esse fragmento sozinho ao montar a página e já sincroniza a
 * sessão nos cookies (é um client `@supabase/ssr`) — dali em diante o
 * servidor enxerga a sessão normalmente. Ver `GuardaRecuperacao`.
 */
export async function solicitarRecuperacao(
  _estadoAnterior: EstadoRecuperacao,
  formData: FormData
): Promise<EstadoRecuperacao> {
  const analise = esquemaRecuperacao.safeParse({ email: formData.get("email") });

  if (!analise.success) {
    return { erro: analise.error.issues[0]?.message ?? "Dados inválidos" };
  }

  if (await excedeuLimite("recuperar-senha", await ipDoCliente(), 5, 300)) {
    return { erro: "Muitas tentativas. Aguarde alguns minutos e tente de novo." };
  }

  // 30/09/2026: `resetPasswordForEmail` passa pelo `/verify` do GoTrue, que
  // só respeita `redirectTo` se ele estiver na allow-list — o domínio do
  // Hub não está (nenhum evento do projeto compartilhado foi aceito com
  // destino aqui), então o link caía na Site URL (raiz do Compras), sem o
  // cookie do verificador PKCE deste domínio: recuperação de senha do Hub
  // não funcionava. Agora o link é gerado pela Admin API e o token é
  // validado aqui mesmo (`/auth/confirm`), sem redirect do GoTrue.
  const email = analise.data.email;
  const inicio = Date.now();
  const origem = await origemDaRequisicao();
  await completarNoTempoMinimo(
    inicio,
    (async () => {
      const { data, error } = await criarClienteAdminBruto().auth.admin.generateLink({
        type: "recovery",
        email,
      });
      const tokenHash = data?.properties?.hashed_token;
      if (error || !tokenHash) {
        // Inclui o caso "e-mail sem conta" — não pode vazar para fora.
        // E-mail sem conta é o caso comum (resposta é genérica de propósito): aviso, não erro.
        if (error) (/not found/i.test(error.message) ? console.info : console.error)("[solicitarRecuperacao] generateLink:", error.message);
        return;
      }
      const link = `${origem}/auth/confirm?token_hash=${encodeURIComponent(tokenHash)}&type=recovery&next=%2Fredefinir-senha`;
      const resultado = await enviarEmailBrevo({
        destinatarioEmail: email,
        remetenteNome: REMETENTE_CENTRAL,
        assunto: "Recuperação de senha — Central Cataguases",
        html: `
          <p>Olá,</p>
          <p>Recebemos um pedido para definir uma nova senha da sua conta na <b>Central
          Cataguases</b> (a mesma senha vale para Compras e Requerimentos).</p>
          <p><a href="${link}" style="display:inline-block;background:#0C1D33;color:#fff;
          padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600;">
          Definir nova senha</a></p>
          <p>Se você não pediu isso, pode ignorar este e-mail — sua senha continua a mesma.</p>
          <p style="color:#94a3b8;font-size:12px;">Este link expira em algumas horas e só
          pode ser usado uma vez.</p>
        `,
      });
      if (!resultado.ok) console.error("[solicitarRecuperacao] Brevo:", resultado.erro);
    })(),
    1200
  );

  return { enviado: true };
}

/**
 * Define a nova senha do usuário. Só funciona com uma sessão de recuperação
 * ativa — estabelecida no navegador por `GuardaRecuperacao` ao abrir
 * `/redefinir-senha` a partir do link do e-mail (ver comentário acima).
 */
export async function redefinirSenha(
  _estadoAnterior: EstadoNovaSenha,
  formData: FormData
): Promise<EstadoNovaSenha> {
  const analise = esquemaNovaSenha.safeParse({
    senha: formData.get("senha"),
    confirmar: formData.get("confirmar"),
  });

  if (!analise.success) {
    return { erro: analise.error.issues[0]?.message ?? "Dados inválidos" };
  }

  const supabase = await criarClienteServidor();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      erro: "Sua sessão de recuperação expirou. Solicite um novo link de recuperação.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password: analise.data.senha });

  if (error) {
    console.error("[redefinirSenha] erro:", error);
    return { erro: "Não foi possível redefinir a senha. Tente novamente." };
  }

  // Primeiro acesso (convite pendente): a senha escolhida vale também no
  // Numera, e o link some da lista do admin. Quem só pediu "esqueci minha
  // senha" (sem convite pendente) não mexe na senha do Numera.
  if (await temConvitePendente(user.id)) {
    if (user.email) await sincronizarSenhaNumera(user.email, analise.data.senha);
  }
  await marcarConviteUsado(user.id);

  await supabase.auth.signOut();
  redirect("/login?motivo=senha_redefinida");
}

/**
 * Muda a senha do usuário logado. Requer a senha atual para validação.
 */
export async function mudarSenhaLogado(
  _estadoAnterior: EstadoMudarSenhaLogado,
  formData: FormData
): Promise<EstadoMudarSenhaLogado> {
  const analise = esquemaMudarSenhaLogado.safeParse({
    senhaAtual: formData.get("senhaAtual"),
    senhaNova: formData.get("senhaNova"),
    confirmar: formData.get("confirmar"),
  });

  if (!analise.success) {
    return { erro: analise.error.issues[0]?.message ?? "Dados inválidos" };
  }

  const supabase = await criarClienteServidor();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { erro: "Sua sessão expirou. Faça login novamente." };
  }

  const { error: erroLogin } = await supabase.auth.signInWithPassword({
    email: user.email!,
    password: analise.data.senhaAtual,
  });

  if (erroLogin) {
    return { erro: "Senha atual incorreta." };
  }

  const { error } = await supabase.auth.updateUser({
    password: analise.data.senhaNova,
  });

  if (error) {
    console.error("[mudarSenhaLogado] erro:", error);
    return { erro: "Não foi possível alterar a senha. Tente novamente." };
  }

  return { sucesso: true };
}
