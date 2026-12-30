"use client";

import * as React from "react";
import { Plus } from "lucide-react";

import { useDialogos } from "@/components/ui/dialogos";
import { ajustarAnotacao, buscarEmendasParaNota, complementarAnotacao, concluirAnotacao, marcarComplementoLido, criarAnotacao, darCienciaAnotacao, desfazerCienciaAnotacao, reabrirAnotacao, type ResultadoNota, type SugestaoEmenda } from "@/lib/emendas/actions-anotacoes";
import { CORES_NOTA, LIMITE_EMENDAS_NOTA, LIMITE_FIXADAS, NOMES_CORES, ROTULO_VISIBILIDADE, type AnotacaoVista, type CorNota, type VisibilidadeNota } from "@/lib/emendas/anotacoes";
import { avisarNotasMudaram, CampoComplementar, Complementos, dataHoraCurta, EtiquetasNota, fundoDaNota, InfoCiencia, TEXTO_NOTA } from "@/components/emendas/notas/nota-partes";
import { TituloNoCabecalho } from "@/components/modulo/titulo-no-cabecalho";
import { cn } from "@/lib/utils";

/**
 * Aba "Notas e avisos": subabas Em aberto / Concluídas, "+" no canto para criar (o formulário só aparece quando pedido)
 * e cartões redimensionáveis pelo canto. Tudo o que a pessoa vê já vem filtrado pela RLS do banco.
 */

type Aba = "abertas" | "concluidas";

export function PaginaNotas({ abertasIniciais, concluidasIniciais, gestor }: { abertasIniciais: AnotacaoVista[]; concluidasIniciais: AnotacaoVista[]; gestor: boolean }) {
  const [aba, setAba] = React.useState<Aba>("abertas");
  const [abertas, setAbertas] = React.useState(abertasIniciais);
  const [concluidas, setConcluidas] = React.useState(concluidasIniciais);
  const [formAberto, setFormAberto] = React.useState(false);

  /** Recoloca a nota (devolvida pelo servidor) na subaba certa. */
  function aplicar(r: ResultadoNota) {
    if (!r.sucesso || !r.nota) return;
    const nova = r.nota;
    setAbertas((l) => (nova.concluidaEm ? l.filter((n) => n.id !== nova.id) : l.some((n) => n.id === nova.id) ? l.map((n) => (n.id === nova.id ? nova : n)) : [nova, ...l]));
    setConcluidas((l) => (nova.concluidaEm ? (l.some((n) => n.id === nova.id) ? l.map((n) => (n.id === nova.id ? nova : n)) : [nova, ...l]) : l.filter((n) => n.id !== nova.id)));
    avisarNotasMudaram();
  }

  const lista = aba === "abertas" ? abertas : concluidas;
  const subaba = (chave: Aba, rotulo: string, qtd: number) => (
    <button
      type="button"
      onClick={() => setAba(chave)}
      aria-pressed={aba === chave}
      className={cn("rounded-full border px-4 py-1.5 text-[0.8125rem] font-semibold", aba === chave ? "border-[color:var(--modulo-texto)] bg-[color:var(--modulo-texto)] text-white" : "border-slate-300 bg-white text-cataguases-marinho hover:bg-slate-50")}
    >
      {rotulo} <span className="opacity-70">· {qtd}</span>
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <TituloNoCabecalho titulo="Notas e avisos" />
          <div className="flex flex-wrap gap-2">
            {subaba("abertas", "Em aberto", abertas.length)}
            {subaba("concluidas", "Concluídas", concluidas.length)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setFormAberto((v) => !v)}
          aria-expanded={formAberto}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[color:var(--modulo-texto)] px-4 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90 sm:min-h-10"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Nova nota
        </button>
      </div>

      {formAberto && (
        <FormularioNota
          gestor={gestor}
          fixadasAtuais={abertas.filter((n) => n.souAutor && n.fixada).length}
          aoCriar={(r) => {
            aplicar(r);
            if (r.sucesso) {
              setFormAberto(false);
              setAba("abertas");
            }
          }}
          aoCancelar={() => setFormAberto(false)}
        />
      )}

      {lista.length === 0 ? (
        aba === "abertas" ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-6 text-center">
            <p className="text-base font-semibold text-cataguases-marinho">Nenhuma nota em aberto</p>
            <p className="mx-auto mt-1 max-w-xl text-sm text-slate-600">Notas são lembretes presos a uma emenda (ou gerais) que ficam por cima da tela até serem concluídas.</p>
            <ul className="mx-auto mt-4 grid max-w-3xl gap-2 text-left sm:grid-cols-3">
              {[
                ["Só eu", "lembrete pessoal: ninguém mais vê"],
                ["Equipe", "gestores ou quem edita a emenda"],
                ["Aviso na entrada", "aparece ao abrir o módulo (só gestor)"],
              ].map(([t, d]) => (
                <li key={t} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[0.8125rem] text-slate-700">
                  <b className="block text-cataguases-marinho">{t}</b>
                  {d}
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setFormAberto(true)}
              className="mt-4 inline-flex min-h-11 items-center rounded-full border border-[color:var(--modulo-texto)] px-4 text-sm font-semibold text-[color:var(--modulo-tinta)] hover:bg-slate-50 sm:min-h-10"
            >
              Criar a primeira nota
            </button>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">Nenhuma nota concluída.</p>
        )
      ) : (
        <div className="flex flex-wrap items-start gap-3.5">
          {lista.map((n) => (
            <CartaoNota key={n.id} nota={n} aplicar={aplicar} />
          ))}
        </div>
      )}
    </div>
  );
}

function CartaoNota({ nota, aplicar }: { nota: AnotacaoVista; aplicar: (r: ResultadoNota) => void }) {
  const { confirmar, avisar } = useDialogos();
  const [ocupado, setOcupado] = React.useState(false);
  const [paleta, setPaleta] = React.useState(false);

  async function executar(f: () => Promise<ResultadoNota>) {
    setOcupado(true);
    try {
      const r = await f();
      if (r.sucesso) aplicar(r);
      else await avisar({ titulo: "Não foi possível", mensagem: r.erro });
      return r.sucesso;
    } finally {
      setOcupado(false);
    }
  }
  async function concluir() {
    if (await confirmar({ titulo: "Dar a nota como resolvida?", mensagem: "Ela sai da tela de todos e fica em Concluídas, de onde pode ser reaberta.", rotuloConfirmar: "Concluir" })) await executar(() => concluirAnotacao(nota.id));
  }

  return (
    <article
      className="flex min-h-[12.5rem] min-w-[15rem] max-w-full resize flex-col gap-1.5 overflow-auto rounded-2xl p-3 text-[0.875rem] shadow-sm"
      style={{ width: "20rem", background: fundoDaNota(nota.cor), color: TEXTO_NOTA }}
    >
      <div className="flex items-center gap-1.5">
        <div className="min-w-0 flex-1 text-[0.75rem]">
          <b>{nota.autorNome}</b> · {dataHoraCurta(nota.criadaEm)}
        </div>
        <InfoCiencia nota={nota} />
        {!nota.euLi && !nota.concluidaEm && (
          <button type="button" disabled={ocupado} onClick={() => executar(() => darCienciaAnotacao(nota.id))} title="Dar ciência" className="rounded-md border border-black/30 bg-white/55 px-1.5 py-px text-[0.75rem] font-medium">
            ✓ Li
          </button>
        )}
        {nota.podeConcluir && !nota.concluidaEm && (
          <button type="button" disabled={ocupado} onClick={concluir} title="Dar como resolvida" className="rounded-md border border-emerald-800/60 bg-white/60 px-1.5 py-px text-[0.75rem] font-medium text-emerald-900">
            ✓ Concluir
          </button>
        )}
        {nota.souAutor && !nota.concluidaEm && (
          <button type="button" onClick={() => setPaleta((v) => !v)} aria-label="Trocar a cor" title="Trocar a cor" className="h-4 w-4 rounded-full border border-black/40" style={{ background: "conic-gradient(#FFE97A, #BFE6FF, #FFD3E0, #D6F5C9, #E0D4FA, #FFD9A8, #FFE97A)" }} />
        )}
      </div>
      {paleta && (
        <div className="flex gap-1.5">
          {NOMES_CORES.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={CORES_NOTA[c].nome}
              onClick={async () => {
                setPaleta(false);
                await executar(() => ajustarAnotacao(nota.id, { cor: c }));
              }}
              className={cn("h-5 w-5 rounded-full border-2", nota.cor === c ? "border-slate-900" : "border-transparent")}
              style={{ background: CORES_NOTA[c].fundo }}
            />
          ))}
        </div>
      )}
      <Complementos nota={nota} comPrincipal ocupado={ocupado} aoMarcar={(id, lido) => void executar(() => marcarComplementoLido(id, lido))} aoMarcarPrincipal={() => void executar(() => darCienciaAnotacao(nota.id))} aoDesmarcarPrincipal={() => void executar(() => desfazerCienciaAnotacao(nota.id))} />
      {!nota.concluidaEm && <CampoComplementar ocupado={ocupado} aoEnviar={(t) => executar(() => complementarAnotacao(nota.id, t))} />}
      {nota.concluidaEm && nota.podeConcluir && (
        <div className="mt-auto pt-2">
          <button type="button" disabled={ocupado} onClick={() => executar(() => reabrirAnotacao(nota.id))} className="rounded-md border border-black/30 bg-white/60 px-2.5 py-1 text-[0.8125rem]">
            Reabrir nota
          </button>
        </div>
      )}
      <div className="mt-auto pt-1.5">
        <EtiquetasNota nota={nota} comLink />
      </div>
    </article>
  );
}

function FormularioNota({ gestor, fixadasAtuais, aoCriar, aoCancelar }: { gestor: boolean; fixadasAtuais: number; aoCriar: (r: ResultadoNota) => void; aoCancelar: () => void }) {
  const { avisar } = useDialogos();
  const [texto, setTexto] = React.useState("");
  const [cor, setCor] = React.useState<CorNota>("amarelo");
  const [visib, setVisib] = React.useState<VisibilidadeNota>("gestores");
  const [validade, setValidade] = React.useState("");
  const [fixada, setFixada] = React.useState(false);
  const [aviso, setAviso] = React.useState(false);
  const [emendas, setEmendas] = React.useState<SugestaoEmenda[]>([]);
  const [busca, setBusca] = React.useState("");
  const [sugestoes, setSugestoes] = React.useState<SugestaoEmenda[]>([]);
  const [salvando, setSalvando] = React.useState(false);
  const limiteAtingido = fixadasAtuais >= LIMITE_FIXADAS;
  const seq = React.useRef(0);

  // Sugestões do número digitado (sempre poucas: nunca a lista das 215 emendas).
  React.useEffect(() => {
    const q = busca.replace(/\D/g, "");
    const minha = ++seq.current;
    if (!q) return;
    const t = setTimeout(() => {
      buscarEmendasParaNota(q)
        .then((r) => minha === seq.current && setSugestoes(r))
        .catch(() => minha === seq.current && setSugestoes([]));
    }, 200);
    return () => clearTimeout(t);
  }, [busca]);

  async function criar() {
    if (!texto.trim()) return void (await avisar({ titulo: "Falta o texto", mensagem: "Escreva o texto da nota." }));
    setSalvando(true);
    try {
      const r = await criarAnotacao({ texto, cor, visibilidade: visib, emendaId: emendas[0]?.id ?? null, emendasExtras: emendas.slice(1).map((x) => x.id), validade: validade || null, fixada: fixada && !limiteAtingido, avisoEntrada: aviso });
      if (!r.sucesso) await avisar({ titulo: "Não foi possível criar a nota", mensagem: r.erro });
      else aoCriar(r);
    } finally {
      setSalvando(false);
    }
  }

  const rotuloCampo = "text-[0.8125rem] font-semibold text-slate-700";
  const campo = "mt-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-slate-500";
  const pill = (ativo: boolean) => cn("rounded-lg border px-3 py-1.5 text-[0.8125rem]", ativo ? "border-[color:var(--modulo-texto)] bg-[color-mix(in_srgb,var(--modulo)_14%,transparent)] font-semibold" : "border-slate-300 bg-white hover:bg-slate-50");

  return (
    <section aria-label="Nova nota" className="flex max-w-2xl flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-md">
      <label className={rotuloCampo}>
        Texto da nota
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={3} maxLength={2000} className={cn(campo, "block w-full")} autoFocus />
      </label>

      <div className={rotuloCampo}>
        Vincular a emendas <span className="font-normal text-slate-500">(opcional — até {LIMITE_EMENDAS_NOTA}; a primeira é a principal)</span>
        {emendas.map((emenda) => (
          <div key={emenda.id} className="mt-1 flex max-w-full items-center gap-2 rounded-lg bg-slate-100 px-2.5 py-1.5 text-sm font-normal">
            <span className="truncate">Emenda {emenda.numero} — {emenda.objeto}</span>
            <button type="button" onClick={() => setEmendas((v) => v.filter((x) => x.id !== emenda.id))} aria-label={`Remover o vínculo com a emenda ${emenda.numero}`} className="ml-auto text-base leading-none text-slate-500 hover:text-slate-900">&times;</button>
          </div>
        ))}
        {emendas.length < LIMITE_EMENDAS_NOTA && (
          <>
            <input value={busca} onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 4);
                setBusca(v);
                if (!v) setSugestoes([]);
              }} inputMode="numeric" placeholder={emendas.length ? "Outra emenda: digite o número" : "Digite o número da emenda"} className={cn(campo, "block w-56")} />
            {sugestoes.length > 0 && (
              <ul className="mt-1 max-w-md overflow-hidden rounded-lg border border-slate-200 bg-white text-sm font-normal shadow-sm">
                {sugestoes.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setEmendas((v) => (v.some((x) => x.id === s.id) ? v : [...v, s]));
                        setBusca("");
                        setSugestoes([]);
                      }}
                      className="block w-full border-b border-slate-100 px-2.5 py-1.5 text-left last:border-0 hover:bg-slate-50"
                    >
                      <b>Nº {s.numero}</b> — {s.objeto}
                      <br />
                      <span className="text-xs text-slate-500">{s.vereador}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <label className={rotuloCampo}>
        Validade <span className="font-normal text-slate-500">(opcional — a nota sai da tela quando vencer)</span>
        <input type="date" value={validade} onChange={(e) => setValidade(e.target.value)} className={cn(campo, "block")} />
      </label>

      <div className={rotuloCampo}>
        Quem vê
        <div className="mt-1.5 flex flex-wrap gap-2">
          {(["eu", "gestores", "todos"] as VisibilidadeNota[]).map((v) => (
            <button key={v} type="button" onClick={() => setVisib(v)} aria-pressed={visib === v} className={pill(visib === v)}>
              {ROTULO_VISIBILIDADE[v]}
            </button>
          ))}
        </div>
        {visib === "todos" && emendas.length === 0 && !gestor && <p className="mt-1 text-xs font-normal text-amber-700">Nota geral para todos só administradores e gestores criam. Vincule a uma emenda sua ou escolha outro público.</p>}
      </div>

      <div className={rotuloCampo}>
        Cor
        <div className="mt-1.5 flex gap-2">
          {NOMES_CORES.map((c) => (
            <button key={c} type="button" aria-label={CORES_NOTA[c].nome} aria-pressed={cor === c} onClick={() => setCor(c)} className={cn("h-7 w-7 rounded-full border-[3px]", cor === c ? "border-slate-900" : "border-transparent")} style={{ background: CORES_NOTA[c].fundo }} />
          ))}
        </div>
      </div>

      <div>
        <label className="flex items-start gap-2 text-[0.8125rem]">
          <input type="checkbox" checked={fixada && !limiteAtingido} onChange={(e) => setFixada(e.target.checked)} disabled={limiteAtingido} className="mt-0.5" />
          <span><b>Fixar sobre a tela</b> — aparece para você em qualquer tela do módulo até concluir. Máximo de {LIMITE_FIXADAS} fixadas por pessoa ({Math.min(fixadasAtuais, LIMITE_FIXADAS)} em uso).</span>
        </label>
        {limiteAtingido && <p role="alert" className="ml-6 mt-1 text-xs font-medium text-amber-700">Você já tem {LIMITE_FIXADAS} notas fixadas sobre a tela. Para fixar esta, conclua ou solte uma das outras (abra a nota na tela e use “Soltar da tela”).</p>}
      </div>
      {gestor && (
        <label className="flex items-start gap-2 text-[0.8125rem]">
          <input type="checkbox" checked={aviso} onChange={(e) => setAviso(e.target.checked)} disabled={visib === "eu"} className="mt-0.5" />
          <span><b>Aviso na entrada</b> — aparece sobre a tela de quem pode ver a nota, ao entrar no módulo, até dar ciência. Só administradores e gestores criam.</span>
        </label>
      )}

      <div className="flex gap-2">
        <button type="button" onClick={criar} disabled={salvando} className="inline-flex min-h-9 items-center rounded-lg bg-[color:var(--modulo-texto)] px-4 text-sm font-semibold text-white disabled:opacity-60">
          {salvando ? "Criando…" : "Criar nota"}
        </button>
        <button type="button" onClick={aoCancelar} className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm hover:bg-slate-50">
          Cancelar
        </button>
      </div>
    </section>
  );
}
