import "server-only";

import { envGoogle } from "@/lib/env";
import { decifrar } from "@/lib/documentos/cripto";
import { renovarToken } from "@/lib/documentos/google";
import { CATEGORIA_MODULO, MODULOS_ARMAZENAMENTO, pastasPrevistas, type ModuloArmazenamento } from "@/lib/documentos/modulos";
import { criarClienteAdminBruto } from "@/lib/supabase/admin";

/**
 * Conexão da instituição com o armazenamento de documentos (hoje: Google Drive). Fica em `hub.armazenamento_config`,
 * que só a chave de serviço alcança: o navegador nunca recebe o token. Quem chama aqui já checou a permissão da pessoa.
 */
export type ConfigArmazenamento = {
  provedor: string;
  conta_email: string | null;
  token_cifrado: string | null;
  pasta_raiz_id: string | null;
  pasta_raiz_nome: string | null;
  conectado_em: string | null;
  ultimo_erro: string | null;
  /** Escolha feita antes de trocar de conta: `manter` (com backup) ou `nova` (recomeçar). Zerada depois da troca. */
  troca_modo: "manter" | "nova" | null;
  backup_em: string | null;
};

export async function lerConfig(): Promise<ConfigArmazenamento | null> {
  const hub = criarClienteAdminBruto().schema("hub");
  const { data, error } = await hub.from("armazenamento_config").select("*").eq("id", "principal").maybeSingle();
  if (error) {
    console.error("[documentos:lerConfig]", error);
    throw new Error("Não foi possível ler a configuração de documentos.");
  }
  return (data as ConfigArmazenamento | null) ?? null;
}

export async function gravarConfig(campos: Partial<ConfigArmazenamento> & { conectado_por?: string | null }): Promise<void> {
  prontoMemo = null;
  const hub = criarClienteAdminBruto().schema("hub");
  const { error } = await hub.from("armazenamento_config").upsert({ id: "principal", ...campos, atualizado_em: new Date().toISOString() });
  if (error) {
    console.error("[documentos:gravarConfig]", error);
    throw new Error("Não foi possível gravar a configuração de documentos.");
  }
}

/** O que a tela pode mostrar: nunca o token. */
export type StatusArmazenamento = {
  configuradoNoServidor: boolean;
  conectado: boolean;
  email: string | null;
  pastaRaiz: string | null;
  pastasProntas: boolean;
  pastas: PastaStatus[];
  conectadoEm: string | null;
  ultimoErro: string | null;
  /** Envios registrados e quantos ainda apontam para uma conta anterior (aguardando importação do backup). */
  totalEnvios: number;
  foraDaContaAtual: number;
  trocaModo: "manter" | "nova" | null;
  backupEm: string | null;
};

/** Conta os envios (chave de serviço; só números). */
export async function contarEnvios(contaAtual: string | null): Promise<{ total: number; foraDaContaAtual: number }> {
  const em = criarClienteAdminBruto().schema("emendas");
  const [todos, fora] = await Promise.all([
    em.from("documentos_enviados").select("id", { count: "exact", head: true }),
    contaAtual ? em.from("documentos_enviados").select("id", { count: "exact", head: true }).neq("conta_email", contaAtual) : Promise.resolve({ count: 0 }),
  ]);
  return { total: todos.count ?? 0, foraDaContaAtual: fora.count ?? 0 };
}

export type PastaStatus = { modulo: ModuloArmazenamento; nomeModulo: string; categoria: string; nome: string; nomePadrao: string; criada: boolean };

export type PastaArmazenamento = { modulo: string; categoria: string; pasta_id: string; nome: string };

export async function lerPastas(): Promise<PastaArmazenamento[]> {
  const hub = criarClienteAdminBruto().schema("hub");
  const { data, error } = await hub.from("armazenamento_pastas").select("modulo,categoria,pasta_id,nome");
  if (error) {
    console.error("[documentos:lerPastas]", error);
    throw new Error("Não foi possível ler as pastas de documentos.");
  }
  return (data as PastaArmazenamento[]) ?? [];
}

/** Id da pasta Drive de (módulo, categoria); `categoria` vazia = a pasta do próprio módulo. Nulo se ainda não preparada. */
export async function pastaDoModulo(modulo: ModuloArmazenamento, categoria: string = CATEGORIA_MODULO): Promise<string | null> {
  const todas = await lerPastas();
  return todas.find((p) => p.modulo === modulo && p.categoria === categoria)?.pasta_id ?? null;
}

export async function gravarPasta(p: PastaArmazenamento): Promise<void> {
  prontoMemo = null;
  const hub = criarClienteAdminBruto().schema("hub");
  const { error } = await hub.from("armazenamento_pastas").upsert({ ...p, atualizado_em: new Date().toISOString() });
  if (error) {
    console.error("[documentos:gravarPasta]", error);
    throw new Error("Não foi possível gravar a pasta.");
  }
}

/** Esquece todas as pastas (troca de conta ou desconexão). Não apaga nada no Drive. */
export async function limparPastas(): Promise<void> {
  prontoMemo = null;
  const hub = criarClienteAdminBruto().schema("hub");
  const { error } = await hub.from("armazenamento_pastas").delete().neq("modulo", "");
  if (error) {
    console.error("[documentos:limparPastas]", error);
    throw new Error("Não foi possível limpar as pastas.");
  }
}

export async function statusArmazenamento(): Promise<StatusArmazenamento> {
  const [cfg, google, gravadas] = [await lerConfig(), envGoogle(), await lerPastas().catch(() => [] as PastaArmazenamento[])];
  const pastas: PastaStatus[] = pastasPrevistas().map((p) => {
    const g = gravadas.find((x) => x.modulo === p.modulo && x.categoria === p.categoria);
    return { modulo: p.modulo, nomeModulo: MODULOS_ARMAZENAMENTO[p.modulo].nome, categoria: p.categoria, nome: g?.nome ?? p.nomePadrao, nomePadrao: p.nomePadrao, criada: !!g };
  });
  const envios = await contarEnvios(cfg?.conta_email ?? null).catch(() => ({ total: 0, foraDaContaAtual: 0 }));
  return {
    totalEnvios: envios.total,
    foraDaContaAtual: envios.foraDaContaAtual,
    trocaModo: cfg?.troca_modo ?? null,
    backupEm: cfg?.backup_em ?? null,
    configuradoNoServidor: !!google,
    conectado: !!cfg?.token_cifrado,
    email: cfg?.conta_email ?? null,
    pastaRaiz: cfg?.pasta_raiz_nome ?? null,
    pastasProntas: pastas.every((p) => p.criada),
    pastas,
    conectadoEm: cfg?.conectado_em ?? null,
    ultimoErro: cfg?.ultimo_erro ?? null,
  };
}

const cacheToken = new Map<string, { token: string; expiraEm: number }>();

/** Token de acesso do Drive conectado (renovado quando preciso). Lança se não houver conexão. */
export async function tokenDeAcesso(): Promise<{ token: string; cfg: ConfigArmazenamento }> {
  const google = envGoogle();
  if (!google) throw new Error("O Google Drive ainda não foi configurado neste ambiente.");
  const cfg = await lerConfig();
  if (!cfg?.token_cifrado) throw new Error("O Google Drive ainda não está conectado. Peça ao administrador em Configurações → Documentos.");
  const emCache = cacheToken.get(cfg.token_cifrado);
  if (emCache && emCache.expiraEm > Date.now()) return { token: emCache.token, cfg };
  try {
    const refresh = decifrar(cfg.token_cifrado, google.DOCUMENTOS_CHAVE_CRIPTO);
    const r = await renovarToken({ clientId: google.GOOGLE_OAUTH_CLIENT_ID, clientSecret: google.GOOGLE_OAUTH_CLIENT_SECRET }, refresh);
    cacheToken.set(cfg.token_cifrado, { token: r.accessToken, expiraEm: r.expiraEm });
    if (cfg.ultimo_erro) void gravarConfig({ ultimo_erro: null }).catch(() => undefined);
    return { token: r.accessToken, cfg };
  } catch (e) {
    void gravarConfig({ ultimo_erro: "A autorização do Google venceu ou foi retirada. Conecte o Drive de novo." }).catch(() => undefined);
    throw e;
  }
}

let prontoMemo: { valor: boolean; conta: string | null; ate: number } | null = null;

/**
 * Só um sim/não (e o e-mail da conta, para marcar arquivos da conta anterior): o detalhe da emenda usa para mostrar ou
 * esconder o envio. Não expõe pastas nem token. Guardado por 60 s na memória da instância (o detalhe é aberto muitas
 * vezes seguidas; a conexão quase nunca muda).
 */
export async function estadoDoArmazenamento(): Promise<{ pronto: boolean; conta: string | null }> {
  if (!envGoogle()) return { pronto: false, conta: null };
  if (prontoMemo && prontoMemo.ate > Date.now()) return { pronto: prontoMemo.valor, conta: prontoMemo.conta };
  const cfg = await lerConfig().catch(() => null);
  const pastas = cfg?.token_cifrado ? await lerPastas().catch(() => []) : [];
  const tem = (c: string) => pastas.some((p) => p.modulo === "emendas" && p.categoria === c);
  const valor = !!(cfg?.token_cifrado && tem("originais") && tem("internos"));
  const conta = cfg?.token_cifrado ? (cfg.conta_email ?? null) : null;
  prontoMemo = { valor, conta, ate: Date.now() + 60_000 };
  return { pronto: valor, conta };
}

export async function armazenamentoPronto(): Promise<boolean> {
  return (await estadoDoArmazenamento()).pronto;
}
