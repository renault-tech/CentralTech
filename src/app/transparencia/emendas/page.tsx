import { Suspense } from "react";
import type { Metadata } from "next";

import { PortalEmendas } from "@/components/transparencia/portal-emendas";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { objetoResumido } from "@/lib/emendas/objeto-resumido";
import { anosDoPortal, metaDoPortal, nomesDasEtapas, pacoteDoPortal } from "@/lib/emendas/portal";
import { brl } from "@/lib/emendas/regras";

export const dynamic = "force-dynamic";
type Busca = Promise<{ ano?: string; previa?: string; emenda?: string }>;

/** Link de uma emenda compartilhado (WhatsApp, e-mail…) mostra a própria emenda; só com exercício publicado. */
export async function generateMetadata({ searchParams }: { searchParams: Busca }): Promise<Metadata> {
  const { ano: anoParam, emenda } = await searchParams;
  const base: Metadata = {
    title: "Emendas impositivas · Portal da Transparência · Prefeitura de Cataguases",
    description: "Acompanhe, sem senha, as emendas impositivas dos vereadores de Cataguases: valor, beneficiário, execução, empenhos e pagamentos, atualizados automaticamente.",
    openGraph: { title: "Emendas impositivas · Prefeitura de Cataguases", description: "Cada real indicado pelos vereadores, do orçamento ao pagamento.", type: "website", locale: "pt_BR" },
  };
  const anos = emenda ? await anosDoPortal() : [];
  const ano = anos.includes(Number(anoParam)) ? Number(anoParam) : anos[0];
  const l = ano ? (await pacoteDoPortal(ano)).linhas.find((x) => x.numero === Number(emenda)) : undefined;
  if (!l) return base;
  const titulo = `Emenda nº ${l.numero}/${l.ano}: ${objetoResumido(l.objeto)}`;
  const description = `${l.vereador} · ${brl(l.valor)} · ${brl(l.pago)} pagos · ${l.secretaria}`;
  return { title: `${titulo} · Prefeitura de Cataguases`, description, openGraph: { title: titulo, description, type: "article", locale: "pt_BR" } };
}

/**
 * Portal público (sem login). Só mostra exercícios publicados por um gestor em /emendas/portal.
 * `?previa=1` com sessão do módulo Emendas mostra também o que ainda não foi publicado.
 */
export default async function PaginaPortal({ searchParams }: { searchParams: Busca }) {
  const { ano: anoParam, previa: previaParam } = await searchParams;
  const previa = previaParam === "1" && (await obterContextoEmendas()).situacao === "ok";
  const anos = await anosDoPortal({ incluirNaoPublicados: previa });
  const ano = anos.includes(Number(anoParam)) ? Number(anoParam) : anos[0];
  if (!ano) return <EmPreparacao />;
  const [pacote, etapas, meta] = await Promise.all([pacoteDoPortal(ano), nomesDasEtapas(), metaDoPortal(ano)]);
  return (
    <Suspense>
      <PortalEmendas
        linhas={pacote.linhas}
        versao={pacote.versao}
        geradoEm={pacote.geradoEm}
        etapas={etapas}
        ano={ano}
        anos={anos}
        previa={previa}
        meta={{
          cota: meta?.cota ?? 0,
          saudeMinPct: meta?.saudeMinPct ?? 50,
          leiLoa: meta?.leiLoa ?? null,
          dataLoa: meta?.dataLoa ?? null,
          municipio: meta?.municipio ?? null,
          unidadeParlamentar: meta?.unidadeParlamentar ?? null,
          publicadoEm: meta?.publicadoEm ?? null,
        }}
      />
    </Suspense>
  );
}

function EmPreparacao() {
  return (
    <div className="portal-raiz flex items-center justify-center px-4 py-24">
      <div className="max-w-lg text-center">
        <p className="text-[0.8125rem] text-[var(--p-tinta-3)]">Prefeitura de Cataguases · Transparência</p>
        <h1 className="pt-serif mt-3 text-3xl font-semibold text-[var(--p-tinta)]">Emendas impositivas</h1>
        <p className="mt-3 text-[0.9375rem] leading-relaxed text-[var(--p-tinta-2)]">
          As informações do exercício estão sendo conferidas pela gestão e serão publicadas em breve nesta página.
        </p>
      </div>
    </div>
  );
}
