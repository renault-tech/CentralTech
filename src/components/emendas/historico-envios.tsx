import Link from "next/link";
import { CheckCircle2, Undo2 } from "lucide-react";
import { ROTULO_DRIVE } from "@/lib/emendas/documentos-drive";
import type { EnvioListado } from "@/lib/emendas/dados-envios";

const quando = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }) : "—");

/** Histórico dos documentos já decididos: o que foi devolvido (com o motivo) e o que foi aprovado. Cada movimento também vai ao histórico da emenda. */
export function HistoricoEnvios({ envios, gestor }: { envios: EnvioListado[]; gestor: boolean }) {
  if (envios.length === 0) return null;
  const devolvidos = envios.filter((e) => e.status === "devolvido").length;
  return (
    <section className="rounded-xl border border-slate-200 bg-white" aria-label="Devoluções e decisões recentes">
      <header className="flex flex-wrap items-baseline gap-x-3 border-b border-slate-200 px-4 py-3">
        <h2 className="text-sm font-semibold text-cataguases-marinho">Devoluções e decisões recentes</h2>
        <span className="text-xs text-slate-500">
          {devolvidos} {devolvidos === 1 ? "devolvido" : "devolvidos"} · {envios.length - devolvidos} {envios.length - devolvidos === 1 ? "aprovado" : "aprovados"}
        </span>
      </header>
      <ul className="divide-y divide-slate-100">
        {envios.map((e) => {
          const devolvido = e.status === "devolvido";
          return (
            <li key={e.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-3">
              <span className="mt-0.5 flex-none">{devolvido ? <Undo2 className="h-4 w-4 text-red-700" aria-label="Devolvido" /> : <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-label="Aprovado" />}</span>
              <div className="min-w-0 flex-1 basis-64">
                <p className="text-sm text-cataguases-marinho">
                  <span className={devolvido ? "font-semibold text-red-800" : "font-semibold text-emerald-800"}>{devolvido ? "Devolvido" : "Aprovado"}</span> · {ROTULO_DRIVE[e.tipo as keyof typeof ROTULO_DRIVE] ?? e.tipo}
                  {e.item_nome ? ` (${e.item_nome})` : ""} ·{" "}
                  {e.emenda_numero != null ? (
                    <Link href={`/emendas/${e.emenda_id}`} className="font-medium text-[#5B3FA8] hover:underline">
                      emenda nº {e.emenda_numero}
                    </Link>
                  ) : (
                    "emenda"
                  )}
                </p>
                <p className="truncate text-[0.6875rem] text-slate-500" title={e.nome}>
                  {e.nome}
                </p>
                {devolvido && <p className="mt-1 rounded-md bg-red-50 px-2 py-1 text-xs text-red-800">Motivo: {e.motivo ?? "não informado"}</p>}
              </div>
              <div className="text-right text-xs text-slate-600">
                <p>
                  {devolvido ? "Devolvido" : "Aprovado"} em {quando(e.decidido_em)}
                  {gestor && e.decisor_nome ? ` por ${e.decisor_nome}` : ""}
                </p>
                <p className="text-slate-500">
                  Enviado em {quando(e.enviado_em)}
                  {e.autor_nome ? ` por ${e.autor_nome}` : ""}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
