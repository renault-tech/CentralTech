import { z } from "zod";

import type { Escolha } from "@/components/transparencia/boletim";
import { ConfirmarBoletim, PreferenciasBoletim } from "@/components/transparencia/confirmar-boletim";
import { COLUNAS_ASSINANTE, type Assinante } from "@/lib/emendas/boletim-envio";
import { anosDoPortal, dadosDoPortal } from "@/lib/emendas/portal";
import { criarClienteAdminBruto } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: "Boletim das emendas · Portal da Transparência · Prefeitura de Cataguases", robots: { index: false }, referrer: "no-referrer" as const };

/** Confirmar, cancelar ou mudar as preferências do boletim. O token do e-mail é a chave: o endereço da pessoa nunca aparece na tela. */
export default async function PaginaBoletim({ searchParams }: { searchParams: Promise<{ acao?: string; t?: string }> }) {
  const { acao, t = "" } = await searchParams;
  if (acao !== "preferencias") return <ConfirmarBoletim acao={acao === "cancelar" ? "cancelar" : "confirmar"} token={t} />;
  const [{ data: a }, anos] = await Promise.all([
    z.uuid().safeParse(t).success
      ? criarClienteAdminBruto().schema("emendas").from("portal_assinantes").select(COLUNAS_ASSINANTE).eq("token", t).not("confirmado_em", "is", null).is("cancelado_em", null).maybeSingle<Assinante>()
      : Promise.resolve({ data: null }),
    anosDoPortal(),
  ]);
  const ano = a?.emenda_ano && anos.includes(a.emenda_ano) ? a.emenda_ano : anos[0];
  const linhas = ano ? await dadosDoPortal(ano) : [];
  const unicos = (f: (l: (typeof linhas)[number]) => string) => [...new Set(linhas.map(f))].sort((x, y) => x.localeCompare(y, "pt-BR"));
  const inicial: Escolha | null = a
    ? {
        oque: a.emenda_numero ? "emenda" : a.vereador ? "vereador" : a.secretaria ? "secretaria" : "todas",
        vereador: a.vereador ?? "",
        secretaria: a.secretaria ?? "",
        emenda: a.emenda_numero ? String(a.emenda_numero) : "",
        frequencia: a.frequencia === "semanal" ? "semanal" : "diaria",
      }
    : null;
  return <PreferenciasBoletim token={t} inicial={inicial} vereadores={unicos((l) => l.vereador)} secretarias={unicos((l) => l.secretaria)} numeros={linhas.map((l) => l.numero)} ano={ano ?? new Date().getFullYear()} />;
}
