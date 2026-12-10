import "server-only";

import { cache } from "react";
import { createClient } from "@supabase/supabase-js";

import { envServidor } from "@/lib/env";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Database } from "@/types/database";

/**
 * Quem está agindo nesta requisição (id da sessão), para a auditoria saber o autor das escritas feitas com a chave
 * de serviço. Fora de uma requisição (agendador, rota sem sessão) devolve null e o registro fica como
 * "servidor_sem_autor". O banco só confia nesse cabeçalho quando o papel é service_role (ver hub.contexto_auditoria).
 */
const idDoAutor = cache(async (): Promise<string | null> => {
  try {
    const supabase = await criarClienteServidor();
    const { data } = await supabase.auth.getClaims();
    return (data?.claims?.sub as string | undefined) ?? null;
  } catch {
    return null;
  }
});

async function fetchComAutor(entrada: RequestInfo | URL, opcoes?: RequestInit): Promise<Response> {
  const id = await idDoAutor();
  if (!id) return fetch(entrada, opcoes);
  const headers = new Headers(opcoes?.headers);
  headers.set("x-autor-id", id);
  return fetch(entrada, { ...opcoes, headers });
}

/**
 * Cliente com a chave service_role: ignora RLS e acessa a Admin API do
 * Auth. Só no servidor (Server Actions, route handlers e `lib/dados/*`) e
 * sempre depois de uma checagem de perfil — ver `exigirAdminHub()` —, nunca
 * no cliente.
 */
export function criarClienteAdmin() {
  const env = envServidor();
  return createClient<Database, "hub">(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    db: { schema: "hub" },
    global: { fetch: fetchComAutor },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Mesma chave/projeto de `criarClienteAdmin()`, mas SEM schema fixo e sem
 * generics do `Database` (só `hub`) — para checagens de existência
 * cross-schema (`public`/`requerimentos`) na orquestração de aprovação de
 * solicitações de acesso, onde a sessão do admin do Hub não tem
 * necessariamente visibilidade de RLS sobre as tabelas desses apps.
 * Sempre usar `.schema("...")` explicitamente antes de `.from(...)`.
 */
export function criarClienteAdminBruto() {
  const env = envServidor();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    global: { fetch: fetchComAutor },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
