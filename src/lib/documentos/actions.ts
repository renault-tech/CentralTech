"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { exigirAdminHub } from "@/lib/auth/exigir-admin";
import { envGoogle } from "@/lib/env";
import { gravarConfig, gravarPasta, lerConfig, lerPastas, limparPastas, tokenDeAcesso } from "@/lib/documentos/config";
import { criarPasta, garantirSubpasta, lerArquivo, mensagemDoErro, MIME_PASTA, renomearArquivo } from "@/lib/documentos/google";
import { CATEGORIA_MODULO, pastaExiste, pastasPrevistas } from "@/lib/documentos/modulos";
import { pastaDestinoEmendas } from "@/lib/documentos/destino";
import { limparNome } from "@/lib/documentos/nomes";
import { criarClienteAdminBruto } from "@/lib/supabase/admin";

type Resultado = { sucesso: true; mensagem?: string } | { sucesso: false; erro: string };

const esquemaPastas = z.object({
  /** Id da pasta escolhida no seletor do Google; vazio = criar uma pasta nova na raiz do Drive conectado. */
  pastaId: z.string().regex(/^[A-Za-z0-9_-]{10,80}$/).nullable(),
  nomeNovaPasta: z.string().trim().min(2).max(80).default("Documentos da plataforma"),
});

/**
 * Prepara a estrutura <raiz>/<Módulo>/<categoria> dentro da pasta escolhida — ou de uma pasta nova.
 * Repetir a ação não duplica nada: pastas que já existem (pelo nome) são reaproveitadas, e um nome que a
 * administração já trocou é mantido (o catálogo só dá o nome PADRÃO das pastas ainda não criadas).
 */
export async function prepararPastas(dados: z.input<typeof esquemaPastas>): Promise<Resultado> {
  await exigirAdminHub();
  const a = esquemaPastas.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Pasta inválida." };
  try {
    const { token } = await tokenDeAcesso();
    let raizId: string;
    let raizNome: string;
    if (a.data.pastaId) {
      const pasta = await lerArquivo(token, a.data.pastaId);
      if (pasta.mimeType !== MIME_PASTA || pasta.trashed) return { sucesso: false, erro: "O item escolhido não é uma pasta." };
      raizId = pasta.id;
      raizNome = pasta.name;
    } else {
      const nova = await criarPasta(token, a.data.nomeNovaPasta, null);
      raizId = nova.id;
      raizNome = nova.name;
    }
    const jaGravadas = await lerPastas();
    const ids = new Map<string, string>(); // "modulo|categoria" → id
    for (const p of pastasPrevistas()) {
      const nome = jaGravadas.find((g) => g.modulo === p.modulo && g.categoria === p.categoria)?.nome ?? p.nomePadrao;
      const pai = p.categoria === CATEGORIA_MODULO ? raizId : (ids.get(`${p.modulo}|${CATEGORIA_MODULO}`) as string);
      const id = await garantirSubpasta(token, pai, nome);
      ids.set(`${p.modulo}|${p.categoria}`, id);
      await gravarPasta({ modulo: p.modulo, categoria: p.categoria, pasta_id: id, nome });
    }
    await gravarConfig({ pasta_raiz_id: raizId, pasta_raiz_nome: raizNome, ultimo_erro: null });
  } catch (e) {
    console.error("[documentos:prepararPastas]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
  revalidatePath("/configuracoes/documentos");
  return { sucesso: true, mensagem: "Pastas prontas no Drive." };
}

/**
 * Cria, na pasta Publicada, a pasta `<ano>/<secretaria>` de cada emenda que já tem documento ligado. É para o administrador mover
 * os documentos antigos (copiados para "Legado da PUBLICIDADE") para o lugar certo: as pastas precisam nascer AQUI, criadas pela
 * plataforma, porque o app só enxerga o que ele mesmo criou (uma pasta criada à mão ou por script seria duplicada no próximo envio).
 * Repetir não duplica nada.
 */
export async function prepararPastasDosDocumentos(): Promise<Resultado> {
  await exigirAdminHub();
  try {
    const { token } = await tokenDeAcesso();
    const db = criarClienteAdminBruto().schema("emendas");
    const { data: ligados } = await db.from("documentos_drive").select("emenda_id").eq("publico", true);
    const ids = Array.from(new Set((ligados ?? []).map((d) => d.emenda_id as string)));
    const pares = new Map<string, { ano: number; secretaria: string }>();
    for (let i = 0; i < ids.length; i += 100) {
      const { data } = await db.from("v_emendas").select("ano,secretaria_nome").in("id", ids.slice(i, i + 100));
      for (const e of data ?? []) pares.set(`${e.ano}|${e.secretaria_nome}`, { ano: e.ano as number, secretaria: e.secretaria_nome as string });
    }
    if (pares.size === 0) return { sucesso: true, mensagem: "Não há documentos ligados para preparar pastas." };
    const feitas: string[] = [];
    for (const p of pares.values()) {
      const id = await pastaDestinoEmendas(token, { pasta: "publicada", ano: p.ano, secretaria: p.secretaria });
      if (id) feitas.push(`${p.ano}/${limparNome(p.secretaria)}`);
    }
    if (feitas.length === 0) return { sucesso: false, erro: "As pastas do Drive ainda não foram preparadas." };
    return { sucesso: true, mensagem: `Pastas prontas em Publicada: ${feitas.sort().join(", ")}.` };
  } catch (e) {
    console.error("[documentos:prepararPastasDosDocumentos]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
}

const esquemaPastaAlvo = z.object({ modulo: z.string().max(30), categoria: z.string().max(30) });
const NOME_PASTA = z.string().trim().min(2, "O nome precisa de pelo menos 2 letras.").max(80, "O nome pode ter até 80 letras.");

/** Renomeia a pasta no Drive e aqui. O id não muda, então os arquivos e os envios seguem funcionando. */
export async function renomearPasta(dados: { modulo: string; categoria: string; nome: string }): Promise<Resultado> {
  await exigirAdminHub();
  const alvo = esquemaPastaAlvo.safeParse(dados);
  const nome = NOME_PASTA.safeParse(limparNome(dados.nome ?? ""));
  if (!alvo.success || !pastaExiste(alvo.data.modulo, alvo.data.categoria)) return { sucesso: false, erro: "Pasta desconhecida." };
  if (!nome.success) return { sucesso: false, erro: nome.error.issues[0]?.message ?? "Nome inválido." };
  try {
    const atual = (await lerPastas()).find((p) => p.modulo === alvo.data.modulo && p.categoria === alvo.data.categoria);
    if (!atual) return { sucesso: false, erro: "Essa pasta ainda não foi criada. Prepare as pastas primeiro." };
    const { token } = await tokenDeAcesso();
    await renomearArquivo(token, atual.pasta_id, nome.data);
    await gravarPasta({ ...atual, nome: nome.data });
  } catch (e) {
    console.error("[documentos:renomearPasta]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
  revalidatePath("/configuracoes/documentos");
  return { sucesso: true, mensagem: "Pasta renomeada no Drive." };
}

/**
 * Aponta uma pasta (módulo ou categoria) para OUTRA pasta já existente no Drive, escolhida no seletor do Google.
 * Não move arquivos: só passa a guardar os novos ali. O que já foi enviado continua onde está.
 */
export async function apontarPasta(dados: { modulo: string; categoria: string; pastaId: string }): Promise<Resultado> {
  await exigirAdminHub();
  const alvo = esquemaPastaAlvo.safeParse(dados);
  const id = z.string().regex(/^[A-Za-z0-9_-]{10,80}$/).safeParse(dados.pastaId);
  if (!alvo.success || !id.success || !pastaExiste(alvo.data.modulo, alvo.data.categoria)) return { sucesso: false, erro: "Pasta inválida." };
  try {
    const { token } = await tokenDeAcesso();
    const pasta = await lerArquivo(token, id.data);
    if (pasta.mimeType !== MIME_PASTA || pasta.trashed) return { sucesso: false, erro: "O item escolhido não é uma pasta." };
    await gravarPasta({ modulo: alvo.data.modulo, categoria: alvo.data.categoria, pasta_id: pasta.id, nome: pasta.name });
  } catch (e) {
    console.error("[documentos:apontarPasta]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
  revalidatePath("/configuracoes/documentos");
  return { sucesso: true, mensagem: "Pasta trocada." };
}

/** Teste de ponta a ponta: renova a autorização e confere que todas as pastas ainda existem. */
export async function testarConexao(): Promise<Resultado> {
  await exigirAdminHub();
  try {
    const { token } = await tokenDeAcesso();
    const pastas = await lerPastas();
    if (pastas.length < pastasPrevistas().length) return { sucesso: false, erro: "As pastas ainda não foram preparadas." };
    for (const g of pastas) {
      const p = await lerArquivo(token, g.pasta_id);
      if (p.trashed) return { sucesso: false, erro: `A pasta "${p.name}" está na lixeira do Drive.` };
    }
  } catch (e) {
    console.error("[documentos:testarConexao]", e);
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
  revalidatePath("/configuracoes/documentos");
  return { sucesso: true, mensagem: "Tudo certo: o Drive respondeu e todas as pastas existem." };
}

/** Desconecta: apaga a autorização guardada. Os arquivos continuam no Drive; só o vínculo com a plataforma sai. */
export async function desconectarDrive(): Promise<Resultado> {
  await exigirAdminHub();
  const cfg = await lerConfig();
  if (!cfg) return { sucesso: true };
  await limparPastas();
  // Mantém `conta_email` (a última conta usada): sem ela, conectar OUTRA conta depois passaria sem a escolha de manter/recomeçar.
  await gravarConfig({ token_cifrado: null, pasta_raiz_id: null, pasta_raiz_nome: null, conectado_em: null, ultimo_erro: null });
  revalidatePath("/configuracoes/documentos");
  return { sucesso: true, mensagem: "Drive desconectado." };
}

/** Dados para abrir o seletor de pastas do Google (só administrador; o token vale ~1 hora e só enxerga o que o app criou/recebeu). */
export async function dadosDoSeletor(): Promise<{ sucesso: true; token: string; chave: string; projeto: string } | { sucesso: false; erro: string }> {
  await exigirAdminHub();
  const g = envGoogle();
  if (!g?.GOOGLE_PICKER_API_KEY || !g.GOOGLE_PROJECT_NUMBER) return { sucesso: false, erro: "O seletor do Google não está configurado neste ambiente." };
  try {
    const { token } = await tokenDeAcesso();
    return { sucesso: true, token, chave: g.GOOGLE_PICKER_API_KEY, projeto: g.GOOGLE_PROJECT_NUMBER };
  } catch (e) {
    return { sucesso: false, erro: mensagemDoErro(e) };
  }
}

const esquemaPermissao = z.object({
  usuarioId: z.uuid(),
  campo: z.enum(["pode_enviar", "pode_analisar", "pode_excluir"]),
  /** `null` volta ao padrão do perfil. */
  valor: z.boolean().nullable(),
});

export async function definirPermissaoDocumentos(dados: z.input<typeof esquemaPermissao>): Promise<Resultado> {
  const admin = await exigirAdminHub();
  const a = esquemaPermissao.safeParse(dados);
  if (!a.success) return { sucesso: false, erro: "Dados inválidos." };
  const hub = criarClienteAdminBruto().schema("hub");
  const { error } = await hub.from("permissoes_documentos").upsert({ usuario_id: a.data.usuarioId, [a.data.campo]: a.data.valor, atualizado_em: new Date().toISOString(), atualizado_por: admin.id });
  if (error) {
    console.error("[documentos:definirPermissao]", error);
    return { sucesso: false, erro: "Não foi possível gravar a permissão." };
  }
  revalidatePath("/configuracoes/documentos");
  return { sucesso: true };
}
