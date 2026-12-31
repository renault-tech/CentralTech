"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Check, ChevronDown, CircleHelp, Download, FileSpreadsheet, Loader2 } from "lucide-react";

import { ADefinir } from "@/components/emendas/ciclo/a-definir";
import { BotaoExportarPrevia } from "@/components/modulo/previa-exportacao";
import { TabelaAdaptavel } from "@/components/modulo/tabela-adaptavel";
import { CLASSE_BOTAO, CLASSE_BOTAO_SECUNDARIO, Mensagem } from "@/components/modulo/ui";
import { useDialogos } from "@/components/ui/dialogos";
import { montarExercicio, receberRemessa } from "@/lib/emendas/ciclo/actions-remessas";
import { NOME_CRUZADA, type Cruzamento, type SituacaoCruzada } from "@/lib/emendas/ciclo/cruzamento";
import { contarDefinicoes, type GrupoDefinicoes } from "@/lib/emendas/ciclo/definicoes";
import type { AndamentoArea } from "@/lib/emendas/ciclo/linhas";
import { NOME_AREA } from "@/lib/emendas/ciclo/prazos";
import type { VerificacaoGeral } from "@/lib/emendas/ciclo/pre-avaliacao";
import { brl, dataBr } from "@/lib/emendas/regras";
import { cn } from "@/lib/utils";

export type ResumoRemessa = { id: string; arquivo: string; em: string; quantidade: number; total: number; avisos: string[]; documento: string | null };
export type DadosAndamento = {
  ano: number;
  gestor: boolean;
  encerrado: boolean;
  /** Já há empenho ou pagamento: nada aqui altera o ano, as mudanças são feitas em cada emenda. */
  emExecucao: boolean;
  /** O que leis e pareceres ainda podem definir. Não impede nenhum passo. */
  aDefinir: GrupoDefinicoes[];
  podeDecidir: boolean;
  normas: { total: number; aConferir: number };
  entendimentos: { vigentes: number; rascunhos: number };
  camara: ResumoRemessa | null;
  gerais: VerificacaoGeral[];
  contagem: { alta: number; media: number; baixa: number; limpas: number } | null;
  areas: AndamentoArea[];
  porSecretaria: { id: string; nome: string; feitas: number; total: number }[];
  devolutiva: ResumoRemessa | null;
  /** A Câmara mandou outra planilha: o que foi feito sobre a anterior não vale mais e precisa ser refeito. */
  trocada: boolean;
  aRefazer: { devolutiva: { arquivo: string; em: string } | null; avaliacoes: number };
  cruzamento: Omit<Cruzamento, "linhas"> | null;
  /** Emendas que esperam uma correção; as outras entram sem elas. */
  adiadas: { numeros: number[]; motivo: string }[];
  cotaProvisoria: { de: number; para: number; vereadores: string[] } | null;
  beneficiariosNovos: number;
  peloCnpj: { nome: string; noCadastro: string; numeros: number[] }[];
  emendasNoCadastro: number;
};

type Estado = "feito" | "agora" | "depois" | "alerta";
const n = (q: number, s: string, p: string) => `${q.toLocaleString("pt-BR")} ${q === 1 ? s : p}`;

/** Passo a passo da virada do exercício: cada passo mostra a situação numa linha e abre no lugar o que há para fazer. */
export function AndamentoPreparacao({ d }: { d: DadosAndamento }) {
  const avaliadas = d.areas.find((a) => a.area === "secretarias");
  const pronto: Record<string, boolean> = {
    ano: d.aDefinir.length === 0,
    camara: !!d.camara,
    areas: !!avaliadas && avaliadas.total > 0 && d.areas.every((a) => a.feitas >= a.total),
    devolutiva: !!d.devolutiva,
    cadastro: d.emendasNoCadastro > 0,
  };
  const ordem = ["ano", "camara", "areas", "devolutiva", "cadastro"] as const;
  // Ano que já tem emendas e nunca recebeu planilha (2026): as etapas do meio não aconteceram aqui e não são pendência.
  const semPlanilha = d.emendasNoCadastro > 0 && !d.camara;
  // Lei ou parecer que não chegou é alerta, nunca o passo que segura os outros.
  const atual = semPlanilha ? null : (ordem.find((k) => k !== "ano" && !pronto[k]) ?? null);
  const def = contarDefinicoes(d.aDefinir);
  const [aberto, setAberto] = React.useState<string | null>(semPlanilha ? null : atual);
  const estado = (k: string): Estado => (pronto[k] ? "feito" : k === "ano" ? "alerta" : k === atual ? "agora" : "depois");
  const passo = (k: (typeof ordem)[number], numero: number, titulo: string, resumo: React.ReactNode, conteudo: React.ReactNode) => (
    <Passo key={k} numero={numero} titulo={titulo} estado={estado(k)} resumo={resumo} aberto={aberto === k} aoAlternar={() => setAberto(aberto === k ? null : k)}>
      {conteudo}
    </Passo>
  );
  const c = d.cruzamento;
  const adiadas = new Set(d.adiadas.flatMap((a) => a.numeros)).size;

  return (
    <ol className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white" data-tour="passos-ciclo">
      {passo(
        "ano",
        1,
        `Regras e leis de ${d.ano}`,
        def.total ? [def.diferentes > 0 && `${n(def.diferentes, "ponto da lei diz", "pontos da lei dizem")} diferente do que está em uso`, `${n(def.total, "ponto pode", "pontos podem")} ser ${def.total === 1 ? "definido" : "definidos"} por lei ou parecer. Nada trava: vale o valor atual`].filter(Boolean).join(" · ") : `${n(d.normas.total, "norma", "normas")}${d.normas.aConferir ? ` (${d.normas.aConferir} a conferir)` : ""} e ${n(d.entendimentos.vigentes, "entendimento em vigor", "entendimentos em vigor")}`,
        <div className="flex flex-col gap-3 text-sm text-slate-700">
          {def.total > 0 && (
            <>
              <p>Siga com os outros passos. Quando a lei ou o parecer chegar, cadastre aqui: a plataforma mostra o que muda.</p>
              <ADefinir ano={d.ano} grupos={d.aDefinir} podeDecidir={d.podeDecidir && !d.encerrado && !d.emExecucao} />
            </>
          )}
          <p>
            Leis: {n(d.normas.total, "cadastrada", "cadastradas")}
            {d.normas.aConferir > 0 && `, ${d.normas.aConferir} a conferir`}. Entendimentos: {d.entendimentos.vigentes} em vigor
            {d.entendimentos.rascunhos > 0 && `, ${n(d.entendimentos.rascunhos, "rascunho", "rascunhos")}`}.
          </p>
          {d.gestor && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/emendas/configuracoes/leis?ano=${d.ano}`} className={CLASSE_BOTAO_SECUNDARIO}>Leis e normas</Link>
              <Link href={`/emendas/configuracoes/entendimentos?ano=${d.ano}`} className={CLASSE_BOTAO_SECUNDARIO}>Entendimentos</Link>
              <Link href={`/emendas/configuracoes/exercicio?ano=${d.ano}&s=regras`} className={CLASSE_BOTAO_SECUNDARIO}>Regras do ano</Link>
            </div>
          )}
        </div>
      )}

      {passo(
        "camara",
        2,
        "Planilha da Câmara e pré-avaliação",
        d.camara && d.contagem ? `${n(d.camara.quantidade, "emenda", "emendas")}, ${brl(d.camara.total)} · ${d.contagem.alta} com impedimento provável, ${d.contagem.media} a ajustar` : semPlanilha ? "Não usada: as emendas já estavam cadastradas" : "Envie a planilha das emendas aprovadas",
        <div className="flex flex-col gap-4">
          {d.camara && d.contagem && (
            <>
              <ArquivoRecebido r={d.camara} />
              <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-x-6 gap-y-2.5">
                {d.gerais.map((g) => (
                  <li key={g.chave} className="flex items-start gap-2">
                    <Sinal ok={g.ok} />
                    <div className="min-w-0 text-[0.8125rem] leading-snug">
                      <p className="font-medium text-cataguases-marinho">{g.titulo}</p>
                      <p className="text-slate-600">{g.detalhe}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <Contagem c={d.contagem} />
              <Link href="/emendas/preparacao/emendas" className={cn(CLASSE_BOTAO, "self-start")}>
                Ver as {n(d.camara.quantidade, "emenda", "emendas")} avaliadas
              </Link>
            </>
          )}
          {d.gestor && !d.encerrado && (d.emExecucao ? <JaEmExecucao d={d} /> : <EnviarPlanilha d={d} origem="camara" />)}
        </div>
      )}

      {passo(
        "areas",
        3,
        "Avaliação das áreas",
        avaliadas && avaliadas.total > 0 ? d.areas.filter((a) => a.total > 0).map((a) => `${NOME_AREA[a.area]} ${a.feitas}/${a.total}`).join(" · ") : semPlanilha ? "Feita fora da plataforma" : "Começa depois da planilha da Câmara",
        d.camara ? (
          <div className="flex flex-col gap-4">
            {d.aRefazer.avaliacoes > 0 && (
              <Refazer>
                A Câmara mandou outra planilha. {n(d.aRefazer.avaliacoes, "avaliação feita na anterior não vale mais", "avaliações feitas na anterior não valem mais")}: avalie de novo. O que foi escrito aparece em cada emenda, para consulta.
              </Refazer>
            )}
            <ul className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]">
              {d.areas.map((a) => (
                <li key={a.area}>
                  <Barra nome={NOME_AREA[a.area]} feitas={a.feitas} total={a.total} vazio="Nada para esta área" href={`/emendas/preparacao/emendas?av=falta_${a.area}`} />
                </li>
              ))}
            </ul>
            {d.porSecretaria.length > 1 && (
              <div>
                <h4 className="mb-1.5 text-xs font-semibold text-slate-600">Por secretaria</h4>
                <ul className="grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]">
                  {d.porSecretaria.map((s) => (
                    <li key={s.id}>
                      <Barra nome={s.nome} feitas={s.feitas} total={s.total} href={`/emendas/preparacao/emendas?sec=${s.id}&av=falta_secretarias`} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-xs text-slate-600">As secretarias avaliam todas as emendas da pasta. As outras áreas, só as que têm apontamento para elas.</p>
          </div>
        ) : (
          <p className="text-sm text-slate-600">Assim que a planilha chegar, cada secretaria vê e avalia as emendas da própria pasta.</p>
        )
      )}

      {passo(
        "devolutiva",
        4,
        "Devolutiva da Prefeitura",
        c && d.devolutiva ? resumoCruzado(c.contagem) : semPlanilha ? "Não usada neste exercício" : d.aRefazer.devolutiva ? "A planilha da Câmara mudou: faça a devolutiva de novo" : "Baixe a planilha com os apontamentos, complete e envie de volta",
        <div className="flex flex-col gap-4">
          {c && d.devolutiva && (
            <>
              <ArquivoRecebido r={d.devolutiva} />
              <Comparacao c={c} />
            </>
          )}
          {d.aRefazer.devolutiva && (
            <Refazer>
              A devolutiva {d.aRefazer.devolutiva.arquivo}, de {dataBr(d.aRefazer.devolutiva.em.slice(0, 10))}, era da planilha anterior da Câmara e não vale mais. Baixe a planilha de novo, passe para ela o que ainda vale e envie.
            </Refazer>
          )}
          {!d.camara && <p className="text-sm text-slate-600">Primeiro envie a planilha da Câmara: é com ela que a devolutiva é comparada.</p>}
          {d.camara && (
            <div className="flex flex-col items-start gap-2">
              <BotaoExportarPrevia url={`/emendas/preparacao/modelo?ano=${d.ano}`} titulo={`Devolutiva ${d.ano}`} className={CLASSE_BOTAO_SECUNDARIO}>
                <Download className="h-4 w-4" aria-hidden /> Baixar planilha com os apontamentos
              </BotaoExportarPrevia>
              <p className="text-xs text-slate-600">Altere direto nas colunas o que mudou e preencha Impedimento e Justificativa. O que ficar em branco continua como a Câmara mandou.</p>
            </div>
          )}
          {d.camara && d.gestor && !d.encerrado && (d.emExecucao ? <JaEmExecucao d={d} /> : <EnviarPlanilha d={d} origem="devolutiva" />)}
        </div>
      )}

      {passo(
        "cadastro",
        5,
        `Emendas no exercício ${d.ano}`,
        d.emendasNoCadastro > 0 ? `${n(d.emendasNoCadastro, "emenda cadastrada", "emendas cadastradas")}${adiadas && !d.emExecucao ? ` · ${n(adiadas, "espera", "esperam")} correção` : ""}` : c ? (adiadas ? `Pronto para criar. ${n(adiadas, "emenda fica", "emendas ficam")} para depois` : "Pronto para criar") : "Último passo: criar as emendas a partir das planilhas",
        <CriarEmendas d={d} />
      )}
    </ol>
  );
}

/** "3 textos ajustados", "2 impedidas": cada palavra no plural. */
const nomePlural = (k: SituacaoCruzada, q: number) => (q > 1 && k !== "mantida" ? NOME_CRUZADA[k].toLowerCase().split(" ").map((x) => `${x}s`).join(" ") : NOME_CRUZADA[k].toLowerCase());

function resumoCruzado(c: Record<SituacaoCruzada, number>): string {
  return (["remanejada", "ajustada", "impedida", "incluida", "retirada", "mantida"] as const).filter((k) => c[k] > 0).map((k) => `${c[k]} ${nomePlural(k, c[k])}`).join(" · ");
}

function Passo({ numero, titulo, estado, resumo, aberto, aoAlternar, children }: { numero: number; titulo: string; estado: Estado; resumo: React.ReactNode; aberto: boolean; aoAlternar: () => void; children: React.ReactNode }) {
  const id = React.useId();
  return (
    <li className="border-b border-slate-200 last:border-b-0">
      <h3>
        <button type="button" aria-expanded={aberto} aria-controls={id} onClick={aoAlternar} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 sm:px-5">
          <span
            aria-hidden
            className={cn(
              "grid h-7 w-7 flex-none place-items-center rounded-full border-2 text-xs font-bold tabular-nums",
              estado === "feito" && "border-emerald-600 bg-emerald-600 text-white",
              estado === "agora" && "border-[color:var(--modulo)] text-[color:var(--modulo-tinta)]",
              estado === "alerta" && "border-amber-500 bg-amber-50 text-amber-800",
              estado === "depois" && "border-slate-200 bg-slate-100 text-slate-500"
            )}
          >
            {estado === "feito" ? <Check className="h-4 w-4" strokeWidth={3} /> : numero}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold leading-snug text-cataguases-marinho">
              {titulo}
              <span className="sr-only">{estado === "feito" ? " (feito)" : estado === "agora" ? " (passo atual)" : estado === "alerta" ? " (há pontos a definir)" : ""}</span>
            </span>
            <span className="block text-[0.8125rem] leading-snug text-slate-600">{resumo}</span>
          </span>
          <ChevronDown aria-hidden className={cn("h-4 w-4 flex-none text-slate-500 transition-transform duration-200 motion-reduce:transition-none", aberto && "rotate-180")} />
        </button>
      </h3>
      <div id={id} hidden={!aberto} className="px-4 pb-5 pt-1 sm:pl-[3.75rem] sm:pr-5">
        {aberto && children}
      </div>
    </li>
  );
}

function Sinal({ ok }: { ok: boolean | null }) {
  if (ok === null) return <CircleHelp className="mt-0.5 h-4 w-4 flex-none text-slate-400" aria-label="Sem dado para conferir" />;
  return ok ? <Check className="mt-0.5 h-4 w-4 flex-none text-emerald-600" strokeWidth={3} aria-label="Conferido" /> : <AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-red-600" aria-label="Atenção" />;
}

function Contagem({ c }: { c: NonNullable<DadosAndamento["contagem"]> }) {
  const itens = [
    { v: c.alta, r: "impedimento provável", cor: "#DC2626", href: "?g=alta" },
    { v: c.media, r: "a ajustar", cor: "#D97706", href: "?g=media" },
    { v: c.baixa, r: "a conferir", cor: "#2563EB", href: "?g=baixa" },
    { v: c.limpas, r: "sem apontamento", cor: "#059669", href: "?g=nada" },
  ];
  const total = itens.reduce((t, i) => t + i.v, 0) || 1;
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        {itens.map((i) => i.v > 0 && <span key={i.r} className="emd-preenche h-full" style={{ width: `${(i.v / total) * 100}%`, background: i.cor }} />)}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem]">
        {itens.map((i) => (
          <li key={i.r}>
            <Link href={`/emendas/preparacao/emendas${i.href}`} className="inline-flex min-h-10 items-center gap-1.5 text-slate-700 underline-offset-2 hover:underline sm:min-h-0">
              <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: i.cor }} />
              <b className="font-semibold tabular-nums text-cataguases-marinho">{i.v}</b> {i.r}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ArquivoRecebido({ r }: { r: ResumoRemessa }) {
  return (
    <div className="text-[0.8125rem] text-slate-600">
      <p className="flex items-start gap-2">
        <FileSpreadsheet className="mt-0.5 h-4 w-4 flex-none text-emerald-700" aria-hidden />
        <span className="min-w-0 break-words">
          <span className="font-medium text-cataguases-marinho">{r.arquivo}</span>, recebida em {dataBr(r.em.slice(0, 10))}
          {r.documento && `, ${r.documento}`}
        </span>
      </p>
      {r.avisos.length > 0 && (
        <details className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
          <summary className="cursor-pointer font-medium">{n(r.avisos.length, "linha não pôde ser lida", "linhas não puderam ser lidas")}</summary>
          <ul className="mt-1 list-disc pl-5">
            {r.avisos.slice(0, 30).map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/** O que o usuário precisa saber antes de trocar a planilha em uso. */
function consequencia(d: DadosAndamento, origem: "camara" | "devolutiva"): string {
  if (origem === "devolutiva") return "A devolutiva anterior fica no histórico e a comparação é refeita com a nova.";
  const feitas = d.areas.reduce((t, a) => t + a.feitas, 0);
  const perde = [d.devolutiva && "a devolutiva", feitas > 0 && n(feitas, "avaliação das áreas", "avaliações das áreas")].filter(Boolean).join(" e ");
  return [
    "A planilha anterior fica no histórico.",
    perde ? `Deixam de valer e precisam ser refeitas: ${perde}.` : "",
    d.emendasNoCadastro > 0 ? "As emendas que já estão no cadastro não mudam." : "",
  ].filter(Boolean).join(" ");
}

function JaEmExecucao({ d }: { d: DadosAndamento }) {
  return <p className="text-sm text-slate-700">O exercício {d.ano} já está em execução e não recebe planilha. Para preparar outro ano, escolha-o no alto da tela.</p>;
}

function Refazer({ children }: { children: React.ReactNode }) {
  return <p className="w-full rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[0.8125rem] leading-snug text-amber-950">{children}</p>;
}

function EnviarPlanilha({ d, origem }: { d: DadosAndamento; origem: "camara" | "devolutiva" }) {
  const substitui = !!d[origem];
  const { confirmar } = useDialogos();
  const [enviando, iniciar] = React.useTransition();
  const [msg, setMsg] = React.useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [doc, setDoc] = React.useState("");
  const idDoc = React.useId();

  async function escolher(arquivo: File) {
    if (substitui && !(await confirmar({ titulo: "Trocar a planilha em uso?", mensagem: consequencia(d, origem), rotuloConfirmar: "Trocar planilha" }))) return;
    iniciar(async () => {
      setMsg(null);
      const fd = new FormData();
      fd.set("ano", String(d.ano));
      if (d.camara) fd.set("camara", d.camara.id);
      fd.set("origem", origem);
      fd.set("documento", doc);
      fd.set("arquivo", arquivo);
      const r = await receberRemessa(fd);
      setMsg(r.sucesso ? { tipo: "ok", texto: r.aviso ?? "Planilha recebida." } : { tipo: "erro", texto: r.erro });
    });
  }

  return (
    <div className={cn("flex flex-col gap-2.5", substitui && "border-t border-slate-200 pt-3")}>
      <div className="flex flex-wrap items-end gap-2.5">
        <div className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
          <label htmlFor={idDoc} className="text-xs font-medium text-slate-600">
            {origem === "camara" ? "Ofício da Câmara (opcional)" : "Ofício ou processo da devolutiva (opcional)"}
          </label>
          <input id={idDoc} value={doc} maxLength={120} onChange={(e) => setDoc(e.target.value)} className="min-h-10 w-full max-w-sm rounded-[0.625rem] border border-slate-300 bg-white px-2.5 text-sm text-cataguases-marinho outline-none focus:border-[color:var(--modulo)] focus:ring-2 focus:ring-[color:var(--modulo)]/25 sm:min-h-9" />
        </div>
        <label className={cn(substitui ? CLASSE_BOTAO_SECUNDARIO : CLASSE_BOTAO, "cursor-pointer focus-within:ring-2 focus-within:ring-[color:var(--modulo-tinta)] focus-within:ring-offset-2", enviando && "pointer-events-none opacity-60")}>
          <input type="file" accept=".xlsx" className="sr-only" disabled={enviando} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void escolher(f); }} />
          {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FileSpreadsheet className="h-4 w-4" aria-hidden />}
          {enviando ? "Lendo a planilha…" : substitui ? "Enviar outra versão" : "Enviar planilha (.xlsx)"}
        </label>
      </div>
      {msg && <Mensagem tipo={msg.tipo}>{msg.texto}</Mensagem>}
    </div>
  );
}

function Barra({ nome, feitas, total, href, vazio }: { nome: string; feitas: number; total: number; href: string; vazio?: string }) {
  const pct = total ? (feitas / total) * 100 : 0;
  const miolo = (
    <>
      <span className="flex items-baseline justify-between gap-2 text-[0.8125rem]">
        <span className="min-w-0 truncate text-slate-700">{nome}</span>
        <span className="flex-none tabular-nums text-slate-600">{total ? `${feitas} de ${total}` : vazio}</span>
      </span>
      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <span className="emd-preenche block h-full rounded-full" style={{ width: `${pct}%`, background: pct >= 100 ? "#059669" : "var(--modulo)" }} />
      </span>
    </>
  );
  return total > feitas ? (
    <Link href={href} className="-mx-1.5 block rounded-md px-1.5 py-1 hover:bg-slate-50" title="Ver as que faltam">
      {miolo}
    </Link>
  ) : (
    <div className="py-1">{miolo}</div>
  );
}

function Comparacao({ c }: { c: Omit<Cruzamento, "linhas"> }) {
  const mudou = c.porVereador.filter((v) => Math.abs(v.camara - v.final) > 0.005 || v.impedido > 0.005);
  const ordem: SituacaoCruzada[] = ["remanejada", "ajustada", "impedida", "incluida", "retirada", "mantida"];
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-slate-700">
        {ordem.filter((k) => c.contagem[k] > 0).map((k) => (
          <li key={k}>
            <Link href={`/emendas/preparacao/emendas?sit=${k}`} className="inline-flex min-h-10 items-center gap-1 underline-offset-2 hover:underline sm:min-h-0">
              <b className="font-semibold tabular-nums text-cataguases-marinho">{c.contagem[k]}</b> {nomePlural(k, c.contagem[k])}
            </Link>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-x-6 gap-y-2 text-[0.8125rem]">
        <Par rotulo="Total das emendas" antes={c.totalCamara} depois={c.totalFinal} />
        <Par rotulo="Saúde" antes={c.saudeCamara} depois={c.saudeFinal} />
        <div>
          <dt className="text-slate-600">Impedidas</dt>
          <dd className="font-semibold tabular-nums text-cataguases-marinho">{brl(c.totalImpedido)}</dd>
        </div>
      </dl>
      {mudou.length > 0 && (
        <TabelaAdaptavel ate="estreita">
          <table className="w-full text-[0.8125rem]">
            <caption className="sr-only">Vereadores com mudança entre a planilha da Câmara e a devolutiva</caption>
            <thead>
              <tr className="text-left text-xs text-slate-600">
                <th className="py-1.5 font-medium">Vereador</th>
                <th className="py-1.5 text-right font-medium">Câmara</th>
                <th className="py-1.5 text-right font-medium">Devolutiva</th>
                <th className="py-1.5 text-right font-medium">Impedido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mudou.map((v) => (
                <tr key={v.numero}>
                  <td className="py-1.5 text-cataguases-marinho">{v.nome}</td>
                  <td className="py-1.5 text-right tabular-nums">{brl(v.camara)}</td>
                  <td className="py-1.5 text-right tabular-nums">{brl(v.final)}</td>
                  <td className={cn("py-1.5 text-right tabular-nums", v.impedido > 0 && "font-medium text-red-700")}>{brl(v.impedido)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TabelaAdaptavel>
      )}
    </div>
  );
}

function Par({ rotulo, antes, depois }: { rotulo: string; antes: number; depois: number }) {
  const igual = Math.abs(antes - depois) < 0.005;
  return (
    <div>
      <dt className="text-slate-600">{rotulo}</dt>
      <dd className="tabular-nums text-cataguases-marinho">
        {igual ? (
          <b className="font-semibold">{brl(depois)}</b>
        ) : (
          <>
            <span className="text-slate-500 line-through">{brl(antes)}</span> <b className="font-semibold">{brl(depois)}</b>
          </>
        )}
      </dd>
    </div>
  );
}

function CriarEmendas({ d }: { d: DadosAndamento }) {
  const { confirmar } = useDialogos();
  const [ocupado, iniciar] = React.useTransition();
  const [msg, setMsg] = React.useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const c = d.cruzamento;
  if (!c) return <p className="text-sm text-slate-600">{d.emendasNoCadastro > 0 ? <Link href={`/emendas/lista?ano=${d.ano}`} className="font-medium text-[color:var(--modulo-tinta)] hover:underline">Abrir a lista de emendas de {d.ano}</Link> : "Envie a planilha da Câmara para começar."}</p>;
  const vao = Object.entries(c.contagem).reduce((t, [k, v]) => t + (k === "retirada" ? 0 : v), 0);
  const adiadas = new Set(d.adiadas.flatMap((a) => a.numeros)).size;
  const faltam = vao - adiadas - d.emendasNoCadastro;
  const fora = Math.max(0, vao - d.emendasNoCadastro);
  const aviso = adiadas > 0 && (
    <div className="w-full rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-950">
      <p className="mb-1.5 font-medium">
        {d.emExecucao ? `${n(adiadas, "emenda da planilha ainda precisa", "emendas da planilha ainda precisam")} de correção.` : `${n(adiadas, "emenda fica", "emendas ficam")} para depois. As outras não esperam por ${adiadas === 1 ? "ela" : "elas"}. Depois do primeiro empenho do ano, o que faltar é cadastrado em Nova emenda.`}
      </p>
      <ul className="flex flex-col gap-1.5">
        {d.adiadas.map((b) => (
          <li key={b.motivo}>
            {b.motivo} <span className="text-amber-900">{b.numeros.length === 1 ? "Emenda" : "Emendas"} {b.numeros.slice(0, 12).join(", ")}{b.numeros.length > 12 ? ` e mais ${b.numeros.length - 12}` : ""}.</span>
          </li>
        ))}
      </ul>
    </div>
  );
  if (d.emExecucao)
    return (
      <div className="flex flex-col items-start gap-3 text-sm text-slate-700">
        <p>
          O exercício {d.ano} já está em execução: daqui para a frente as mudanças são feitas em cada emenda.
          {fora > 0 && ` ${n(fora, "emenda da planilha não entrou e pode ser cadastrada", "emendas da planilha não entraram e podem ser cadastradas")} em Nova emenda.`}
        </p>
        <p className="flex flex-wrap gap-2">
          <Link href={`/emendas/lista?ano=${d.ano}`} className={CLASSE_BOTAO}>Abrir a lista de {d.ano}</Link>
          {fora > 0 && d.gestor && <Link href={`/emendas/nova?ano=${d.ano}`} className={CLASSE_BOTAO_SECUNDARIO}>Nova emenda</Link>}
        </p>
        {fora > 0 && aviso}
      </div>
    );
  if (faltam <= 0 && d.emendasNoCadastro > 0)
    return (
      <div className="flex flex-col items-start gap-3 text-sm text-slate-700">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {adiadas ? "O que estava pronto nas planilhas já está no cadastro." : "Tudo que veio nas planilhas já está no cadastro."} Mudanças daqui para a frente são feitas em cada emenda.
          {d.trocada && " As que entraram antes da troca da planilha da Câmara continuam com os dados da anterior: confira e ajuste cada uma."}
          <Link href={`/emendas/lista?ano=${d.ano}`} className={CLASSE_BOTAO}>Abrir a lista de {d.ano}</Link>
        </p>
        {aviso}
      </div>
    );
  return (
    <div className="flex flex-col items-start gap-3 text-sm text-slate-700">
      <p>
        {n(Math.max(0, faltam), "emenda entra", "emendas entram")} no cadastro de {d.ano}{!adiadas && !d.emendasNoCadastro && `, ${brl(c.totalFinal)}`}. O que mudou da Câmara para a devolutiva fica no histórico de cada emenda, e as impedidas já nascem com o impedimento aberto.
        {d.beneficiariosNovos > 0 && ` ${n(d.beneficiariosNovos, "beneficiário novo será cadastrado", "beneficiários novos serão cadastrados")}.`}
      </p>
      {d.peloCnpj.length > 0 && (
        <p className="text-xs text-slate-600">
          Reconhecidas pelo CNPJ, usam o cadastro que já existe: {d.peloCnpj.slice(0, 6).map((m) => `${m.nome} → ${m.noCadastro} (${m.numeros.slice(0, 4).join(", ")})`).join("; ")}{d.peloCnpj.length > 6 ? ` e mais ${d.peloCnpj.length - 6}` : ""}.
        </p>
      )}
      {(d.aRefazer.devolutiva || d.aRefazer.avaliacoes > 0) && (
        <Refazer>
          A planilha da Câmara mudou. {[d.aRefazer.devolutiva && "A devolutiva", d.aRefazer.avaliacoes > 0 && n(d.aRefazer.avaliacoes, "avaliação", "avaliações")].filter(Boolean).join(" e ")} da planilha anterior não {d.aRefazer.devolutiva && d.aRefazer.avaliacoes > 0 || d.aRefazer.avaliacoes > 1 ? "entram" : "entra"} na conta. Refaça antes de criar as emendas.
        </Refazer>
      )}
      {!d.devolutiva && <p className="text-xs text-slate-600">Ainda sem devolutiva: entram os dados da Câmara e as avaliações registradas aqui. O melhor é criar depois da devolutiva.</p>}
      {d.cotaProvisoria && (
        <p className="w-full rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-950">
          A cota de {d.ano} ainda não foi confirmada e a planilha passa da do ano anterior, {brl(d.cotaProvisoria.de)}. Ao criar, a cota provisória vira {brl(d.cotaProvisoria.para)}, a maior soma da planilha, até a LOA confirmar a certa.
        </p>
      )}
      {aviso}
      {d.gestor && !d.encerrado && (
        <button
          type="button"
          className={CLASSE_BOTAO}
          disabled={ocupado || faltam <= 0}
          onClick={async () => {
            if (!(await confirmar({ titulo: `Criar ${n(faltam, "emenda", "emendas")} em ${d.ano}?`, mensagem: "Emendas que já existem com o mesmo número não são alteradas.", rotuloConfirmar: "Criar emendas" }))) return;
            iniciar(async () => {
              setMsg(null);
              const r = await montarExercicio(d.ano, { camaraId: d.camara?.id ?? "", devolutivaId: d.devolutiva?.id ?? null });
              setMsg(r.sucesso ? { tipo: "ok", texto: r.aviso ?? "Emendas criadas." } : { tipo: "erro", texto: r.erro });
            });
          }}
        >
          {ocupado ? "Criando…" : `Criar as emendas de ${d.ano}`}
        </button>
      )}
      {msg && <Mensagem tipo={msg.tipo}>{msg.texto}</Mensagem>}
    </div>
  );
}
