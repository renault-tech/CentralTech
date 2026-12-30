import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "@/types/database";

/** Cliente Supabase para uso em Client Components (navegador). */
export function criarClienteNavegador() {
  // Lidas direto (sem o validador do servidor): o zod sozinho dobrava o tamanho deste pedaço no navegador.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !chave) throw new Error("Endereço ou chave pública do Supabase não configurados.");
  return createBrowserClient<Database, "hub">(
    url,
    chave,
    // Mesmo projeto Supabase do App-Compras/Requerimentos — este app expõe só
    // o schema `hub` (não `public` nem `requerimentos`).
    { db: { schema: "hub" } }
  );
}
