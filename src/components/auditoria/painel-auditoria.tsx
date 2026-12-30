import { identificacao, mudancas, nomeDaTabela, nomeDoCampo, ROTULO_ACAO, ROTULO_ORIGEM, textoDoValor } from "@/lib/auditoria/diff";
import { FormularioFiltros } from "@/components/modulo/formulario-filtros";
import { MostrarMais } from "@/components/modulo/mostrar-mais";
import { MenuExportar } from "@/components/modulo/menu-exportar";
import { NOME_MODULO_AUDITORIA, type FiltrosAuditoria, type ModuloAuditoria, type RegistroAuditoria } from "@/lib/dados/auditoria";
import { ESTILO_CAMPO_PADRAO as CAMPO } from "@/lib/utils";


const COR_ACAO: Record<string, string> = { INSERT: "bg-emerald-50 text-emerald-800", UPDATE: "bg-sky-50 text-sky-800", DELETE: "bg-red-50 text-red-800" };

function dataHora(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Lê os filtros da URL (mesmos nomes em todas as telas de histórico). */
export function filtrosDaUrl(sp: Record<string, string | undefined>): FiltrosAuditoria {
  return {
    modulo: (sp.modulo as ModuloAuditoria) || undefined,
    acao: sp.acao || undefined,
    usuario: sp.usuario || undefined,
    origem: sp.origem || undefined,
    de: sp.de || undefined,
    ate: sp.ate || undefined,
    tabela: sp.tabela || undefined,
    registro: sp.registro || undefined,
  };
}

/** Histórico de alterações: quem, quando, de onde e o que mudou. Mesmo desenho na Central e em cada módulo. */
export function PainelAuditoria({
  f,
  registros,
  limite,
  tabelas,
  pessoas,
  base,
  comModulo,
  exportar,
}: {
  f: FiltrosAuditoria;
  registros: RegistroAuditoria[];
  limite: number;
  tabelas: string[];
  pessoas: { id: string; nome: string }[];
  base: string;
  comModulo: boolean;
  /** Endereço do relatório (só na Central): leva os mesmos filtros da tela, sem o limite de 300. */
  exportar?: string;
}) {
  const algumFiltro = Object.values(f).some(Boolean);
  const hrefRelatorio = (formato: string) => {
    const p = new URLSearchParams({ formato });
    for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
    return `${exportar}?${p.toString()}`;
  };

  const selects: { name: keyof FiltrosAuditoria; rotulo: string; opcoes: [string, string][] }[] = [
    ...(comModulo ? [{ name: "modulo" as const, rotulo: "Módulo", opcoes: Object.entries(NOME_MODULO_AUDITORIA) }] : []),
    { name: "acao", rotulo: "Ação", opcoes: Object.entries(ROTULO_ACAO) },
    { name: "usuario", rotulo: "Pessoa", opcoes: pessoas.map((p) => [p.id, p.nome]) },
    { name: "origem", rotulo: "Origem", opcoes: [...Object.entries(ROTULO_ORIGEM), ["sem", "Sem origem (antigos)"]] },
    { name: "tabela", rotulo: "Tabela", opcoes: [...new Set([...tabelas, ...(f.tabela ? [f.tabela] : [])])].map((t) => [t, nomeDaTabela(t)]) },
  ];

  return (
    <section>
      <FormularioFiltros
        className="grid grid-cols-2 items-end gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 sm:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))]"
        limpar={{ href: base, className: "text-sm text-slate-500 hover:underline", visivel: algumFiltro }}
      >
        {selects.map((c) => (
          <label key={c.name} className="flex min-w-0 flex-col gap-1 text-xs text-slate-500">
            {c.rotulo}
            <select name={c.name} defaultValue={f[c.name] ?? ""} className={`${CAMPO} h-9 w-full`}>
              <option value="">Todos</option>
              {c.opcoes.map(([v, r]) => (
                <option key={v} value={v}>{r}</option>
              ))}
            </select>
          </label>
        ))}
        <label className="flex flex-col gap-1 text-xs text-slate-500">
          De
          <input type="date" name="de" defaultValue={f.de ?? ""} className={`${CAMPO} h-9 w-full`} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-500">
          Até
          <input type="date" name="ate" defaultValue={f.ate ?? ""} className={`${CAMPO} h-9 w-full`} />
        </label>
        {f.registro && <input type="hidden" name="registro" value={f.registro} />}
      </FormularioFiltros>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {registros.length} {registros.length === 1 ? "alteração" : "alterações"}
          {registros.length >= limite && ` (as ${limite} mais recentes; use os filtros para ver as anteriores)`}
        </p>
        {exportar && (
          <MenuExportar
            rotulo="Relatório"
            opcoes={[
              { rotulo: "Excel (.xlsx)", detalhe: "Com os filtros acima, até 5.000 alterações", href: hrefRelatorio("xlsx") },
              { rotulo: "PDF", detalhe: "Com os filtros acima", href: hrefRelatorio("pdf") },
              { rotulo: "CSV", detalhe: "Para abrir em outras planilhas", href: hrefRelatorio("csv") },
            ]}
          />
        )}
      </div>

      <MostrarMais key={hrefRelatorio("")} como="ol" inicial={40} nome="alterações" className="mt-2 divide-y divide-slate-200/70 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {registros.length === 0 && <li className="px-4 py-10 text-center text-sm text-slate-600">Nenhuma alteração para os filtros escolhidos.</li>}
        {registros.map((r) => {
          const lista = mudancas(r.acao, r.antes, r.depois);
          const ident = identificacao(r.antes, r.depois);
          return (
            <li key={r.chave}>
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-2 text-sm hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                  <span className="w-[8.5rem] shrink-0 tabular-nums text-xs text-slate-500">{dataHora(r.em)}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.75rem] font-semibold ${COR_ACAO[r.acao] ?? "bg-slate-100 text-slate-700"}`}>
                    {ROTULO_ACAO[r.acao] ?? r.acao}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {comModulo && <span className="font-medium text-cataguases-marinho">{NOME_MODULO_AUDITORIA[r.modulo]} · </span>}
                    <span className="text-slate-600">{nomeDaTabela(r.tabela)}</span>
                    {ident && <span className="text-slate-700"> · {ident}</span>}
                    {r.acao === "UPDATE" && lista.length > 0 && (
                      <span className="text-slate-500"> · {lista.slice(0, 3).map((m) => nomeDoCampo(m.campo)).join(", ")}{lista.length > 3 ? ` +${lista.length - 3}` : ""}</span>
                    )}
                  </span>
                  <span className="hidden shrink-0 truncate text-xs text-slate-600 sm:block sm:max-w-[14rem]" title={r.origem ? ROTULO_ORIGEM[r.origem] : undefined}>
                    {r.usuarioNome ?? (r.origem === "agendador" ? "Rotina automática" : r.origem === "sql" ? "Manutenção no banco" : "Sem autor registrado")}
                  </span>
                </summary>
                <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs">
                  <p className="text-slate-500">
                    {r.origem ? ROTULO_ORIGEM[r.origem] ?? r.origem : "Origem não registrada (alteração anterior a 10/12/2026)"}
                    {r.motivo && <> · Motivo: <span className="text-slate-700">{r.motivo}</span></>}
                    {r.registroId && <> · Registro <span className="font-mono">{r.registroId.slice(0, 8)}</span></>}
                  </p>
                  {lista.length === 0 ? (
                    <p className="mt-1 text-slate-500">Sem diferença nos campos (só datas de controle).</p>
                  ) : (
                    <table className="mt-1.5 w-full table-fixed">
                      <tbody>
                        {lista.map((m) => (
                          <tr key={m.campo} className="align-top">
                            <td className="w-[11rem] py-0.5 pr-2 text-slate-500">{nomeDoCampo(m.campo)}</td>
                            <td className="break-words py-0.5">
                              {r.acao !== "INSERT" && <span className="text-slate-500 line-through decoration-slate-300">{textoDoValor(m.antes)}</span>}
                              {r.acao === "UPDATE" && <span className="px-1.5 text-slate-400">→</span>}
                              {r.acao !== "DELETE" && <span className="text-slate-800">{textoDoValor(m.depois)}</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </MostrarMais>
    </section>
  );
}
