"use client";

import * as React from "react";
import { Check, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";

import { Campo, CLASSE_BOTAO, CLASSE_BOTAO_COMPACTO, CLASSE_BOTAO_SECUNDARIO, Mensagem } from "@/components/modulo/ui";
import { useDialogos } from "@/components/ui/dialogos";
import { concluirPrazo, criarPrazosDoModelo, removerPrazo, salvarPrazo } from "@/lib/emendas/ciclo/actions";
import { agruparPorArea, AREAS, DEPENDEM_DA_LOA, estadoDoPrazo, NOME_AREA, type Area, type EstadoPrazo, type Prazo } from "@/lib/emendas/ciclo/prazos";
import type { Resultado } from "@/lib/emendas/actions";
import { dataBr } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";

const ESTILO: Record<EstadoPrazo, { ponto: string; texto: string }> = {
  concluido: { ponto: "bg-emerald-600", texto: "text-green-800" },
  vencido: { ponto: "bg-red-600", texto: "font-semibold text-red-700" },
  hoje: { ponto: "bg-red-600", texto: "font-semibold text-red-700" },
  proximo: { ponto: "bg-amber-500", texto: "font-semibold text-amber-800" },
  em_curso: { ponto: "bg-[color:var(--modulo)]", texto: "text-slate-700" },
  futuro: { ponto: "bg-slate-300", texto: "text-slate-600" },
};

const CAMPO = "min-h-10 w-full rounded-[0.625rem] border border-slate-300 bg-white px-2.5 text-sm text-cataguases-marinho outline-none focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25 sm:min-h-9";

type Edicao = { id: string | null; area: Area; titulo: string; baseLegal: string; inicio: string; fim: string };

/** Prazos do exercício por área responsável: cada área acha os seus, com o que vence primeiro no alto. */
export function PrazosPorArea({ ano, prazos, hoje, gestor, temLoa, areaInicial }: { ano: number; prazos: Prazo[]; hoje: string; gestor: boolean; temLoa: boolean; areaInicial?: Area | null }) {
  const { confirmar } = useDialogos();
  const [area, setArea] = React.useState<Area | "todas">(areaInicial ?? "todas");
  const [edicao, setEdicao] = React.useState<Edicao | null>(null);
  const [msg, setMsg] = React.useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [ocupado, iniciar] = React.useTransition();

  const executar = (fn: () => Promise<Resultado>, depois?: () => void) =>
    iniciar(async () => {
      setMsg(null);
      const r = await fn();
      if (!r.sucesso) return setMsg({ tipo: "erro", texto: r.erro });
      if (r.aviso) setMsg({ tipo: "ok", texto: r.aviso });
      depois?.();
    });

  const grupos = agruparPorArea(prazos);
  // Todas as áreas: uma lista só, do que vence primeiro ao último (o que já foi feito fica no fim).
  const vistos = prazos.filter((p) => area === "todas" || p.area === area).sort((a, b) => Number(!!a.concluido_em) - Number(!!b.concluido_em) || a.fim.localeCompare(b.fim));

  return (
    <section aria-labelledby="titulo-prazos" className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white" data-tour="prazos-ciclo">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-2.5">
        <h2 id="titulo-prazos" className="min-w-0 flex-1 text-[0.9375rem] font-semibold text-cataguases-marinho">
          Prazos por área
        </h2>
        {gestor && (
          <button type="button" className={CLASSE_BOTAO_COMPACTO} onClick={() => setEdicao({ id: null, area: area === "todas" ? "secretarias" : area, titulo: "", baseLegal: "", inicio: "", fim: "" })}>
            <Plus className="mr-1 h-3.5 w-3.5" aria-hidden /> Prazo
          </button>
        )}
      </div>

      {grupos.length > 1 && (
        <div className="flex flex-wrap gap-1.5 px-4 pt-3" role="group" aria-label="Escolher a área">
          {(["todas", ...grupos.map((g) => g.area)] as (Area | "todas")[]).map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={area === a}
              onClick={() => setArea(a)}
              className={cn(
                "min-h-10 rounded-full border px-3 py-0.5 text-xs font-medium transition-colors sm:min-h-7",
                area === a ? "border-transparent bg-[color:var(--modulo-texto)] text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              )}
            >
              {a === "todas" ? "Todas" : NOME_AREA[a]}
            </button>
          ))}
        </div>
      )}

      {edicao && (
        <form
          className="mx-4 mt-3 flex flex-col gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3"
          onSubmit={(ev) => {
            ev.preventDefault();
            executar(() => salvarPrazo({ id: edicao.id, ano, area: edicao.area, titulo: edicao.titulo, baseLegal: edicao.baseLegal, inicio: edicao.inicio || null, fim: edicao.fim }), () => setEdicao(null));
          }}
        >
          <Campo rotulo="O que precisa ser feito" htmlFor="pz-titulo">
            <input id="pz-titulo" required minLength={3} maxLength={200} className={CAMPO} value={edicao.titulo} onChange={(e) => setEdicao({ ...edicao, titulo: e.target.value })} />
          </Campo>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2.5">
            <Campo rotulo="Área" htmlFor="pz-area">
              <select id="pz-area" className={CAMPO} value={edicao.area} onChange={(e) => setEdicao({ ...edicao, area: e.target.value as Area })}>
                {AREAS.map((a) => (
                  <option key={a} value={a}>
                    {NOME_AREA[a]}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Começa em (opcional)" htmlFor="pz-ini">
              <input id="pz-ini" type="date" className={CAMPO} value={edicao.inicio} onChange={(e) => setEdicao({ ...edicao, inicio: e.target.value })} />
            </Campo>
            <Campo rotulo="Vence em" htmlFor="pz-fim">
              <input id="pz-fim" type="date" required className={CAMPO} value={edicao.fim} onChange={(e) => setEdicao({ ...edicao, fim: e.target.value })} />
            </Campo>
          </div>
          <Campo rotulo="Base legal (opcional)" htmlFor="pz-base">
            <input id="pz-base" maxLength={300} className={CAMPO} value={edicao.baseLegal} onChange={(e) => setEdicao({ ...edicao, baseLegal: e.target.value })} />
          </Campo>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={CLASSE_BOTAO} disabled={ocupado}>
              Salvar prazo
            </button>
            <button type="button" className={CLASSE_BOTAO_SECUNDARIO} onClick={() => setEdicao(null)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      {msg && (
        <div className="px-4 pt-3">
          <Mensagem tipo={msg.tipo}>{msg.texto}</Mensagem>
        </div>
      )}

      {prazos.length === 0 && !edicao ? (
        <div className="flex flex-col items-start gap-2 px-4 py-5 text-sm text-slate-600">
          <p>Nenhum prazo em {ano} ainda.</p>
          {gestor && (
            <button type="button" className={CLASSE_BOTAO} disabled={ocupado} onClick={() => executar(() => criarPrazosDoModelo(ano))}>
              Criar os prazos do ano
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2 px-4 pb-3 pt-1.5">
          <ul className="flex flex-col divide-y divide-slate-200/70">
            {vistos.map((p) => {
              const e = estadoDoPrazo(p, hoje);
              return (
                <li key={p.id} className="group relative flex items-start gap-2.5 py-2">
                  <span aria-hidden className={cn("mt-1.5 h-2 w-2 flex-none rounded-full", ESTILO[e.estado].ponto)} />
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-[0.8125rem] leading-snug", p.concluido_em ? "text-slate-600" : "font-medium text-cataguases-marinho")}>{p.titulo}</p>
                    <p className="text-xs leading-snug text-slate-600">
                      {area === "todas" && <span className="font-medium">{NOME_AREA[p.area]} · </span>}
                      <span className={ESTILO[e.estado].texto}>{e.texto}</span>
                      <span className="tabular-nums"> · até {dataBr(p.fim)}</span>
                      {!temLoa && !p.concluido_em && DEPENDEM_DA_LOA.has(p.chave) && <span title="A LOA ainda não foi publicada. A data muda sozinha quando a publicação for informada."> (estimado)</span>}
                      {area !== "todas" && p.base_legal && <span className="block text-slate-500">{p.base_legal}</span>}
                    </p>
                  </div>
                  {gestor && (
                    <span className="flex flex-none gap-0.5 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:absolute [@media(hover:hover)]:right-0 [@media(hover:hover)]:top-1.5 [@media(hover:hover)]:rounded-[0.625rem] [@media(hover:hover)]:bg-white [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:shadow-sm focus-within:!pointer-events-auto focus-within:!opacity-100 group-hover:!pointer-events-auto group-hover:!opacity-100">
                      <BotaoIcone rotulo={p.concluido_em ? `Reabrir: ${p.titulo}` : `Concluir: ${p.titulo}`} ocupado={ocupado} aoClicar={() => executar(() => concluirPrazo({ id: p.id, concluidoEm: p.concluido_em ? null : hoje }))}>
                        {p.concluido_em ? <RotateCcw className="h-3.5 w-3.5" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />}
                      </BotaoIcone>
                      <BotaoIcone rotulo={`Editar: ${p.titulo}`} ocupado={ocupado} aoClicar={() => setEdicao({ id: p.id, area: p.area, titulo: p.titulo, baseLegal: p.base_legal ?? "", inicio: p.inicio ?? "", fim: p.fim })}>
                        <Pencil className="h-3.5 w-3.5" aria-hidden />
                      </BotaoIcone>
                      <BotaoIcone
                        rotulo={`Apagar: ${p.titulo}`}
                        ocupado={ocupado}
                        aoClicar={async () => {
                          if (await confirmar({ titulo: "Apagar este prazo?", mensagem: p.titulo, rotuloConfirmar: "Apagar", tom: "perigo" })) executar(() => removerPrazo(p.id));
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </BotaoIcone>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          {gestor && prazos.length > 0 && !prazos.some((p) => p.chave === "comunicar_camara") && (
            <p className="text-xs text-slate-600">
              <button type="button" className="font-medium text-[color:var(--modulo-tinta)] underline-offset-2 hover:underline" disabled={ocupado} onClick={() => executar(() => criarPrazosDoModelo(ano))}>
                Criar os prazos de análise e remanejamento
              </button>
              {!temLoa && " com a data estimada da LOA"}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function BotaoIcone({ rotulo, ocupado, aoClicar, children }: { rotulo: string; ocupado: boolean; aoClicar: () => void; children: React.ReactNode }) {
  return (
    <button type="button" title={rotulo.split(":")[0]} aria-label={rotulo} disabled={ocupado} onClick={aoClicar} className="grid h-10 w-9 place-items-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-cataguases-marinho disabled:opacity-50 sm:h-7 sm:w-7">
      {children}
    </button>
  );
}
