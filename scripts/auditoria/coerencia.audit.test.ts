/**
 * Auditoria de coerência das regras do Emendas contra os DADOS REAIS (só leitura).
 * Roda o MESMO carregador e o MESMO motor das telas (`calcularEmendasDoExercicio` e `calcularDaEmenda`), com uma conta
 * de leitura. Não grava nada. Só roda com AUDITORIA_EMAIL e AUDITORIA_SENHA no ambiente (nunca no repositório):
 *   AUDITORIA_EMAIL=... AUDITORIA_SENHA=... npx vitest run scripts/auditoria
 */
import { describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { writeFileSync } from "node:fs";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: (fn: () => unknown) => fn, revalidateTag: () => {}, updateTag: () => {}, revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {} }), headers: async () => new Headers() }));
vi.mock("@/lib/supabase/server", () => ({
  criarClienteServidor: async () => ({ auth: { getClaims: async () => ({ data: null }), getSession: async () => ({ data: { session: null } }), getUser: async () => ({ data: { user: null } }) } }),
}));

const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://nfijlzndlioefayctbsh.supabase.co";
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const EMAIL = process.env.AUDITORIA_EMAIL;
const SENHA = process.env.AUDITORIA_SENHA;
const SAIDA = process.env.AUDITORIA_SAIDA;

let TOKEN = "";
vi.mock("@/lib/supabase/admin", () => ({
  // Sem a chave de serviço: lê o Compras com o token da própria conta de leitura (a RLS decide).
  criarClienteAdminBruto: () => createClient(URL_SB, ANON, { global: { headers: { Authorization: `Bearer ${TOKEN}` } }, auth: { persistSession: false } }),
  criarClienteAdmin: () => createClient(URL_SB, ANON, { db: { schema: "hub" }, global: { headers: { Authorization: `Bearer ${TOKEN}` } }, auth: { persistSession: false } }),
}));

describe.skipIf(!EMAIL || !SENHA || !ANON)("coerência das regras com os dados reais", () => {
  it("lista × emenda aberta × invariantes", { timeout: 900_000 }, async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = URL_SB;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ANON;
    const sb = createClient(URL_SB, ANON, { auth: { persistSession: false } });
    const { data, error } = await sb.auth.signInWithPassword({ email: EMAIL!, password: SENHA! });
    if (error) throw error;
    TOKEN = data.session!.access_token;

    const { clienteFixo } = await import("@/lib/emendas/cache-dados");
    const dados = await import("@/lib/emendas/dados");
    const { calcularEmendasDoExercicio, calcularDaEmenda } = await import("@/lib/emendas/calculos");
    const { verificarCoerencia } = await import("@/lib/emendas/coerencia");

    const relatorio = await clienteFixo.run({ token: TOKEN }, async () => {
      const ano = Number(process.env.AUDITORIA_ANO ?? 2026);
      const { exercicio } = await dados.resolverExercicio(String(ano));
      const emendas = await dados.listarEmendasEmCache(exercicio!.ano);
      const lista = await calcularEmendasDoExercicio(emendas, exercicio!);
      const problemas: { numero: number; origem: string; texto: string }[] = [];
      for (const e of emendas) {
        const daLista = lista.get(e.id)!;
        const aberta = await calcularDaEmenda(e.id);
        for (const p of verificarCoerencia(e, daLista)) problemas.push({ numero: e.numero, origem: "lista", texto: p });
        if (!aberta) { problemas.push({ numero: e.numero, origem: "aberta", texto: "não carregou" }); continue; }
        for (const p of verificarCoerencia(e, aberta)) problemas.push({ numero: e.numero, origem: "aberta", texto: p });
        if (daLista.conformidadeEmFalta.join() !== aberta.conformidadeEmFalta.join()) problemas.push({ numero: e.numero, origem: "lista×aberta", texto: `conformidade: ${daLista.conformidadeEmFalta} ≠ ${aberta.conformidadeEmFalta}` });
        const chaves = (c: typeof daLista) => c.pendencias.filter((p) => !p.justificativa).map((p) => p.regra).sort().join(" | ");
        if (chaves(daLista) !== chaves(aberta)) problemas.push({ numero: e.numero, origem: "lista×aberta", texto: `lista: [${chaves(daLista)}] · aberta: [${chaves(aberta)}]` });
        const fas = (c: typeof daLista) => c.fases.map((f) => `${f.fase.chave}=${f.situacao}${f.parcial ? "~" : ""}`).join(",");
        if (fas(daLista) !== fas(aberta)) problemas.push({ numero: e.numero, origem: "lista×aberta", texto: `fases diferentes: ${fas(daLista)} ≠ ${fas(aberta)}` });
        const docs = (c: typeof daLista) => c.documentosFaltando.map((d) => d.tipo).sort().join(",");
        if (docs(daLista) !== docs(aberta)) problemas.push({ numero: e.numero, origem: "lista×aberta", texto: `documentos faltando: ${docs(daLista)} ≠ ${docs(aberta)}` });
      }
      const pendTot = [...lista.values()].reduce((t, c) => t + c.pendencias.filter((p) => !p.justificativa).length, 0);
      return { emendas: emendas.length, pendencias: pendTot, problemas, detalhe: [...lista.entries()].map(([id, c]) => ({ numero: emendas.find((x) => x.id === id)!.numero, pendencias: c.pendencias.filter((p) => !p.justificativa).map((p) => ({ regra: p.regra, titulo: p.titulo, detalhe: p.detalhe })), faltando: c.documentosFaltando.map((d) => d.tipo), conf: c.conformidadeEmFalta, suspensa: c.suspensa })) };
    });
    if (SAIDA) writeFileSync(SAIDA, JSON.stringify(relatorio, null, 1));
    console.log(`emendas: ${relatorio.emendas} · pendências abertas: ${relatorio.pendencias} · problemas: ${relatorio.problemas.length}`);
    for (const p of relatorio.problemas.slice(0, 80)) console.log(`  nº ${p.numero} [${p.origem}] ${p.texto}`);
    expect(relatorio.emendas).toBeGreaterThan(0);
  });
});
