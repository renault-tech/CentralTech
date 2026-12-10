import { filtrosDaUrl, PainelAuditoria } from "@/components/auditoria/painel-auditoria";
import { listarAuditoriaDoModulo, pessoasDosRegistros } from "@/lib/dados/auditoria";

export const dynamic = "force-dynamic";
export const metadata = { title: "Histórico de alterações" };

/** Histórico de alterações do módulo (gestor; a RLS da auditoria decide). */
export default async function PaginaAuditoria({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const f = filtrosDaUrl(await searchParams);
  const { registros, limite, tabelas } = await listarAuditoriaDoModulo("emendas", f);
  return (
    <PainelAuditoria f={f} registros={registros} limite={limite} tabelas={tabelas} pessoas={pessoasDosRegistros(registros)} base="/emendas/configuracoes/auditoria" comModulo={false} />
  );
}
