import { filtrosDaUrl, PainelAuditoria } from "@/components/auditoria/painel-auditoria";
import { listarAuditoria, listarPessoasAuditoria } from "@/lib/dados/auditoria";

export const dynamic = "force-dynamic";
export const metadata = { title: "Histórico de alterações · Configurações" };

/** Histórico de alterações de toda a plataforma (admin da Central). */
export default async function PaginaAuditoria({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const f = filtrosDaUrl(await searchParams);
  const [{ registros, limite, tabelas }, pessoas] = await Promise.all([listarAuditoria(f), listarPessoasAuditoria()]);
  return <PainelAuditoria f={f} registros={registros} limite={limite} tabelas={tabelas} pessoas={pessoas} base="/configuracoes/auditoria" comModulo exportar="/configuracoes/auditoria/exportar" />;
}
