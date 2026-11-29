import { NextResponse, type NextRequest } from "next/server";

import { obterUsuarioAtual } from "@/lib/auth/perfil";
import { envGoogle } from "@/lib/env";
import { cifrar } from "@/lib/documentos/cripto";
import { contarEnvios, gravarConfig, lerConfig, limparPastas } from "@/lib/documentos/config";
import { emailDaConta, ErroGoogle, trocarCodigo } from "@/lib/documentos/google";
import { origemDaRequisicao } from "@/lib/origem";

/** Volta do Google: confere o state, troca o código pelo token e guarda a autorização cifrada. */
export async function GET(req: NextRequest) {
  const origem = await origemDaRequisicao();
  const voltar = (q: string) => NextResponse.redirect(new URL(`/configuracoes/documentos?${q}`, origem));
  const usuario = await obterUsuarioAtual();
  if (!usuario?.ativo || !usuario.admin_hub) return NextResponse.redirect(new URL("/", origem));
  const google = envGoogle();
  if (!google) return voltar("erro=sem_credenciais");

  const params = req.nextUrl.searchParams;
  const esperado = req.cookies.get("docs_oauth_state")?.value;
  if (params.get("error")) return voltar("erro=negado");
  if (!esperado || params.get("state") !== esperado) return voltar("erro=state");
  const codigo = params.get("code");
  if (!codigo) return voltar("erro=codigo");

  try {
    const t = await trocarCodigo({ clientId: google.GOOGLE_OAUTH_CLIENT_ID, clientSecret: google.GOOGLE_OAUTH_CLIENT_SECRET }, codigo, `${origem}/api/documentos/google/callback`);
    // O Google deixa a pessoa desmarcar a permissão do Drive na tela de consentimento: sem ela nada funciona depois.
    if (!t.escopo.split(" ").includes("https://www.googleapis.com/auth/drive.file")) return voltar("erro=sem_escopo");
    const atual = await lerConfig();
    // Sem refresh token novo e sem um antigo, não há como continuar conectado.
    if (!t.refreshToken && !atual?.token_cifrado) return voltar("erro=sem_refresh");
    const email = await emailDaConta(t.accessToken);
    const mudouConta = !!atual?.conta_email && !!email && atual.conta_email !== email;
    if (mudouConta) {
      // Troca de conta com envios feitos: exige a escolha (e o backup, se for manter os dados) ANTES de gravar a conta nova.
      const envios = await contarEnvios(atual?.conta_email ?? null);
      if (envios.total > 0) {
        if (!atual?.troca_modo) return voltar("erro=escolher_troca");
        if (atual.troca_modo === "manter" && !atual.backup_em) return voltar("erro=backup_pendente");
      }
      await limparPastas();
    }
    await gravarConfig({
      provedor: "google_drive",
      conta_email: email,
      ...(t.refreshToken ? { token_cifrado: cifrar(t.refreshToken, google.DOCUMENTOS_CHAVE_CRIPTO) } : {}),
      conectado_em: new Date().toISOString(),
      conectado_por: usuario.id,
      ultimo_erro: null,
      ...(mudouConta ? { troca_modo: null, backup_em: null } : {}),
      // Outra conta não enxerga as pastas da anterior: as pastas precisam ser escolhidas de novo.
      ...(mudouConta ? { pasta_raiz_id: null, pasta_raiz_nome: null } : {}),
    });
  } catch (e) {
    console.error("[documentos:callback]", e);
    // Segredo do app errado na Vercel: o Google responde invalid_client. Diz isso, em vez de "tente de novo".
    if (e instanceof ErroGoogle && e.codigo === "invalid_client") return voltar("erro=segredo");
    return voltar("erro=falha");
  }
  const resposta = voltar("conectado=1");
  resposta.cookies.delete({ name: "docs_oauth_state", path: "/api/documentos/google" });
  return resposta;
}
