"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";

import { AreaTrabalhoLista, type OrdemLista } from "@/components/modulo/area-trabalho-lista";
import { Bloco, Campos } from "@/components/modulo/resumo-ui";
import { CLASSE_BOTAO, CLASSE_BOTAO_COMPACTO, Mensagem, Selo } from "@/components/modulo/ui";
import { registrarAvaliacao } from "@/lib/emendas/ciclo/actions-remessas";
import { NOME_CRUZADA, NOME_RESULTADO, ROTULO_CRUZADO, type ResultadoAvaliacao, type SituacaoCruzada } from "@/lib/emendas/ciclo/cruzamento";
import { NOME_ORIGEM } from "@/lib/emendas/ciclo/entendimentos";
import type { LinhaPreparacao } from "@/lib/emendas/ciclo/linhas";
import { NOME_AREA } from "@/lib/emendas/ciclo/prazos";
import { NOME_GRAVIDADE_PRE, REGRAS_PRE, type AreaApontamento } from "@/lib/emendas/ciclo/pre-avaliacao";
import { TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import type { Gravidade } from "@/lib/emendas/pendencias";
import { brl, dataBr } from "@/lib/emendas/regras";
import type { ColunaCsv } from "@/lib/modulo/csv";
import type { Dimensao, Medida } from "@/lib/modulo/area-trabalho";
import { brlCurto } from "@/lib/moeda";
import { cn } from "@/lib/utils";

const COR_GRAVIDADE: Record<Gravidade | "nada", string> = { alta: "#DC2626", media: "#D97706", baixa: "#2563EB", nada: "#059669" };
const COR_SITUACAO: Record<SituacaoCruzada, string> = { mantida: "#94A3B8", ajustada: "#0E7490", remanejada: "#6B4FBB", impedida: "#DC2626", incluida: "#059669", retirada: "#475569" };
const AREAS: AreaApontamento[] = ["secretarias", "procuradoria", "controle_interno", "contabilidade"];

const devedoras = (l: LinhaPreparacao) => AREAS.filter((a) => !l.avaliacoes.some((v) => v.area === a) && (a === "secretarias" || l.apontamentos.some((x) => x.area === a)));

const dims: Dimensao<LinhaPreparacao>[] = [
  { chave: "gravidade", rotulo: "Pré-avaliação", param: "g", valores: (l) => [{ chave: l.pior ?? "nada", rotulo: l.pior ? NOME_GRAVIDADE_PRE[l.pior] : "Sem apontamento", cor: COR_GRAVIDADE[l.pior ?? "nada"] }], ordem: ["alta", "media", "baixa", "nada"] },
  { chave: "regra", rotulo: "Apontamento", param: "r", valores: (l) => [...new Set(l.apontamentos.map((a) => a.regra))].map((r) => ({ chave: r, rotulo: REGRAS_PRE[r] })) },
  { chave: "avaliacao", rotulo: "Falta avaliar", param: "av", valores: (l) => { const f = devedoras(l); return f.length ? f.map((a) => ({ chave: `falta_${a}`, rotulo: NOME_AREA[a] })) : [{ chave: "completa", rotulo: "Avaliação completa", cor: "#059669" }]; } },
  { chave: "situacao", rotulo: "Depois da devolutiva", param: "sit", valores: (l) => [{ chave: l.situacao, rotulo: NOME_CRUZADA[l.situacao], cor: COR_SITUACAO[l.situacao] }], ordem: ["impedida", "remanejada", "ajustada", "incluida", "retirada", "mantida"] },
  { chave: "secretaria", rotulo: "Secretaria", param: "sec", valores: (l) => [{ chave: l.secretariaId, rotulo: l.secretaria }] },
  { chave: "vereador", rotulo: "Vereador", param: "v", valores: (l) => [{ chave: String(l.vereadorNumero), rotulo: l.vereador }] },
  { chave: "tipo", rotulo: "Tipo", param: "t", valores: (l) => [{ chave: l.tipo, rotulo: TIPOS_EXECUCAO[l.tipo].nome, cor: TIPOS_EXECUCAO[l.tipo].cor }] },
];
const medidas: Medida<LinhaPreparacao>[] = [{ chave: "valor", rotulo: "Valor", titulo: "Valor das emendas", valor: (l) => l.valor, dinheiro: true }];
const peso = (l: LinhaPreparacao) => (l.pior === "alta" ? 0 : l.pior === "media" ? 1 : l.pior === "baixa" ? 2 : 3);
const ordens: OrdemLista<LinhaPreparacao>[] = [
  { chave: "gravidade", rotulo: "Mais graves primeiro", comparar: (a, b) => peso(a) - peso(b) || a.numero - b.numero },
  { chave: "numero", rotulo: "Número", comparar: (a, b) => a.numero - b.numero },
  { chave: "valor", rotulo: "Maior valor", comparar: (a, b) => b.valor - a.valor },
];
const colunas: ColunaCsv<LinhaPreparacao>[] = [
  { titulo: "Emenda", valor: (l) => l.numero },
  { titulo: "Vereador", valor: (l) => l.vereador },
  { titulo: "Secretaria", valor: (l) => l.secretaria },
  { titulo: "Destinação", valor: (l) => l.beneficiario },
  { titulo: "Objeto", valor: (l) => l.objeto },
  { titulo: "Valor", valor: (l) => l.valor },
  { titulo: "Pré-avaliação", valor: (l) => (l.pior ? NOME_GRAVIDADE_PRE[l.pior] : "Sem apontamento") },
  { titulo: "Apontamentos", valor: (l) => l.apontamentos.map((a) => `${a.titulo}: ${a.detalhe}`).join(" | ") },
  { titulo: "Avaliações", valor: (l) => l.avaliacoes.map((a) => `${NOME_AREA[a.area]}: ${NOME_RESULTADO[a.resultado]}${a.texto ? ` (${a.texto})` : ""}`).join(" | ") },
  { titulo: "Depois da devolutiva", valor: (l) => NOME_CRUZADA[l.situacao] },
];

function renderLinha(l: LinhaPreparacao) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="line-clamp-2 text-[0.875rem] font-medium leading-snug text-cataguases-marinho">
          <span className="tabular-nums text-slate-500">{l.numero}</span> {l.objeto}
        </p>
        <p className="mt-0.5 truncate text-xs text-slate-600">
          {l.secretaria} · {l.vereador}
        </p>
        <p className="mt-1 flex flex-wrap gap-1">
          {l.pior && <Selo tom={l.pior === "alta" ? "vermelho" : l.pior === "media" ? "ambar" : "azul"}>{l.apontamentos[0].titulo}{l.apontamentos.length > 1 ? ` e mais ${l.apontamentos.length - 1}` : ""}</Selo>}
          {l.situacao !== "mantida" && <Selo tom={l.situacao === "impedida" ? "vermelho" : "neutro"}>{NOME_CRUZADA[l.situacao]}</Selo>}
          {l.alerta && <Selo tom="ambar">Divergência</Selo>}
        </p>
      </div>
      <p className="flex-none text-right text-[0.8125rem] font-semibold tabular-nums text-cataguases-marinho">{brlCurto(l.valor)}</p>
    </div>
  );
}

/** Quem pode avaliar por qual área vem da página; as funções de linha são de módulo, então viaja por contexto. */
const PermissaoAvaliar = React.createContext<{ ano: number; camaraId: string; areas: AreaApontamento[]; secretarias: string[] | null }>({ ano: 0, camaraId: "", areas: [], secretarias: [] });

function renderResumo(l: LinhaPreparacao) {
  return <ResumoLinha key={l.numero} l={l} />;
}

function ResumoLinha({ l }: { l: LinhaPreparacao }) {
  const { areas, secretarias } = React.useContext(PermissaoAvaliar);
  const minhas = areas.filter((a) => a !== "secretarias" || secretarias === null || secretarias.includes(l.secretariaId));
  return (
    <div className="flex flex-col gap-4">
      <Bloco titulo={l.apontamentos.length ? "Apontamentos" : undefined}>
        {l.apontamentos.length === 0 ? (
          <p className="text-sm text-slate-700">Nada a apontar nesta emenda. A avaliação das áreas continua valendo.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {l.apontamentos.map((a) => (
              <li key={a.regra} className="text-[0.8125rem] leading-snug">
                <p className="flex items-start gap-2 font-medium text-cataguases-marinho">
                  <span aria-hidden className="mt-1.5 h-2 w-2 flex-none rounded-full" style={{ background: COR_GRAVIDADE[a.gravidade] }} />
                  <span>
                    {a.titulo} <span className="font-normal text-slate-600">· {NOME_GRAVIDADE_PRE[a.gravidade]} · {NOME_AREA[a.area]}</span>
                  </span>
                </p>
                <p className="mt-0.5 pl-4 text-slate-700">{a.detalhe}</p>
                {a.bases.length > 0 && (
                  <details className="mt-1 pl-4 text-xs text-slate-600">
                    <summary className="cursor-pointer font-medium text-[color:var(--modulo-tinta)]">
                      <BookOpen className="mr-1 inline h-3.5 w-3.5 align-[-2px]" aria-hidden />
                      {a.bases[0].referencia}{a.bases.length > 1 ? ` e mais ${a.bases.length - 1}` : ""}
                    </summary>
                    <ul className="mt-1 flex flex-col gap-1">
                      {a.bases.map((b) => (
                        <li key={`${b.norma}${b.referencia}`}><b className="font-medium">{b.norma}, {b.referencia}.</b> {b.texto}</li>
                      ))}
                    </ul>
                  </details>
                )}
                {a.entendimentos.map((e) => (
                  <p key={e.id} className="mt-1 ml-4 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700">
                    <b className="font-medium">{NOME_ORIGEM[e.origem]}{e.documento ? ` (${e.documento})` : ""}:</b> {e.titulo}. {e.texto}
                  </p>
                ))}
              </li>
            ))}
          </ul>
        )}
        {l.dispensados.length > 0 && <p className="mt-2 text-xs text-slate-600">Dispensado por entendimento: {l.dispensados.map((d) => `${d.titulo} (${d.por})`).join("; ")}.</p>}
      </Bloco>

      {(l.mudancas.length > 0 || l.impedimento || l.alerta) && (
        <Bloco titulo="Depois da devolutiva">
          {l.impedimento && <p className="mb-2 text-[0.8125rem] text-red-800"><b className="font-semibold">Impedida.</b> {l.impedimento}</p>}
          {l.alerta && <p className="mb-2 text-[0.8125rem] text-amber-900">{l.alerta}</p>}
          <dl className="flex flex-col gap-1.5 text-[0.8125rem]">
            {l.mudancas.map((m) => (
              <div key={m.campo}>
                <dt className="text-xs text-slate-600">{ROTULO_CRUZADO[m.campo]}</dt>
                <dd className="break-words text-cataguases-marinho"><span className="text-slate-500 line-through">{m.antes}</span> {m.depois}</dd>
              </div>
            ))}
          </dl>
        </Bloco>
      )}

      <Bloco titulo="Avaliação das áreas">
        {l.avaliacoes.length > 0 && (
          <ul className="mb-3 flex flex-col gap-2 text-[0.8125rem]">
            {l.avaliacoes.map((a) => (
              <li key={a.area}>
                <b className="font-medium text-cataguases-marinho">{NOME_AREA[a.area]}:</b> <span className={cn(a.resultado === "impedimento" ? "font-medium text-red-700" : a.resultado === "ajuste" ? "font-medium text-amber-800" : "font-medium text-green-800")}>{NOME_RESULTADO[a.resultado]}</span>
                {a.texto && <span className="text-slate-700">. {a.texto}</span>}
                <span className="block text-xs text-slate-500">{a.autor ? `${a.autor}, ` : ""}{dataBr(a.em.slice(0, 10))}</span>
              </li>
            ))}
          </ul>
        )}
        {l.anteriores.length > 0 && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[0.8125rem] text-amber-950">
            <p className="font-medium">Avaliada na planilha anterior. Não vale mais: avalie de novo.</p>
            <ul className="mt-1 flex flex-col gap-1">
              {l.anteriores.map((a) => (
                <li key={a.area}>
                  {NOME_AREA[a.area]}: {NOME_RESULTADO[a.resultado].toLowerCase()}{a.texto ? `. ${a.texto}` : ""}{" "}
                  <span className="text-xs text-amber-900">({a.autor ? `${a.autor}, ` : ""}{dataBr(a.em.slice(0, 10))})</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {minhas.length > 0 ? <FormAvaliacao l={l} areas={minhas} /> : l.avaliacoes.length === 0 && l.anteriores.length === 0 && <p className="text-sm text-slate-600">Ainda sem avaliação.</p>}
      </Bloco>

      <Bloco titulo="Emenda">
        <Campos itens={[["Valor", brl(l.valor)], ["Tipo", TIPOS_EXECUCAO[l.tipo].nome], ["Destinação", l.beneficiario], ["Saúde", l.saude ? "Sim" : "Não"], ["Natureza", l.natureza], ["Ficha", l.ficha]]} />
        <p className="mt-3 whitespace-pre-line text-[0.8125rem] leading-relaxed text-slate-700">{l.descricao}</p>
      </Bloco>
    </div>
  );
}

function FormAvaliacao({ l, areas }: { l: LinhaPreparacao; areas: AreaApontamento[] }) {
  const { ano, camaraId } = React.useContext(PermissaoAvaliar);
  const primeira = areas.find((a) => devedoras(l).includes(a)) ?? areas[0];
  const [area, setArea] = React.useState<AreaApontamento>(primeira);
  const atual = l.avaliacoes.find((a) => a.area === area);
  const [resultado, setResultado] = React.useState<ResultadoAvaliacao | null>(atual?.resultado ?? null);
  const [texto, setTexto] = React.useState(atual?.texto ?? "");
  const [ocupado, iniciar] = React.useTransition();
  const [msg, setMsg] = React.useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const id = React.useId();
  const exigeTexto = resultado === "ajuste" || resultado === "impedimento";

  function trocarArea(a: AreaApontamento) {
    const v = l.avaliacoes.find((x) => x.area === a);
    setArea(a);
    setResultado(v?.resultado ?? null);
    setTexto(v?.texto ?? "");
    setMsg(null);
  }

  return (
    <form
      className="flex flex-col gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!resultado) return;
        iniciar(async () => {
          const r = await registrarAvaliacao({ ano, camaraId, numeros: [l.numero], area, resultado, texto });
          setMsg(r.sucesso ? { tipo: "ok", texto: r.aviso ?? "Avaliação registrada." } : { tipo: "erro", texto: r.erro });
        });
      }}
    >
      {areas.length > 1 ? (
        <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
          Avaliar por
          <select value={area} onChange={(e) => trocarArea(e.target.value as AreaApontamento)} className="min-h-10 rounded-[0.625rem] border border-slate-300 bg-white px-2 text-[0.8125rem] font-semibold text-cataguases-marinho sm:min-h-8">
            {areas.map((a) => (
              <option key={a} value={a}>{NOME_AREA[a]}</option>
            ))}
          </select>
        </label>
      ) : (
        <p className="text-xs font-medium text-slate-600">Avaliação: {NOME_AREA[area]}</p>
      )}
      <fieldset className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-1.5">
        <legend className="sr-only">Resultado</legend>
        {(["exequivel", "ajuste", "impedimento"] as const).map((r) => (
          <label key={r} className={cn("flex min-h-10 cursor-pointer items-center justify-center rounded-lg border px-2 py-1 text-center text-[0.8125rem] font-medium leading-tight transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[color:var(--modulo-tinta)]", resultado === r ? "border-transparent bg-[color:var(--modulo-texto)] text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100")}>
            <input type="radio" name={`${id}-r`} value={r} checked={resultado === r} onChange={() => setResultado(r)} className="sr-only" />
            {NOME_RESULTADO[r]}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
        {exigeTexto ? "Motivo" : "Observação (opcional)"}
        <textarea value={texto} maxLength={3000} rows={exigeTexto ? 3 : 2} required={exigeTexto} minLength={exigeTexto ? 10 : undefined} onChange={(e) => setTexto(e.target.value)} className="w-full rounded-[0.625rem] border border-slate-300 bg-white px-2.5 py-2 text-sm text-cataguases-marinho outline-none focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25" />
      </label>
      {msg && <Mensagem tipo={msg.tipo}>{msg.texto}</Mensagem>}
      <button type="submit" className={cn(CLASSE_BOTAO, "self-start")} disabled={ocupado || !resultado}>
        {ocupado ? "Salvando…" : atual ? "Atualizar avaliação" : "Registrar avaliação"}
      </button>
    </form>
  );
}

export function AreaPlanilha({ linhas, ano, camaraId, areas, secretarias }: { linhas: LinhaPreparacao[]; ano: number; camaraId: string; areas: AreaApontamento[]; secretarias: string[] | null }) {
  const permissao = React.useMemo(() => ({ ano, camaraId, areas, secretarias }), [ano, camaraId, areas, secretarias]);
  return (
    <PermissaoAvaliar.Provider value={permissao}>
      <AreaTrabalhoLista
        chave="preparacao"
        contexto={String(ano)}
        titulo={`Planilha da Câmara ${ano}`}
        unidades={{ singular: "emenda", plural: "emendas" }}
        itens={linhas}
        id={(l) => String(l.numero)}
        dims={dims}
        medidas={medidas}
        graficos={["gravidade", "regra"]}
        textoBusca={(l) => `${l.numero} ${l.objeto} ${l.descricao} ${l.beneficiario} ${l.vereador} ${l.secretaria} ${l.natureza ?? ""} ${l.ficha ?? ""} ${l.apontamentos.map((a) => `${a.titulo} ${a.detalhe}`).join(" ")} ${l.avaliacoes.map((a) => a.texto ?? "").join(" ")}`}
        placeholderBusca="Buscar número, objeto, destino…"
        ordens={ordens}
        kpis={(f) => [
          { rotulo: "Emendas", valor: f.length, apoio: brlCurto(f.reduce((t, l) => t + l.valor, 0)) },
          { rotulo: "Impedimento provável", valor: f.filter((l) => l.pior === "alta").length },
          { rotulo: "A ajustar", valor: f.filter((l) => l.pior === "media").length },
          { rotulo: "Avaliadas", valor: f.filter((l) => devedoras(l).length === 0).length, apoio: `de ${f.length}` },
        ]}
        renderLinha={renderLinha}
        corLinha={(l) => COR_GRAVIDADE[l.pior ?? "nada"]}
        renderResumo={renderResumo}
        tituloResumo={(l) => `Emenda ${l.numero} · ${l.objeto}`}
        subtituloResumo={(l) => `${l.vereador} · ${l.secretaria}`}
        hrefPagina={() => null}
        rotuloPagina=""
        acoes={
          <Link href={`/emendas/preparacao?ano=${ano}`} className={CLASSE_BOTAO_COMPACTO}>
            <ArrowLeft className="mr-1 h-3.5 w-3.5" aria-hidden /> Preparação
          </Link>
        }
        vazio="Nenhuma emenda com esses filtros."
        exportar={{ arquivo: `pre-avaliacao-${ano}`, colunas }}
      />
    </PermissaoAvaliar.Provider>
  );
}
