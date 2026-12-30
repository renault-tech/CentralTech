"use client";

import * as React from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { AnexoDoCiclo } from "@/components/emendas/ciclo/anexo";
import { useExecutar } from "@/components/emendas/ciclo/editor-leis";
import { OpcoesDeRegra } from "@/components/emendas/ciclo/seletor-regras";
import { Campo, CLASSE_BOTAO, CLASSE_BOTAO_COMPACTO, CLASSE_BOTAO_SECUNDARIO, Mensagem, Selo } from "@/components/modulo/ui";
import { useDialogos } from "@/components/ui/dialogos";
import { copiarDoAnoAnterior, mudarSituacaoEntendimento, removerEntendimento, salvarEntendimento, sugerirEntendimentos } from "@/lib/emendas/ciclo/actions";
import { NOME_DA_REGRA } from "@/lib/emendas/ciclo/catalogo-regras";
import { impedimentoParaVigorar, NOME_EFEITO, NOME_ORIGEM, ORIGENS, REGRAS_DISPENSAVEIS, type EfeitoEntendimento, type Entendimento, type OrigemEntendimento } from "@/lib/emendas/ciclo/entendimentos";
import { TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import { NOME_GRAVIDADE, type Gravidade } from "@/lib/emendas/pendencias";
import { dataBr } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";
import type { TipoExecucao } from "@/types/emendas";

const CAMPO = "min-h-10 w-full rounded-[0.625rem] border border-slate-300 bg-white px-2.5 text-sm text-cataguases-marinho outline-none focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25 sm:min-h-9";
const SITUACAO = { vigente: { nome: "Em vigor", tom: "verde" }, rascunho: { nome: "Rascunho", tom: "ambar" }, revogado: { nome: "Revogado", tom: "neutro" } } as const;
const ORDEM = { vigente: 0, rascunho: 1, revogado: 2 } as const;

type Form = { id: string | null; origem: OrigemEntendimento; titulo: string; texto: string; efeito: EfeitoEntendimento; regra: string; escopoTipo: TipoExecucao | ""; gravidade: Gravidade | ""; documentoNumero: string; documentoData: string };
const VAZIO: Form = { id: null, origem: "procuradoria", titulo: "", texto: "", efeito: "informativo", regra: "", escopoTipo: "", gravidade: "", documentoNumero: "", documentoData: "" };

function efeitoEmPalavras(e: Entendimento): string {
  const alvo = e.regra ? `“${NOME_DA_REGRA[e.regra] ?? e.regra}”` : null;
  const onde = e.escopo_tipo ? `, só em ${TIPOS_EXECUCAO[e.escopo_tipo].nome.toLowerCase()}` : "";
  if (e.efeito === "dispensa") return `Dispensa a cobrança ${alvo}${onde}`;
  if (e.efeito === "gravidade") return `A cobrança ${alvo} passa a ter gravidade ${e.gravidade ? NOME_GRAVIDADE[e.gravidade].toLowerCase() : ""}${onde}`;
  return alvo ? `Orienta a cobrança ${alvo}${onde}` : "Orientação geral";
}

/** Entendimentos do exercício: o que a Procuradoria e o Controle Interno decidiram, com o parecer e o efeito na plataforma. */
export function EditorEntendimentos({ ano, lista, contagem, temAnterior }: { ano: number; lista: Entendimento[]; contagem: Record<string, number>; temAnterior: boolean }) {
  const { confirmar } = useDialogos();
  const { ocupado, msg, executar } = useExecutar();
  const [form, setForm] = React.useState<Form | null>(null);
  const ordenada = [...lista].sort((a, b) => ORDEM[a.situacao] - ORDEM[b.situacao] || a.titulo.localeCompare(b.titulo, "pt-BR"));

  async function vigorar(e: Entendimento) {
    const n = e.regra ? contagem[e.regra] ?? 0 : 0;
    const efeito = e.efeito === "dispensa" ? ` ${n ? `${n} ${n === 1 ? "emenda deixa" : "emendas deixam"} de mostrar essa cobrança agora.` : "A cobrança deixa de aparecer nas emendas do exercício."}` : "";
    if (await confirmar({ titulo: "Colocar em vigor?", mensagem: `${efeitoEmPalavras(e)}, em ${ano}.${efeito}`, rotuloConfirmar: "Colocar em vigor" })) executar(() => mudarSituacaoEntendimento({ id: e.id, situacao: "vigente" }));
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm font-semibold text-cataguases-marinho">Exercício {ano}</p>
        <button type="button" className={CLASSE_BOTAO} onClick={() => setForm(VAZIO)}>
          <Plus className="h-4 w-4" aria-hidden /> Novo entendimento
        </button>
        {temAnterior && (
          <button type="button" className={CLASSE_BOTAO_SECUNDARIO} disabled={ocupado} onClick={() => executar(() => copiarDoAnoAnterior(ano))}>
            Trazer de {ano - 1}
          </button>
        )}
        <button type="button" className={CLASSE_BOTAO_SECUNDARIO} disabled={ocupado} onClick={() => executar(() => sugerirEntendimentos(ano))}>
          Incluir rascunhos sugeridos
        </button>
      </div>
      {msg && <Mensagem tipo={msg.tipo}>{msg.texto}</Mensagem>}
      {form && <FormEntendimento key={form.id ?? "novo"} ano={ano} inicial={form} aoFechar={() => setForm(null)} />}

      {lista.length === 0 && !form ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-6 text-sm text-slate-600">
          Nenhum entendimento em {ano}. Registre aqui o que a Procuradoria e o Controle Interno decidiram: a orientação passa a aparecer junto da cobrança em cada emenda.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white empty:hidden">
          {ordenada.map((e) => {
            const motivo = e.situacao === "rascunho" ? impedimentoParaVigorar(e) : null;
            return (
              <li key={e.id} className={cn("flex flex-col gap-2 px-4 py-3.5", e.situacao === "revogado" && "opacity-70")}>
                <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5">
                  <div className="min-w-0 flex-1 basis-64">
                    <h2 className="text-sm font-semibold text-cataguases-marinho">{e.titulo}</h2>
                    <p className="text-xs text-slate-600">
                      {[NOME_ORIGEM[e.origem], e.documento_numero, e.documento_data && dataBr(e.documento_data)].filter(Boolean).join(" · ")}
                      {e.copiado_de && " · veio do ano anterior"}
                    </p>
                  </div>
                  <Selo tom={SITUACAO[e.situacao].tom}>{SITUACAO[e.situacao].nome}</Selo>
                </div>
                <p className="max-w-[75ch] whitespace-pre-line text-[0.8125rem] leading-relaxed text-slate-700">{e.texto}</p>
                <p className="text-[0.8125rem] font-medium text-cataguases-marinho">{efeitoEmPalavras(e)}.</p>
                <div className="flex flex-wrap items-center gap-2">
                  {e.situacao === "vigente" ? (
                    <button type="button" className={CLASSE_BOTAO_COMPACTO} disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: "Revogar este entendimento?", mensagem: "A cobrança volta a valer como antes. O registro fica no histórico.", rotuloConfirmar: "Revogar", tom: "perigo" })) executar(() => mudarSituacaoEntendimento({ id: e.id, situacao: "revogado" })); }}>
                      Revogar
                    </button>
                  ) : (
                    <button type="button" className={CLASSE_BOTAO_COMPACTO} disabled={ocupado || !!motivo} onClick={() => void vigorar(e)}>
                      Colocar em vigor
                    </button>
                  )}
                  <AnexoDoCiclo alvo="entendimento" id={e.id} arquivo={e.arquivo_nome} />
                  <button type="button" className={CLASSE_BOTAO_COMPACTO} aria-label={`Editar ${e.titulo}`} onClick={() => setForm({ id: e.id, origem: e.origem, titulo: e.titulo, texto: e.texto, efeito: e.efeito, regra: e.regra ?? "", escopoTipo: e.escopo_tipo ?? "", gravidade: e.gravidade ?? "", documentoNumero: e.documento_numero ?? "", documentoData: e.documento_data ?? "" })}>
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                  </button>
                  {e.situacao === "rascunho" && (
                    <button type="button" className={CLASSE_BOTAO_COMPACTO} aria-label={`Apagar ${e.titulo}`} disabled={ocupado} onClick={async () => { if (await confirmar({ titulo: "Apagar este rascunho?", mensagem: e.titulo, rotuloConfirmar: "Apagar", tom: "perigo" })) executar(() => removerEntendimento(e.id)); }}>
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  )}
                  {motivo && <span className="text-xs text-amber-800">{motivo}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function FormEntendimento({ ano, inicial, aoFechar }: { ano: number; inicial: Form; aoFechar: () => void }) {
  const [f, setF] = React.useState(inicial);
  const { ocupado, msg, executar } = useExecutar();
  return (
    <form
      className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        executar(() => salvarEntendimento({ id: f.id, ano, origem: f.origem, titulo: f.titulo, texto: f.texto, efeito: f.efeito, regra: f.regra || null, escopoTipo: f.escopoTipo || null, gravidade: f.gravidade || null, documentoNumero: f.documentoNumero, documentoData: f.documentoData || null }), aoFechar);
      }}
    >
      <h2 className="text-sm font-semibold text-cataguases-marinho">{f.id ? "Editar entendimento" : `Novo entendimento em ${ano}`}</h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3">
        <Campo rotulo="De quem é" htmlFor="et-origem">
          <select id="et-origem" className={CAMPO} value={f.origem} onChange={(e) => setF({ ...f, origem: e.target.value as OrigemEntendimento })}>
            {ORIGENS.map((o) => (
              <option key={o} value={o}>{NOME_ORIGEM[o]}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="Número do parecer" htmlFor="et-num">
          <input id="et-num" maxLength={80} placeholder="Parecer 878/2026" className={CAMPO} value={f.documentoNumero} onChange={(e) => setF({ ...f, documentoNumero: e.target.value })} />
        </Campo>
        <Campo rotulo="Data do parecer" htmlFor="et-data">
          <input id="et-data" type="date" className={CAMPO} value={f.documentoData} onChange={(e) => setF({ ...f, documentoData: e.target.value })} />
        </Campo>
      </div>
      <Campo rotulo="Título" htmlFor="et-titulo">
        <input id="et-titulo" required minLength={5} maxLength={200} className={CAMPO} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} />
      </Campo>
      <Campo rotulo="Entendimento" htmlFor="et-texto" dica="É este texto que as secretarias vão ler ao lado da cobrança.">
        <textarea id="et-texto" required minLength={10} maxLength={6000} rows={5} className={cn(CAMPO, "py-2")} value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} />
      </Campo>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3">
        <Campo rotulo="O que muda na plataforma" htmlFor="et-efeito">
          <select id="et-efeito" className={CAMPO} value={f.efeito} onChange={(e) => { const efeito = e.target.value as EfeitoEntendimento; setF({ ...f, efeito, regra: efeito === "dispensa" && !REGRAS_DISPENSAVEIS.includes(f.regra) ? "" : f.regra }); }}>
            {(Object.keys(NOME_EFEITO) as EfeitoEntendimento[]).map((k) => (
              <option key={k} value={k}>{NOME_EFEITO[k]}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo={f.efeito === "informativo" ? "Cobrança (opcional)" : "Cobrança"} htmlFor="et-regra">
          <select id="et-regra" required={f.efeito !== "informativo"} className={CAMPO} value={f.regra} onChange={(e) => setF({ ...f, regra: e.target.value })}>
            <option value="">{f.efeito === "informativo" ? "Orientação geral" : "Escolha"}</option>
            <OpcoesDeRegra so={f.efeito === "dispensa" ? REGRAS_DISPENSAVEIS : undefined} />
          </select>
        </Campo>
        <Campo rotulo="Vale para" htmlFor="et-tipo">
          <select id="et-tipo" className={CAMPO} value={f.escopoTipo} onChange={(e) => setF({ ...f, escopoTipo: e.target.value as TipoExecucao | "" })}>
            <option value="">Todas as emendas</option>
            {(["direta", "osc", "ente"] as const).map((t) => (
              <option key={t} value={t}>{TIPOS_EXECUCAO[t].nome}</option>
            ))}
          </select>
        </Campo>
        {f.efeito === "gravidade" && (
          <Campo rotulo="Nova gravidade" htmlFor="et-grav">
            <select id="et-grav" required className={CAMPO} value={f.gravidade} onChange={(e) => setF({ ...f, gravidade: e.target.value as Gravidade | "" })}>
              <option value="">Escolha</option>
              {(["alta", "media", "baixa"] as const).map((g) => (
                <option key={g} value={g}>{NOME_GRAVIDADE[g]}</option>
              ))}
            </select>
          </Campo>
        )}
      </div>
      {f.efeito === "dispensa" && <p className="text-xs text-slate-600">Só entram aqui as cobranças que um entendimento pode dispensar. As que vêm direto da lei, como pagar acima do empenho, não aparecem.</p>}
      {msg && <Mensagem tipo={msg.tipo}>{msg.texto}</Mensagem>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={CLASSE_BOTAO} disabled={ocupado}>{ocupado ? "Salvando…" : "Salvar rascunho"}</button>
        <button type="button" className={CLASSE_BOTAO_SECUNDARIO} onClick={aoFechar}>Cancelar</button>
      </div>
    </form>
  );
}
