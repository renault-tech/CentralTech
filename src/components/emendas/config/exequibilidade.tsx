"use client";

import * as React from "react";

import { CampoDocumento } from "@/components/modulo/campo-documento";
import { problemaDoDocumento } from "@/lib/emendas/documentos";
import { Check, Trash2 } from "lucide-react";

import { BaseLegalLinha } from "@/components/emendas/base-legal";
import { BOTAO, CAMPO, Erro, Secao, useSalvar } from "@/components/emendas/config/editores";
import { registrarImpedimentosEmLote, removerParecer, salvarDadosPublicacao, salvarDatasExercicio, salvarParecer, salvarPermissaoLancamentos } from "@/lib/emendas/actions-config";
import { brl, dataBr } from "@/lib/emendas/regras";
import type { Exercicio, ParecerExequibilidade, Secretaria } from "@/types/emendas";
import { AvisoOk } from "@/components/ui/toaster";
import { qtd } from "@/lib/plural";

/** Datas do ano, preenchidas uma vez: valem para todas as emendas. */
export function EditorDadosPublicacao({ exercicio }: { exercicio: Exercicio }) {
  const [nome, setNome] = React.useState(exercicio.municipio_nome ?? "");
  const [cnpj, setCnpj] = React.useState(exercicio.municipio_cnpj ?? "");
  const [unidade, setUnidade] = React.useState(exercicio.unidade_parlamentar ?? "");
  const { erro, salvando, salvar } = useSalvar();
  const [salvo, setSalvo] = React.useState(false);
  const mudou = () => setSalvo(false);
  return (
    <Secao
      titulo={`Dados de publicação de ${exercicio.ano}`}
      apoio="Divulgados em cada emenda no portal público: Município e CNPJ do recebedor, e a unidade parlamentar (IN TCE-MG 05/2025, art. 7º, I, XI e XII)."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Município
          <input className={CAMPO} maxLength={200} value={nome} placeholder="Município de Cataguases" onChange={(e) => { setNome(e.target.value); mudou(); }} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          CNPJ do Município
          <CampoDocumento tipo="cnpj" className={CAMPO} value={cnpj} onChange={(v) => { setCnpj(v); mudou(); }} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Unidade parlamentar
          <input className={CAMPO} maxLength={200} value={unidade} placeholder="Câmara Municipal de Cataguases" onChange={(e) => { setUnidade(e.target.value); mudou(); }} />
        </label>
      </div>
      <BaseLegalLinha chave="publicidade" className="mt-2" />
      <div className="mt-3 flex items-center gap-3">
        <button type="button" className={BOTAO} disabled={salvando || problemaDoDocumento("cnpj", cnpj) !== null} onClick={() => void salvar(() => salvarDadosPublicacao({ ano: exercicio.ano, municipioNome: nome, municipioCnpj: cnpj, unidadeParlamentar: unidade }), () => setSalvo(true))}>
          {salvando ? "Salvando…" : "Salvar"}
        </button>
        {salvo && <AvisoOk>Salvo.</AvisoOk>}
      </div>
      <Erro texto={erro} />
    </Secao>
  );
}

export function EditorDatasExercicio({ exercicio }: { exercicio: Exercicio }) {
  const [loa, setLoa] = React.useState(exercicio.data_aprovacao_loa ?? "");
  const [lei, setLei] = React.useState(exercicio.numero_lei_loa ?? "");
  const [prazo, setPrazo] = React.useState(exercicio.prazo_exequibilidade ?? "");
  const { erro, salvando, salvar } = useSalvar();
  const [salvo, setSalvo] = React.useState(false);

  return (
    <Secao
      titulo={`Datas de ${exercicio.ano}`}
      apoio="Preenchidas uma vez, valem para todas as emendas do ano: a fase “Indicada na LOA” e o alerta de prazo de exequibilidade saem daqui."
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Aprovação da LOA
          <input type="date" className={CAMPO} value={loa} onChange={(e) => { setLoa(e.target.value); setSalvo(false); }} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Lei da LOA (número)
          <input className={CAMPO} value={lei} maxLength={60} placeholder="Ex.: Lei nº 4.500/2025" onChange={(e) => { setLei(e.target.value); setSalvo(false); }} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Prazo de exequibilidade técnica
          <input type="date" className={CAMPO} value={prazo} onChange={(e) => { setPrazo(e.target.value); setSalvo(false); }} />
        </label>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        O prazo de exequibilidade é a data limite para cada secretaria informar se as emendas dela podem ser cumpridas.
      </p>
      <BaseLegalLinha chave="exequibilidade" className="mt-1" />
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          className={BOTAO}
          disabled={salvando}
          onClick={() =>
            void salvar(
              () => salvarDatasExercicio({ ano: exercicio.ano, dataLoa: loa || null, numeroLei: lei, prazoExequibilidade: prazo || null }),
              () => setSalvo(true)
            )
          }
        >
          {salvando ? "Salvando…" : "Salvar datas"}
        </button>
        {salvo && (
          <span className="inline-flex items-center gap-1 text-sm text-green-700">
            <Check className="h-4 w-4" aria-hidden /> Salvo
          </span>
        )}
      </div>
      <Erro texto={erro} />
    </Secao>
  );
}

/** Permissão das secretarias para corrigir número e data de empenho, liquidação e pagamento. */
export function EditorPermissaoLancamentos({ exercicio }: { exercicio: Exercicio }) {
  const [permitir, setPermitir] = React.useState(exercicio.secretaria_edita_lancamentos);
  const { erro, salvando, salvar } = useSalvar();
  return (
    <Secao
      titulo={`Correção de lançamentos pelas secretarias — ${exercicio.ano}`}
      apoio="Quando ligado, perfis de secretaria podem corrigir o número e a data de empenhos, liquidações e pagamentos das emendas que editam. A correção vai para a tela Aprovações e só vale depois que o gestor aprova."
    >
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          className="h-4 w-4"
          checked={permitir}
          disabled={salvando}
          onChange={(e) => {
            const novo = e.target.checked;
            setPermitir(novo);
            void salvar(() => salvarPermissaoLancamentos({ ano: exercicio.ano, permitir: novo }));
          }}
        />
        Permitir que as secretarias proponham correção de empenho, liquidação e pagamento
      </label>
      <Erro texto={erro} />
    </Secao>
  );
}

/** Parecer de exequibilidade: um por secretaria e ano. */
export function EditorPareceres({
  ano,
  prazo,
  secretarias,
  pareceres,
  emendasPorSecretaria,
  emendasDaSecretaria,
}: {
  ano: number;
  prazo: string | null;
  secretarias: Secretaria[];
  pareceres: ParecerExequibilidade[];
  emendasPorSecretaria: Record<string, number>;
  emendasDaSecretaria: Record<string, EmendaDaSecretaria[]>;
}) {
  const porSecretaria = new Map(pareceres.map((p) => [p.secretaria_id, p]));
  const hoje = new Date().toISOString().slice(0, 10);
  return (
    <Secao
      titulo="Parecer de exequibilidade por secretaria"
      apoio="Cada secretaria informa se as emendas dela podem ser cumpridas. O parecer vale para todas as emendas dela no ano; exceções são registradas como impedimento na própria emenda."
    >
      {prazo && (
        <p className="mb-2 text-[0.8125rem] text-slate-700">
          Prazo: <strong>{dataBr(prazo)}</strong>
          {prazo < hoje && " (vencido)"}
        </p>
      )}
      <div aria-hidden className="hidden items-center gap-3 border-b border-slate-200 pb-1 text-xs font-medium text-slate-600 md:flex">
        <span className="flex-1">Secretaria</span>
        <span className="w-[9.5rem]">Data do parecer</span>
        <span className="w-[12rem]">Protocolo</span>
        <span className="w-[8.5rem]" />
      </div>
      <ul className="divide-y divide-slate-200/70">
        {secretarias.map((s) => (
          <LinhaParecer key={s.id} ano={ano} secretaria={s} parecer={porSecretaria.get(s.id)} emendas={emendasPorSecretaria[s.id] ?? 0} lista={emendasDaSecretaria[s.id] ?? []} vencido={!!prazo && prazo < hoje} />
        ))}
      </ul>
    </Secao>
  );
}

function LinhaParecer({
  ano,
  secretaria,
  parecer,
  emendas,
  lista,
  vencido,
}: {
  ano: number;
  secretaria: Secretaria;
  parecer?: ParecerExequibilidade;
  emendas: number;
  lista: EmendaDaSecretaria[];
  vencido: boolean;
}) {
  const [data, setData] = React.useState(parecer?.data ?? "");
  const [protocolo, setProtocolo] = React.useState(parecer?.protocolo ?? "");
  const { erro, salvando, salvar } = useSalvar();
  return (
    <li className="py-1.5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-52">
          <p className="text-sm font-medium text-cataguases-marinho">{secretaria.nome}</p>
          <p className="text-xs text-slate-500">
            {emendas} emenda{emendas === 1 ? "" : "s"} ·{" "}
            {parecer ? <span className="text-green-700">parecer em {dataBr(parecer.data)}</span> : <span className={vencido ? "text-red-700" : ""}>sem parecer</span>}
          </p>
        </div>
        <label className="flex w-[9.5rem] flex-col gap-1 text-xs font-medium text-slate-600">
          <span className="md:sr-only">Data do parecer</span>
          <input type="date" className={CAMPO} value={data} onChange={(e) => setData(e.target.value)} />
        </label>
        <label className="flex w-[12rem] min-w-0 flex-col gap-1 text-xs font-medium text-slate-600">
          <span className="md:sr-only">Protocolo</span>
          <input className={CAMPO} value={protocolo} maxLength={80} onChange={(e) => setProtocolo(e.target.value)} />
        </label>
        <span className="flex w-[8.5rem] items-center gap-1">
        <button type="button" className={BOTAO} disabled={salvando || !data} onClick={() => void salvar(() => salvarParecer({ ano, secretariaId: secretaria.id, data, protocolo }))}>
          Salvar
        </button>
        {parecer && (
          <button
            type="button"
            aria-label={`Remover parecer de ${secretaria.nome}`}
            className="rounded p-2 text-slate-500 hover:bg-slate-100"
            disabled={salvando}
            onClick={() => void salvar(() => removerParecer(ano, secretaria.id), () => { setData(""); setProtocolo(""); })}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
        </span>
      </div>
      <Erro texto={erro} />
      {parecer && lista.length > 0 && <ImpedimentosEmLote ano={ano} secretariaId={secretaria.id} protocolo={parecer.protocolo} lista={lista} />}
    </li>
  );
}

export type EmendaDaSecretaria = { id: string; numero: number; objeto: string; valor: number; impedida: boolean };

/** Marca as emendas que o parecer diz não serem exequíveis e registra o impedimento técnico de uma vez. */
function ImpedimentosEmLote({ ano, secretariaId, protocolo, lista }: { ano: number; secretariaId: string; protocolo: string | null; lista: EmendaDaSecretaria[] }) {
  const [aberto, setAberto] = React.useState(false);
  const [marcadas, setMarcadas] = React.useState<Set<string>>(new Set());
  const [justificativa, setJustificativa] = React.useState(protocolo ? `Inexequível conforme parecer da secretaria (protocolo ${protocolo}).` : "Inexequível conforme parecer da secretaria.");
  const [msg, setMsg] = React.useState<string | null>(null);
  const { erro, salvando, salvar } = useSalvar();
  const livres = lista.filter((e) => !e.impedida);

  function alternar(id: string) {
    setMarcadas((m) => {
      const n = new Set(m);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  return (
    <div className="mt-2">
      <button type="button" className="text-xs font-medium text-[#5B3FA8] hover:underline" onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
        {aberto ? "Fechar" : "Marcar emendas não exequíveis"}
      </button>
      {aberto && (
        <div className="mt-2 flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto text-[0.8125rem]">
            {lista.map((e) => (
              <li key={e.id} className="flex items-start gap-2">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-[#6B4FBB]"
                  checked={marcadas.has(e.id)}
                  disabled={e.impedida || salvando}
                  onChange={() => alternar(e.id)}
                  aria-label={`Emenda ${e.numero} não exequível`}
                />
                <span className={e.impedida ? "text-slate-400" : "text-slate-800"}>
                  <span className="font-mono text-xs">nº {e.numero}</span> · {e.objeto} · {brl(e.valor)}
                  {e.impedida && " (já impedida)"}
                </span>
              </li>
            ))}
          </ul>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Justificativa do impedimento
            <textarea className={CAMPO} rows={2} maxLength={2000} value={justificativa} onChange={(e) => setJustificativa(e.target.value)} />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={BOTAO} disabled={salvando || marcadas.size === 0} onClick={() => setMarcadas(new Set())}>
              Limpar
            </button>
            <button
              type="button"
              className={BOTAO}
              disabled={salvando || marcadas.size === 0}
              onClick={() => {
                setMsg(null);
                void salvar(async () => {
                  const r = await registrarImpedimentosEmLote({ ano, secretariaId, emendaIds: Array.from(marcadas), justificativa });
                  if (r.sucesso) {
                    setMsg(`${qtd(r.criados ?? 0, "impedimento registrado", "impedimentos registrados")}${r.jaImpedidas ? `; ${r.jaImpedidas} já tinha(m) impedimento` : ""}.`);
                    setMarcadas(new Set());
                  }
                  return r;
                });
              }}
            >
              Registrar impedimento em {qtd(marcadas.size, "emenda")}
            </button>
            {livres.length === 0 && <span className="text-xs text-slate-500">Todas as emendas já estão impedidas.</span>}
          </div>
          {msg && <AvisoOk>{msg}</AvisoOk>}
          <Erro texto={erro} />
        </div>
      )}
    </div>
  );
}
