"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";

import { AnexoDoCiclo } from "@/components/emendas/ciclo/anexo";
import { SeletorRegras } from "@/components/emendas/ciclo/seletor-regras";
import { Campo, CLASSE_BOTAO, CLASSE_BOTAO_COMPACTO, CLASSE_BOTAO_SECUNDARIO, Mensagem, Selo } from "@/components/modulo/ui";
import { useDialogos } from "@/components/ui/dialogos";
import type { Resultado } from "@/lib/emendas/actions";
import { carregarNormasDeReferencia, copiarDoAnoAnterior, removerNorma, salvarNorma } from "@/lib/emendas/ciclo/actions";
import { CATALOGO_REGRAS, NOME_DA_REGRA } from "@/lib/emendas/ciclo/catalogo-regras";
import type { NormaComDispositivos } from "@/lib/emendas/ciclo/dados";
import { dataBr } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";
import type { TipoNorma } from "@/types/emendas";

const NOME_TIPO: Record<TipoNorma, string> = { lom: "Lei Orgânica", ppa: "PPA", ldo: "LDO", loa: "LOA", decreto: "Decreto", tce: "Tribunal de Contas", mpc: "Ministério Público de Contas", federal: "Norma federal", outra: "Outra" };
const ORDEM: TipoNorma[] = ["loa", "ldo", "ppa", "lom", "decreto", "tce", "mpc", "federal", "outra"];
/** O que cada tipo de norma costuma definir na plataforma: diz o que procurar ao ler o texto. */
const DEFINE: Partial<Record<TipoNorma, string>> = { loa: "publicação, número da lei, cota por vereador e valor aprovado", ldo: "prazos de análise e de remanejamento", lom: "percentual das emendas, parte da saúde e limite de restos a pagar", ppa: "programa e ação de cada emenda", decreto: "último dia para empenhar" };
const CAMPO = "min-h-10 w-full rounded-[0.625rem] border border-slate-300 bg-white px-2.5 text-sm text-cataguases-marinho outline-none focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25 sm:min-h-9";

type Disp = { referencia: string; texto: string; regras: string[] };
type Form = { id: string | null; tipo: TipoNorma; titulo: string; numero: string; data: string; ementa: string; link: string; conferida: boolean; dispositivos: Disp[] };

export function useExecutar() {
  const [ocupado, iniciar] = React.useTransition();
  const [msg, setMsg] = React.useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const executar = (fn: () => Promise<Resultado>, depois?: () => void) =>
    iniciar(async () => {
      setMsg(null);
      const r = await fn();
      if (!r.sucesso) return setMsg({ tipo: "erro", texto: r.erro });
      if (r.aviso) setMsg({ tipo: "ok", texto: r.aviso });
      depois?.();
    });
  return { ocupado, msg, executar };
}

/** Leis e normas do exercício. Cada artigo diz a que cobranças da plataforma ele dá base, com quantas emendas estão nela agora. */
export function EditorLeis({ ano, normas, contagem, temAnterior }: { ano: number; normas: NormaComDispositivos[]; contagem: Record<string, number>; temAnterior: boolean }) {
  const { confirmar } = useDialogos();
  const { ocupado, msg, executar } = useExecutar();
  const [form, setForm] = React.useState<Form | null>(null);
  const [aberta, setAberta] = React.useState<string | null>(null);
  const lista = [...normas].sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo) || a.titulo.localeCompare(b.titulo, "pt-BR"));
  const ligadas = new Set(normas.flatMap((n) => n.dispositivos.flatMap((d) => d.regras)));
  const semBase = CATALOGO_REGRAS.filter((r) => !ligadas.has(r.chave) && (contagem[r.chave] ?? 0) > 0);

  const editar = (n: NormaComDispositivos): Form => ({ id: n.id, tipo: n.tipo, titulo: n.titulo, numero: n.numero ?? "", data: n.data ?? "", ementa: n.ementa ?? "", link: n.link ?? "", conferida: !!n.conferida_em, dispositivos: n.dispositivos.map((d) => ({ referencia: d.referencia, texto: d.texto, regras: d.regras })) });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm font-semibold text-cataguases-marinho">Exercício {ano}</p>
        <button type="button" className={CLASSE_BOTAO} onClick={() => setForm({ id: null, tipo: "ldo", titulo: "", numero: "", data: "", ementa: "", link: "", conferida: false, dispositivos: [] })}>
          <Plus className="h-4 w-4" aria-hidden /> Nova norma
        </button>
        {temAnterior && (
          <button type="button" className={CLASSE_BOTAO_SECUNDARIO} disabled={ocupado} onClick={() => executar(() => copiarDoAnoAnterior(ano))}>
            Trazer de {ano - 1}
          </button>
        )}
        <button type="button" className={CLASSE_BOTAO_SECUNDARIO} disabled={ocupado} onClick={() => executar(() => carregarNormasDeReferencia(ano))}>
          Carregar normas de referência
        </button>
      </div>
      {msg && <Mensagem tipo={msg.tipo}>{msg.texto}</Mensagem>}
      {form && <FormNorma key={form.id ?? "nova"} ano={ano} inicial={form} aoFechar={() => setForm(null)} />}

      {lista.length === 0 && !form && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-sm text-slate-600">
          Nenhuma norma em {ano}. Comece pelas de referência: elas vêm com os artigos já ligados às cobranças da plataforma e marcadas como “a conferir”.
        </p>
      )}

      <ul className="flex flex-col divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white empty:hidden">
        {lista.map((n) => {
          const aberto = aberta === n.id;
          return (
            <li key={n.id}>
              <div className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3">
                <button type="button" aria-expanded={aberto} onClick={() => setAberta(aberto ? null : n.id)} className="flex min-w-0 flex-1 basis-64 items-start gap-2 text-left">
                  <ChevronDown aria-hidden className={cn("mt-0.5 h-4 w-4 flex-none text-slate-500 transition-transform motion-reduce:transition-none", !aberto && "-rotate-90")} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-cataguases-marinho">{n.titulo}</span>
                    <span className="block text-xs text-slate-600">
                      {[NOME_TIPO[n.tipo], n.numero, n.data && `de ${dataBr(n.data)}`, `${n.dispositivos.length} ${n.dispositivos.length === 1 ? "artigo" : "artigos"}`].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
                <span className="flex flex-wrap items-center gap-2">
                  {n.conferida_em ? <Selo tom="verde">Conferida</Selo> : <Selo tom="ambar">A conferir</Selo>}
                  {n.link && (
                    <a href={n.link} target="_blank" rel="noreferrer" className={CLASSE_BOTAO_COMPACTO}>
                      <ExternalLink className="mr-1 h-3.5 w-3.5" aria-hidden /> Texto oficial
                    </a>
                  )}
                  <AnexoDoCiclo alvo="norma" id={n.id} arquivo={n.arquivo_nome} />
                  <button type="button" className={CLASSE_BOTAO_COMPACTO} aria-label={`Editar ${n.titulo}`} onClick={() => setForm(editar(n))}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className={CLASSE_BOTAO_COMPACTO}
                    aria-label={`Retirar ${n.titulo}`}
                    disabled={ocupado}
                    onClick={async () => {
                      if (await confirmar({ titulo: "Retirar esta norma do exercício?", mensagem: `${n.titulo}: os artigos ligados às cobranças também saem.`, rotuloConfirmar: "Retirar", tom: "perigo" })) executar(() => removerNorma(n.id));
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </span>
              </div>
              {aberto && (
                <div className="border-t border-slate-100 px-4 pb-4 pt-3 text-[0.8125rem] sm:pl-10">
                  {n.ementa && <p className="mb-2 text-slate-700">{n.ementa}</p>}
                  {DEFINE[n.tipo] && <p className="mb-3 text-slate-600">Pode definir: {DEFINE[n.tipo]}.</p>}
                  {n.dispositivos.length === 0 ? (
                    <p className="text-slate-600">Nenhum artigo destacado ainda. Edite a norma para incluir os que tratam das emendas.</p>
                  ) : (
                    <ul className="flex flex-col gap-3">
                      {n.dispositivos.map((d) => (
                        <li key={d.id}>
                          <p className="text-slate-700">
                            <b className="font-semibold text-cataguases-marinho">{d.referencia}.</b> {d.texto}
                          </p>
                          {d.regras.length > 0 && (
                            <p className="mt-1 flex flex-wrap gap-1.5">
                              {d.regras.map((r) => (
                                <Cobranca key={r} regra={r} n={contagem[r] ?? 0} ano={ano} />
                              ))}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {semBase.length > 0 && normas.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <h2 className="text-sm font-semibold text-cataguases-marinho">Cobranças em aberto sem artigo ligado em {ano}</h2>
          <p className="mt-0.5 text-xs text-slate-600">A plataforma cobra, mas nenhuma norma cadastrada deste exercício diz por quê.</p>
          <p className="mt-2 flex flex-wrap gap-1.5">
            {semBase.map((r) => (
              <Cobranca key={r.chave} regra={r.chave} n={contagem[r.chave]} ano={ano} />
            ))}
          </p>
        </section>
      )}
    </div>
  );
}

/** Cobrança ligada ao artigo: com emendas nela agora, leva à lista filtrada. */
function Cobranca({ regra, n, ano }: { regra: string; n: number; ano: number }) {
  const nome = NOME_DA_REGRA[regra] ?? regra;
  const classe = "inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium";
  if (!n) return <span className={cn(classe, "bg-slate-100 text-slate-600")}>{nome}</span>;
  return (
    <Link href={`/emendas/pendencias?ano=${ano}&r=${regra}`} className={cn(classe, "bg-amber-100 text-amber-900 hover:brightness-95")}>
      {nome} <b className="tabular-nums">{n}</b>
      <span className="sr-only">{n === 1 ? "emenda" : "emendas"}</span>
    </Link>
  );
}

function FormNorma({ ano, inicial, aoFechar }: { ano: number; inicial: Form; aoFechar: () => void }) {
  const [f, setF] = React.useState(inicial);
  const { ocupado, msg, executar } = useExecutar();
  const mudaDisp = (i: number, d: Partial<Disp>) => setF({ ...f, dispositivos: f.dispositivos.map((x, j) => (j === i ? { ...x, ...d } : x)) });
  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        executar(() => salvarNorma({ ...f, ano, data: f.data || null }), aoFechar);
      }}
    >
      <h2 className="text-sm font-semibold text-cataguases-marinho">{f.id ? "Editar norma" : `Nova norma em ${ano}`}</h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3">
        <Campo rotulo="Tipo" htmlFor="nm-tipo">
          <select id="nm-tipo" className={CAMPO} value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoNorma })}>
            {ORDEM.map((t) => (
              <option key={t} value={t}>{NOME_TIPO[t]}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Nome" htmlFor="nm-titulo">
          <input id="nm-titulo" required minLength={3} maxLength={200} className={CAMPO} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} />
        </Campo>
        <Campo rotulo="Número" htmlFor="nm-num">
          <input id="nm-num" maxLength={80} placeholder="Lei 5.138/2025" className={CAMPO} value={f.numero} onChange={(e) => setF({ ...f, numero: e.target.value })} />
        </Campo>
        <Campo rotulo="Data" htmlFor="nm-data">
          <input id="nm-data" type="date" className={CAMPO} value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
        </Campo>
      </div>
      <Campo rotulo="Do que trata (opcional)" htmlFor="nm-ementa">
        <input id="nm-ementa" maxLength={2000} className={CAMPO} value={f.ementa} onChange={(e) => setF({ ...f, ementa: e.target.value })} />
      </Campo>
      <Campo rotulo="Endereço do texto oficial (opcional)" htmlFor="nm-link">
        <input id="nm-link" type="url" maxLength={500} placeholder="https://" className={CAMPO} value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} />
      </Campo>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-[0.8125rem] font-semibold text-slate-700">Artigos que tratam das emendas</legend>
        {f.dispositivos.map((d, i) => (
          <div key={i} className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 md:grid-cols-[11rem_minmax(0,1fr)]">
            <Campo rotulo="Artigo" htmlFor={`nd-ref-${i}`}>
              <input id={`nd-ref-${i}`} required maxLength={80} placeholder="Art. 49, § 3º" className={CAMPO} value={d.referencia} onChange={(e) => mudaDisp(i, { referencia: e.target.value })} />
              <button type="button" className="mt-1 self-start text-xs font-medium text-red-700 hover:underline" onClick={() => setF({ ...f, dispositivos: f.dispositivos.filter((_, j) => j !== i) })}>
                Tirar artigo
              </button>
            </Campo>
            <div className="flex min-w-0 flex-col gap-2.5">
              <Campo rotulo="O que diz" htmlFor={`nd-txt-${i}`}>
                <textarea id={`nd-txt-${i}`} required minLength={5} maxLength={4000} rows={2} className={cn(CAMPO, "py-2")} value={d.texto} onChange={(e) => mudaDisp(i, { texto: e.target.value })} />
              </Campo>
              <Campo rotulo="Cobranças que se apoiam nele" htmlFor={`nd-reg-${i}`}>
                <SeletorRegras id={`nd-reg-${i}`} valor={d.regras} aoMudar={(regras) => mudaDisp(i, { regras })} />
              </Campo>
            </div>
          </div>
        ))}
        <button type="button" className={cn(CLASSE_BOTAO_SECUNDARIO, "self-start")} onClick={() => setF({ ...f, dispositivos: [...f.dispositivos, { referencia: "", texto: "", regras: [] }] })}>
          <Plus className="h-4 w-4" aria-hidden /> Artigo
        </button>
      </fieldset>

      <label className="flex cursor-pointer items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" className="mt-0.5 h-4 w-4 flex-none accent-[color:var(--modulo-tinta)]" checked={f.conferida} onChange={(e) => setF({ ...f, conferida: e.target.checked })} />
        Conferi os artigos com o texto publicado
      </label>
      {msg && <Mensagem tipo={msg.tipo}>{msg.texto}</Mensagem>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={CLASSE_BOTAO} disabled={ocupado}>{ocupado ? "Salvando…" : "Salvar norma"}</button>
        <button type="button" className={CLASSE_BOTAO_SECUNDARIO} onClick={aoFechar}>Cancelar</button>
      </div>
    </form>
  );
}
