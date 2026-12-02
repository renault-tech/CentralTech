"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import {
  decidirOrcamento,
  desfazerEtapa,
  excluirManutencao,
  registrarContabilidade,
  registrarNf,
  registrarOc,
  salvarManutencao,
  salvarObservacoesManutencao,
  type Resultado,
} from "@/lib/frotas/actions";
import { nfAcimaDaOc, nfsCompletas, totalOc } from "@/lib/frotas/regras";
import { lerValor, valorParaCampo } from "@/lib/frotas/entrada";
import { ESTILO_CAMPO_PADRAO } from "@/lib/utils";
import { Campo, CLASSE_BOTAO, CLASSE_BOTAO_PERIGO, CLASSE_BOTAO_SECUNDARIO, Mensagem } from "@/components/frotas/ui";
import type { Fornecedor, Manutencao } from "@/types/frotas";
import { useDialogos } from "@/components/ui/dialogos";

export type OpcaoVeiculo = { id: string; rotulo: string; grupo: string };

/** Registro do orçamento enviado pela secretaria (e a correção dele, enquanto não foi decidido). */
export function FormularioOrcamento({
  manutencao,
  veiculos,
  oficinas,
  servicosConhecidos,
  dataHoje,
  voltarPara,
}: {
  manutencao: Manutencao | null;
  veiculos: OpcaoVeiculo[];
  oficinas: Fornecedor[];
  servicosConhecidos: string[];
  dataHoje: string;
  voltarPara: string;
}) {
  const router = useRouter();
  const [veiculoId, setVeiculoId] = React.useState(manutencao?.veiculo_id ?? "");
  const [servico, setServico] = React.useState(manutencao?.servico ?? "");
  const [descricao, setDescricao] = React.useState(manutencao?.descricao ?? "");
  const [oficinaId, setOficinaId] = React.useState(manutencao?.fornecedor_id ?? "");
  const [valor, setValor] = React.useState(valorParaCampo(manutencao?.orcamento_valor));
  const [recebidoEm, setRecebidoEm] = React.useState(manutencao?.orcamento_recebido_em ?? dataHoje);
  const [observacoes, setObservacoes] = React.useState(manutencao?.observacoes ?? "");
  const [erro, setErro] = React.useState<string | null>(null);
  const [aviso, setAviso] = React.useState<string | null>(null);
  const [pendente, iniciar] = React.useTransition();
  const aberto = !manutencao || manutencao.status_analise === "a_analisar" || manutencao.status_analise === "novo_orcamento";

  const grupos = React.useMemo(() => {
    const mapa = new Map<string, OpcaoVeiculo[]>();
    for (const v of veiculos) mapa.set(v.grupo, [...(mapa.get(v.grupo) ?? []), v]);
    return [...mapa.entries()];
  }, [veiculos]);

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setAviso(null);
    const v = lerValor(valor);
    if (v === null || Number.isNaN(v)) return setErro("Informe o valor do orçamento (ex.: 4.850,00).");
    iniciar(async () => {
      const r = await salvarManutencao({
        id: manutencao?.id,
        veiculoId,
        fornecedorId: oficinaId || null,
        servico,
        descricao,
        orcamentoValor: v,
        orcamentoRecebidoEm: recebidoEm,
        observacoes,
      });
      if (!r.sucesso) return setErro(r.erro);
      if (r.aviso) return setAviso(r.aviso);
      router.replace(r.id ? `/frotas/manutencao?id=${r.id}` : voltarPara);
    });
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-3.5">
      <Campo rotulo="Veículo" htmlFor="m-veiculo">
        <select id="m-veiculo" required disabled={!!manutencao} value={veiculoId} onChange={(e) => setVeiculoId(e.target.value)} className={ESTILO_CAMPO_PADRAO}>
          <option value="">Escolha…</option>
          {grupos.map(([grupo, lista]) => (
            <optgroup key={grupo} label={grupo}>
              {lista.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.rotulo}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </Campo>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Serviço" htmlFor="m-servico" dica="Nome curto, igual para o mesmo tipo de serviço: é ele que compara com serviços parecidos.">
          <input id="m-servico" required list="m-servicos" value={servico} onChange={(e) => setServico(e.target.value)} className={ESTILO_CAMPO_PADRAO} maxLength={80} />
          <datalist id="m-servicos">
            {servicosConhecidos.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Campo>
        <Campo rotulo="Oficina" htmlFor="m-oficina" dica={oficinas.length === 0 ? "Cadastre as oficinas em Configurações." : undefined}>
          <select id="m-oficina" value={oficinaId} onChange={(e) => setOficinaId(e.target.value)} className={ESTILO_CAMPO_PADRAO}>
            <option value="">Não informada</option>
            {oficinas.filter((o) => o.ativo || o.id === oficinaId).map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo rotulo="Valor do orçamento" htmlFor="m-valor">
          <input id="m-valor" required disabled={!aberto} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" className={`${ESTILO_CAMPO_PADRAO} tabular-nums`} />
        </Campo>
        <Campo rotulo="Orçamento recebido em" htmlFor="m-recebido">
          <input id="m-recebido" type="date" required disabled={!aberto} value={recebidoEm} onChange={(e) => setRecebidoEm(e.target.value)} className={ESTILO_CAMPO_PADRAO} />
        </Campo>
      </div>
      {!aberto && <p className="text-xs text-slate-500">O orçamento já foi decidido: o valor e a data não mudam. Para outro valor, peça um novo orçamento.</p>}
      <Campo rotulo="Descrição do serviço" htmlFor="m-desc">
        <textarea id="m-desc" rows={2} value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={1000} className={ESTILO_CAMPO_PADRAO} />
      </Campo>
      <Campo rotulo="Observações" htmlFor="m-obs">
        <textarea id="m-obs" rows={2} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} maxLength={2000} className={ESTILO_CAMPO_PADRAO} />
      </Campo>
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
      {aviso && <Mensagem tipo="aviso">Salvo. {aviso}</Mensagem>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pendente} className={CLASSE_BOTAO}>
          {pendente ? "Salvando…" : manutencao ? "Salvar alterações" : "Registrar orçamento"}
        </button>
        {!manutencao && (
          <button type="button" onClick={() => router.replace(voltarPara)} className={CLASSE_BOTAO_SECUNDARIO}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}

/** A decisão do Setor de Frotas sobre o orçamento. */
export function PainelDecisao({ id }: { id: string }) {
  const [observacao, setObservacao] = React.useState("");
  const [erro, setErro] = React.useState<string | null>(null);
  const [pendente, iniciar] = React.useTransition();

  function decidir(decisao: "liberar" | "recusar" | "novo_orcamento") {
    setErro(null);
    if (decisao !== "liberar" && !observacao.trim()) return setErro("Escreva o motivo nas observações da análise.");
    iniciar(async () => {
      const r = await decidirOrcamento({ id, decisao, observacao });
      if (!r.sucesso) return setErro(r.erro);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <Campo rotulo="Observações da análise" htmlFor="d-obs">
        <textarea id="d-obs" rows={2} value={observacao} onChange={(e) => setObservacao(e.target.value)} maxLength={1000} className={ESTILO_CAMPO_PADRAO} placeholder="Motivo da liberação, da recusa ou do pedido de novo orçamento" />
      </Campo>
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pendente} onClick={() => decidir("liberar")} className={CLASSE_BOTAO}>
          Liberar serviço
        </button>
        <button type="button" disabled={pendente} onClick={() => decidir("novo_orcamento")} className={CLASSE_BOTAO_SECUNDARIO}>
          Pedir novo orçamento
        </button>
        <button type="button" disabled={pendente} onClick={() => decidir("recusar")} className={CLASSE_BOTAO_PERIGO}>
          Recusar
        </button>
      </div>
    </div>
  );
}

type EstadoEtapa = "feita" | "atual" | "bloqueada";

function brl(v: number | null) {
  return v === null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function data(iso: string | null) {
  return iso ? iso.split("-").reverse().join("/") : "—";
}

/** Uma etapa da documentação: resumo quando feita (com "Corrigir"), formulário quando é a vez, aviso quando ainda não pode. */
function CartaoEtapa({
  numero,
  titulo,
  estado,
  resumo,
  bloqueio,
  podeDesfazer,
  onDesfazer,
  children,
}: {
  numero: number | string;
  titulo: string;
  estado: EstadoEtapa;
  resumo: string;
  bloqueio: string;
  podeDesfazer: boolean;
  onDesfazer: () => void;
  children: (fechar: () => void) => React.ReactNode;
}) {
  const [editando, setEditando] = React.useState(false);
  const aberto = estado === "atual" || editando;
  return (
    <section className={`rounded-lg border p-3.5 ${estado === "atual" ? "border-[color:var(--modulo)] bg-white" : "border-slate-200 bg-slate-50"}`} aria-label={titulo}>
      <header className="flex flex-wrap items-center gap-2">
        <span
          className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${estado === "feita" ? "bg-[color:var(--modulo-texto)] text-white" : estado === "atual" ? "border-2 border-[color:var(--modulo)] text-[color:var(--modulo-tinta)]" : "border border-slate-300 text-slate-500"}`}
          aria-hidden
        >
          {estado === "feita" ? "✓" : numero}
        </span>
        <h4 className="text-sm font-semibold text-cataguases-marinho">{titulo}</h4>
        {estado === "feita" && !editando && (
          <span className="ml-auto flex gap-3 text-xs">
            <button type="button" onClick={() => setEditando(true)} className="font-medium text-[color:var(--modulo-tinta)] underline underline-offset-2">
              Corrigir
            </button>
            {podeDesfazer && (
              <button type="button" onClick={onDesfazer} className="font-medium text-red-700 underline underline-offset-2">
                Desfazer
              </button>
            )}
          </span>
        )}
      </header>
      {estado === "feita" && !editando && <p className="mt-1.5 break-words pl-8 text-[0.8125rem] text-slate-700">{resumo}</p>}
      {estado === "bloqueada" && <p className="mt-1.5 pl-8 text-[0.8125rem] text-slate-500">{bloqueio}</p>}
      {aberto && <div className="mt-3">{children(() => setEditando(false))}</div>}
    </section>
  );
}

type PropsEtapas = { manutencao: Manutencao; dataHoje: string; issPadraoPct?: number };

const ROTULO_TIPO_PAR = { peca: "peças", servico: "serviço" } as const;
const sufixoTipo = (t?: "peca" | "servico" | null) => (t ? ` — ${ROTULO_TIPO_PAR[t]}` : "");

/** OC, NF e Contabilidade: etapas separadas, cada uma salva sozinha e na hora em que acontece. Um orçamento dividido em peças e serviço tem duas OC e duas NF. */
export function EtapasDocumentacao({ manutencao: m, dataHoje, issPadraoPct = 0 }: PropsEtapas) {
  const { confirmar } = useDialogos();
  const [erro, setErro] = React.useState<string | null>(null);
  const [pendente, iniciar] = React.useTransition();
  const [querOc2, setQuerOc2] = React.useState(false);
  const temOc = !!m.oc_numero;
  const temNf = !!m.nf_numero;
  const temOc2 = !!m.oc2_numero;
  const temNf2 = !!m.nf2_numero;
  const nfOk = nfsCompletas(m);
  const temCtb = !!m.enviada_contabilidade_em;
  const dif = nfAcimaDaOc(m);

  async function desfazer(etapa: "oc" | "nf" | "oc2" | "nf2" | "contabilidade") {
    const aviso =
      etapa === "oc"
        ? "Desfazer a OC? Ela é apagada."
        : etapa === "oc2"
          ? "Desfazer a segunda OC? Ela é apagada."
          : etapa === "nf"
            ? "Desfazer a NF? Ela é apagada."
            : etapa === "nf2"
              ? "Desfazer a segunda NF? Ela é apagada."
              : "Desfazer o envio à Contabilidade?";
    if (!(await confirmar({ titulo: aviso, rotuloConfirmar: "Desfazer", tom: "perigo" }))) return;
    setErro(null);
    iniciar(async () => {
      const r = await desfazerEtapa({ id: m.id, etapa });
      if (!r.sucesso) return setErro(r.erro);
      if (etapa === "oc2") setQuerOc2(false);
    });
  }

  const total = totalOc(m);

  return (
    <div className="flex flex-col gap-3">
      {dif !== null && (
        <Mensagem tipo="aviso">
          A NF passa da OC em {brl(dif)} (comparado par a par, já somando o ISS retido). Confira com a oficina antes de enviar à Contabilidade.
        </Mensagem>
      )}
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
      <fieldset disabled={pendente} className="flex flex-col gap-3">
        <CartaoEtapa
          numero={1}
          titulo={`Ordem de compra (OC do IPM)${sufixoTipo(m.oc_tipo)}`}
          estado={temOc ? "feita" : "atual"}
          resumo={`OC ${m.oc_numero} · ${brl(m.oc_valor)} · emitida em ${data(m.oc_emitida_em)}`}
          bloqueio=""
          podeDesfazer={!temNf && !temOc2}
          onDesfazer={() => desfazer("oc")}
        >
          {(fechar) => <FormOc key={`oc-${m.atualizado_em}`} m={m} par={1} dataHoje={dataHoje} aoSalvar={fechar} />}
        </CartaoEtapa>
        {temOc && !temOc2 && !querOc2 && !temCtb && (
          <button type="button" onClick={() => setQuerOc2(true)} className="w-fit text-xs font-medium text-[color:var(--modulo-tinta)] underline underline-offset-2">
            + Adicionar segunda OC (orçamento dividido em peças e serviço)
          </button>
        )}
        {(temOc2 || querOc2) && (
          <CartaoEtapa
            numero="1b"
            titulo={`Segunda ordem de compra${sufixoTipo(m.oc2_tipo)}`}
            estado={temOc2 ? "feita" : "atual"}
            resumo={`OC ${m.oc2_numero} · ${brl(m.oc2_valor ?? null)} · emitida em ${data(m.oc2_emitida_em ?? null)}`}
            bloqueio=""
            podeDesfazer={!temNf2}
            onDesfazer={() => desfazer("oc2")}
          >
            {(fechar) => <FormOc key={`oc2-${m.atualizado_em}`} m={m} par={2} dataHoje={dataHoje} aoSalvar={fechar} />}
          </CartaoEtapa>
        )}
        <CartaoEtapa
          numero={2}
          titulo={`Nota fiscal da oficina${sufixoTipo(m.oc_tipo)}`}
          estado={temNf ? "feita" : temOc ? "atual" : "bloqueada"}
          resumo={`NF ${m.nf_numero} · ${brl(m.nf_valor)}${(m.nf_iss_valor ?? 0) > 0 ? ` (+ ISS retido ${brl(m.nf_iss_valor ?? 0)})` : ""} · emitida em ${data(m.nf_emissao)}`}
          bloqueio="Disponível depois de registrar a OC."
          podeDesfazer={!temCtb && !temNf2}
          onDesfazer={() => desfazer("nf")}
        >
          {(fechar) => <FormNf key={`nf-${m.atualizado_em}`} m={m} par={1} dataHoje={dataHoje} issPadraoPct={issPadraoPct} aoSalvar={fechar} />}
        </CartaoEtapa>
        {temOc2 && (
          <CartaoEtapa
            numero="2b"
            titulo={`Segunda nota fiscal${sufixoTipo(m.oc2_tipo)}`}
            estado={temNf2 ? "feita" : "atual"}
            resumo={`NF ${m.nf2_numero} · ${brl(m.nf2_valor ?? null)}${(m.nf2_iss_valor ?? 0) > 0 ? ` (+ ISS retido ${brl(m.nf2_iss_valor ?? 0)})` : ""} · emitida em ${data(m.nf2_emissao ?? null)}`}
            bloqueio=""
            podeDesfazer={!temCtb}
            onDesfazer={() => desfazer("nf2")}
          >
            {(fechar) => <FormNf key={`nf2-${m.atualizado_em}`} m={m} par={2} dataHoje={dataHoje} issPadraoPct={issPadraoPct} aoSalvar={fechar} />}
          </CartaoEtapa>
        )}
        <CartaoEtapa
          numero={3}
          titulo="Envio à Contabilidade"
          estado={temCtb ? "feita" : nfOk ? "atual" : "bloqueada"}
          resumo={`Enviada à Contabilidade em ${data(m.enviada_contabilidade_em)}`}
          bloqueio={temOc2 ? "Disponível depois de registrar a NF de cada OC." : "Disponível depois de registrar a NF."}
          podeDesfazer
          onDesfazer={() => desfazer("contabilidade")}
        >
          {(fechar) => <FormContabilidade key={`ct-${m.atualizado_em}`} m={m} dataHoje={dataHoje} aoSalvar={fechar} />}
        </CartaoEtapa>
        {total !== null && temOc2 && <p className="text-xs text-slate-500">Total das OC: {brl(total)}</p>}
      </fieldset>
      <Observacoes m={m} />
    </div>
  );
}

function useEnvio(aoSalvar: () => void) {
  const [erro, setErro] = React.useState<string | null>(null);
  const [aviso, setAviso] = React.useState<string | null>(null);
  const [pendente, iniciar] = React.useTransition();
  function enviar(acao: () => Promise<Resultado>) {
    setErro(null);
    setAviso(null);
    iniciar(async () => {
      const r = await acao();
      if (!r.sucesso) return setErro(r.erro);
      if (r.aviso) setAviso(r.aviso);
      else aoSalvar();
    });
  }
  return { erro, aviso, pendente, enviar, setErro };
}

function Rodape({ erro, aviso, pendente, rotulo }: { erro: string | null; aviso: string | null; pendente: boolean; rotulo: string }) {
  return (
    <>
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
      {aviso && <Mensagem tipo="aviso">{aviso}</Mensagem>}
      <div>
        <button type="submit" disabled={pendente} className={CLASSE_BOTAO}>
          {pendente ? "Salvando…" : rotulo}
        </button>
      </div>
    </>
  );
}

type PropsForm = { m: Manutencao; dataHoje: string; aoSalvar: () => void; par?: 1 | 2 };

function FormOc({ m, dataHoje, aoSalvar, par = 1 }: PropsForm) {
  const atualNumero = par === 2 ? m.oc2_numero : m.oc_numero;
  const atualValor = par === 2 ? (m.oc2_valor ?? null) : m.oc_valor;
  const atualEm = par === 2 ? m.oc2_emitida_em : m.oc_emitida_em;
  const atualTipo = par === 2 ? m.oc2_tipo : m.oc_tipo;
  // Na 2ª OC, o valor sugerido é o que sobrou do orçamento depois da 1ª.
  const sugestao = par === 2 ? Math.max(Math.round((m.orcamento_valor - (m.oc_valor ?? 0)) * 100) / 100, 0) : m.orcamento_valor;
  const [numero, setNumero] = React.useState(atualNumero ?? "");
  const [valor, setValor] = React.useState(valorParaCampo(atualValor ?? sugestao));
  const [emitida, setEmitida] = React.useState(atualEm ?? dataHoje);
  const [tipo, setTipo] = React.useState<"" | "servico" | "peca">(atualTipo ?? "");
  const { erro, aviso, pendente, enviar, setErro } = useEnvio(aoSalvar);
  const id = `o${par}`;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const v = lerValor(valor);
        if (v === null || Number.isNaN(v)) return setErro("Confira o valor (ex.: 4.850,00).");
        enviar(() => registrarOc({ id: m.id, par, tipo: tipo || null, ocNumero: numero, ocValor: v, ocEmitidaEm: emitida }));
      }}
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <Campo rotulo="Nº da OC" htmlFor={`${id}-num`}>
          <input id={`${id}-num`} value={numero} onChange={(e) => setNumero(e.target.value)} className={ESTILO_CAMPO_PADRAO} placeholder="ex.: 1841/2026" maxLength={40} required />
        </Campo>
        <Campo rotulo="Valor da OC" htmlFor={`${id}-val`}>
          <input id={`${id}-val`} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className={`${ESTILO_CAMPO_PADRAO} tabular-nums`} placeholder="0,00" required />
        </Campo>
        <Campo rotulo="OC emitida em" htmlFor={`${id}-em`}>
          <input id={`${id}-em`} type="date" value={emitida} onChange={(e) => setEmitida(e.target.value)} className={ESTILO_CAMPO_PADRAO} required />
        </Campo>
        <Campo rotulo="Refere-se a" htmlFor={`${id}-tipo`}>
          <select id={`${id}-tipo`} value={tipo} onChange={(e) => setTipo(e.target.value as "" | "servico" | "peca")} className={ESTILO_CAMPO_PADRAO}>
            <option value="">Não separar</option>
            <option value="peca">Peças</option>
            <option value="servico">Serviço (mão de obra)</option>
          </select>
        </Campo>
      </div>
      <Rodape erro={erro} aviso={aviso} pendente={pendente} rotulo={par === 2 ? "Registrar segunda OC" : "Registrar OC"} />
    </form>
  );
}

function FormNf({ m, dataHoje, aoSalvar, par = 1, issPadraoPct = 0 }: PropsForm & { issPadraoPct?: number }) {
  const atualNumero = par === 2 ? m.nf2_numero : m.nf_numero;
  const atualEm = par === 2 ? m.nf2_emissao : m.nf_emissao;
  const atualValor = par === 2 ? (m.nf2_valor ?? null) : m.nf_valor;
  const atualIss = par === 2 ? (m.nf2_iss_valor ?? 0) : (m.nf_iss_valor ?? 0);
  const ocDoPar = par === 2 ? (m.oc2_valor ?? null) : m.oc_valor;
  const [numero, setNumero] = React.useState(atualNumero ?? "");
  const [emissao, setEmissao] = React.useState(atualEm ?? dataHoje);
  const [valor, setValor] = React.useState(valorParaCampo(atualValor));
  const [iss, setIss] = React.useState(atualIss > 0 ? valorParaCampo(atualIss) : "");
  const { erro, aviso, pendente, enviar, setErro } = useEnvio(aoSalvar);
  const digitado = lerValor(valor);
  const issDigitado = iss.trim() === "" ? 0 : lerValor(iss);
  const valido = digitado !== null && !Number.isNaN(digitado) && issDigitado !== null && !Number.isNaN(issDigitado);
  const bruto = valido ? Math.round((digitado + issDigitado) * 100) / 100 : null;
  const acima = ocDoPar !== null && bruto !== null && bruto > ocDoPar;
  const id = `n${par}`;
  // O ISS é retido em cima do valor da OC (que é bruto): a sugestão calcula o percentual padrão sobre ela.
  const sugestaoIss = ocDoPar !== null && issPadraoPct > 0 ? Math.round(ocDoPar * issPadraoPct) / 100 : null;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valido || digitado === null || issDigitado === null) return setErro("Confira os valores (ex.: 4.850,00).");
        enviar(() => registrarNf({ id: m.id, par, nfNumero: numero, nfEmissao: emissao, nfValor: digitado, nfIss: issDigitado }));
      }}
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <Campo rotulo="Nº da NF" htmlFor={`${id}-num`}>
          <input id={`${id}-num`} value={numero} onChange={(e) => setNumero(e.target.value)} className={ESTILO_CAMPO_PADRAO} maxLength={40} required />
        </Campo>
        <Campo rotulo="Data de emissão" htmlFor={`${id}-em`}>
          <input id={`${id}-em`} type="date" value={emissao} onChange={(e) => setEmissao(e.target.value)} className={ESTILO_CAMPO_PADRAO} required />
        </Campo>
        <Campo rotulo="Valor da NF (líquido)" htmlFor={`${id}-val`}>
          <input id={`${id}-val`} inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className={`${ESTILO_CAMPO_PADRAO} tabular-nums`} placeholder="0,00" required />
        </Campo>
        <Campo rotulo="ISS retido (R$)" htmlFor={`${id}-iss`} dica="Só nas NF de serviço. A OC não tem esse desconto, então o valor entra na comparação.">
          <input id={`${id}-iss`} inputMode="decimal" value={iss} onChange={(e) => setIss(e.target.value)} className={`${ESTILO_CAMPO_PADRAO} tabular-nums`} placeholder="0,00" />
        </Campo>
      </div>
      {sugestaoIss !== null && (
        <button type="button" onClick={() => setIss(valorParaCampo(sugestaoIss))} className="w-fit text-xs font-medium text-[color:var(--modulo-tinta)] underline underline-offset-2">
          Usar {issPadraoPct.toLocaleString("pt-BR")}% da OC ({brl(sugestaoIss)}) como ISS retido
        </button>
      )}
      {acima && <Mensagem tipo="aviso">Valor da NF + ISS ({brl(bruto)}) passa da OC ({brl(ocDoPar)}). Dá para salvar, mas confira com a oficina.</Mensagem>}
      <Rodape erro={erro} aviso={aviso} pendente={pendente} rotulo={par === 2 ? "Registrar segunda NF" : "Registrar NF"} />
    </form>
  );
}

function FormContabilidade({ m, dataHoje, aoSalvar }: PropsForm) {
  const [dataEnvio, setDataEnvio] = React.useState(m.enviada_contabilidade_em ?? dataHoje);
  const { erro, aviso, pendente, enviar } = useEnvio(aoSalvar);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        enviar(() => registrarContabilidade({ id: m.id, enviadaContabilidadeEm: dataEnvio }));
      }}
    >
      <div className="max-w-xs">
        <Campo rotulo="Enviada à Contabilidade em" htmlFor="c-em">
          <input id="c-em" type="date" value={dataEnvio} onChange={(e) => setDataEnvio(e.target.value)} className={ESTILO_CAMPO_PADRAO} required />
        </Campo>
      </div>
      <Rodape erro={erro} aviso={aviso} pendente={pendente} rotulo="Registrar envio" />
    </form>
  );
}

/** Observações e exclusão da manutenção. */
function Observacoes({ m }: { m: Manutencao }) {
  const router = useRouter();
  const { confirmar } = useDialogos();
  const [texto, setTexto] = React.useState(m.observacoes ?? "");
  const [erro, setErro] = React.useState<string | null>(null);
  const [ok, setOk] = React.useState(false);
  const [pendente, iniciar] = React.useTransition();
  return (
    <div className="flex flex-col gap-2 border-t border-slate-100 pt-3.5">
      <Campo rotulo="Observações" htmlFor="r-obs">
        <textarea id="r-obs" rows={2} value={texto} onChange={(e) => { setTexto(e.target.value); setOk(false); }} maxLength={2000} className={ESTILO_CAMPO_PADRAO} />
      </Campo>
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
      {ok && !erro && <Mensagem tipo="ok">Salvo.</Mensagem>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pendente}
          className={CLASSE_BOTAO_SECUNDARIO}
          onClick={() =>
            iniciar(async () => {
              setErro(null);
              const r = await salvarObservacoesManutencao({ id: m.id, observacoes: texto });
              if (!r.sucesso) return setErro(r.erro);
              setOk(true);
            })
          }
        >
          Salvar observações
        </button>
        <button
          type="button"
          disabled={pendente}
          className={`${CLASSE_BOTAO_PERIGO} ml-auto`}
          onClick={async () => {
            if (!(await confirmar({ titulo: "Excluir esta manutenção?", mensagem: "O histórico da alteração fica registrado.", rotuloConfirmar: "Excluir", tom: "perigo" }))) return;
            iniciar(async () => {
              const r = await excluirManutencao(m.id);
              if (!r.sucesso) return setErro(r.erro);
              router.replace("/frotas/manutencao");
            });
          }}
        >
          Excluir manutenção
        </button>
      </div>
      <p className="text-xs text-slate-500">Cada etapa é salva na hora em que acontece. Datas fora de ordem são recusadas, e cada alteração fica registrada.</p>
    </div>
  );
}
