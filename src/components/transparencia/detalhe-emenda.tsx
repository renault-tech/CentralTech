"use client";

import { Check, FileText, Info, Minus } from "lucide-react";

import { JanelaFicha } from "@/components/modulo/janela-ficha";
import { INFO_CATEGORIA } from "@/lib/emendas/categorias";
import { ROTULO_DRIVE, montarFicha, urlDocumento } from "@/lib/emendas/documentos-drive";
import { TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import { partes, situacaoPublica } from "@/lib/emendas/portal-agregados";
import type { LinhaPortal } from "@/lib/emendas/portal-tipos";
import { brl, dataBr, pct } from "@/lib/emendas/regras";

import { BarraExecucao, Legenda } from "./graficos";
import { SeloSituacao } from "./selos";

const NOME_MOV = { empenho: "Empenho", liquidacao: "Liquidação", pagamento: "Pagamento", anulacao: "Anulação" } as const;
const SUS = { sim: "Sim, houve anuência prévia do gestor do SUS", nao: "Não houve anuência prévia", nao_se_aplica: "Não se aplica" } as const;

export const ABAS_DETALHE = [
  { chave: "resumo", nome: "Resumo" },
  { chave: "quem", nome: "Quem e por quem" },
  { chave: "dinheiro", nome: "Dinheiro" },
  { chave: "documentos", nome: "Documentos" },
] as const;
export type AbaDetalhe = (typeof ABAS_DETALHE)[number]["chave"];

type Item = { rotulo: string; valor: React.ReactNode; inciso?: string; largo?: boolean; /** só exigível antes da execução (IN TCE-MG 05/2025, art. 7º, § 2º) */ antes?: boolean };

const vazio = (v: React.ReactNode) => v === null || v === undefined || v === "";

/**
 * Mostra só os campos preenchidos; os que faltam vão para um aviso único no fim do grupo,
 * em vez de uma fileira de "Não informado".
 */
function Campos({ itens, semExecucao }: { itens: Item[]; semExecucao: boolean }) {
  const cheios = itens.filter((i) => !vazio(i.valor));
  const antes = itens.filter((i) => vazio(i.valor) && i.antes && semExecucao);
  const faltam = itens.filter((i) => vazio(i.valor) && !(i.antes && semExecucao));
  return (
    <>
      {cheios.length > 0 && (
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {cheios.map((i) => (
            <div key={i.rotulo} className={i.largo ? "sm:col-span-2" : undefined}>
              <dt className="flex items-baseline gap-1.5 text-[0.75rem] text-[var(--p-tinta-3)]">
                {i.rotulo}
                {i.inciso && <span className="whitespace-nowrap text-[0.6875rem] tracking-wide opacity-75">art. 7º, {i.inciso}</span>}
              </dt>
              <dd className="mt-0.5 text-[0.90625rem] font-medium leading-snug text-[var(--p-tinta)]">{i.valor}</dd>
            </div>
          ))}
        </dl>
      )}
      {antes.length > 0 && (
        <p className="mt-4 flex gap-2 rounded-xl border border-[var(--p-linha)] bg-[var(--p-superficie-2)] p-3 text-[0.8125rem] leading-snug text-[var(--p-tinta-2)]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--p-tinta-3)]" aria-hidden />
          <span>
            <strong className="font-semibold text-[var(--p-tinta)]">A divulgar antes da execução:</strong> {antes.map((i) => i.rotulo.toLowerCase()).join(", ")} (IN TCE-MG 05/2025, art. 7º, § 2º).
          </span>
        </p>
      )}
      {faltam.length > 0 && (
        <p className="mt-3 text-[0.78125rem] italic text-[var(--p-tinta-3)]">Ainda não informado: {faltam.map((i) => i.rotulo.toLowerCase()).join(", ")}.</p>
      )}
    </>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-[var(--p-linha)] py-5 first:border-t-0 first:pt-0">
      <h3 className="portal-rotulo mb-3">{titulo}</h3>
      {children}
    </section>
  );
}

export function DetalheEmenda({ l, nomeEtapa, aba }: { l: LinhaPortal; nomeEtapa: (c: string) => string; aba: AbaDetalhe }) {
  const p = partes(l);
  const semExecucao = l.empenhado <= 0.004 && l.pago <= 0.004;
  const repasse = l.tipo !== "direta";
  const recebedor = l.beneficiario ?? (l.tipo === "direta" ? l.municipio : null);
  const cronograma =
    l.inicioPrevisto || l.terminoPrevisto
      ? `${l.inicioPrevisto ? dataBr(l.inicioPrevisto) : "—"} a ${l.terminoPrevisto ? dataBr(l.terminoPrevisto) : "—"}`
      : l.vigenciaInicio || l.vigenciaFim
        ? `${l.vigenciaInicio ? dataBr(l.vigenciaInicio) : "—"} a ${l.vigenciaFim ? dataBr(l.vigenciaFim) : "—"} (vigência do termo)`
        : null;
  const planos = l.documentos.filter((d) => d.tipo === "plano_trabalho");
  const relatorios = l.documentos.filter((d) => d.tipo === "relatorio_gestao");
  const anuencias = l.documentos.filter((d) => d.tipo === "anuencia_sus");

  if (aba === "quem")
    return (
      <div className="text-[var(--p-tinta)]">
        <Secao titulo="Quem indicou">
          <Campos
            semExecucao={semExecucao}
            itens={[
              { rotulo: "Vereador(a)", inciso: "I", valor: l.vereador },
              { rotulo: "Partido", inciso: "I", valor: l.partido },
              { rotulo: "Unidade parlamentar", inciso: "I", valor: l.unidadeParlamentar },
              { rotulo: "Emenda no orçamento", inciso: "II", valor: `nº ${l.numero}/${l.ano}${l.leiLoa ? ` · ${l.leiLoa}` : ""}` },
            ]}
          />
        </Secao>
        <Secao titulo="Para quem e por quem">
          <Campos
            semExecucao={semExecucao}
            itens={[
              { rotulo: "Tipo de execução", valor: TIPOS_EXECUCAO[l.tipo].nome },
              { rotulo: "Órgão executor", inciso: "V", valor: `${l.secretaria} · ${l.unidade}` },
              { rotulo: "Recebedor / beneficiário final", inciso: "XI", valor: recebedor },
              { rotulo: "CNPJ do recebedor", inciso: "XI", valor: l.cnpj },
              ...(l.categoriaBeneficiario ? [{ rotulo: "Natureza do beneficiário", valor: INFO_CATEGORIA[l.categoriaBeneficiario].nome }] : []),
              { rotulo: "Município", inciso: "XII", valor: l.municipio ? `${l.municipio}${l.municipioCnpj ? ` · CNPJ ${l.municipioCnpj}` : ""}` : null },
              { rotulo: "Gestor responsável (Prefeitura)", inciso: "XIV", valor: l.gestorPrefeitura, antes: true },
              ...(repasse ? [{ rotulo: "Gestor responsável (entidade)", inciso: "XIV", valor: l.gestorEntidade, antes: true }] : []),
              ...(l.saude ? [{ rotulo: "Anuência prévia do SUS", inciso: "XVII", valor: l.anuenciaSus ? SUS[l.anuenciaSus] : null, largo: true, antes: true }] : []),
            ]}
          />
        </Secao>
      </div>
    );

  if (aba === "dinheiro")
    return (
      <div className="text-[var(--p-tinta)]">
        <Secao titulo="Linha do tempo do dinheiro">
          <p className="mb-3 text-[0.75rem] text-[var(--p-tinta-3)]">Datas de disponibilização do recurso (art. 7º, XIII): o empenho reserva o valor, a liquidação confere a entrega e o pagamento transfere.</p>
          {l.movimentos.length === 0 ? (
            <p className="text-[0.875rem] text-[var(--p-tinta-2)]">Ainda sem movimentação financeira.</p>
          ) : (
            <ol className="relative ml-1.5 border-l border-[var(--p-linha-forte)]">
              {l.movimentos.map((m, i) => (
                <li key={i} className="relative pb-4 pl-5 last:pb-0">
                  <span
                    aria-hidden
                    className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-[var(--p-superficie)]"
                    style={{ background: m.tipo === "pagamento" ? "var(--s-pago)" : m.tipo === "anulacao" ? "var(--e-impedida)" : "var(--s-apagar)" }}
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="text-[0.875rem] font-semibold">{NOME_MOV[m.tipo]}</span>
                    <span className="text-[0.875rem] font-semibold tabular-nums">
                      {m.tipo === "anulacao" ? "− " : ""}
                      {brl(m.valor)}
                    </span>
                  </div>
                  <p className="text-[0.78125rem] text-[var(--p-tinta-3)]">
                    {m.data ? dataBr(m.data) : "data não informada"}
                    {m.numero ? ` · nº ${m.numero}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </Secao>
        <Secao titulo="Orçamento e instrumentos">
          <Campos
            semExecucao={semExecucao}
            itens={[
              { rotulo: "Funcional programática", valor: l.funcional },
              { rotulo: "Natureza da despesa", valor: l.natureza },
              { rotulo: "Grupo de natureza (GND)", inciso: "XV", valor: l.gnd ? `${l.gnd}${l.categoria ? ` · ${l.categoria}` : ""}` : null },
              { rotulo: "Fonte de recurso", valor: l.fonteRecurso, antes: true },
              ...(repasse ? [{ rotulo: l.instrumento === "convenio" ? "Convênio / contrato de rateio" : "Termo de fomento", inciso: "VIII", valor: l.termo, antes: true }] : []),
              { rotulo: "Processo administrativo", inciso: "VIII", valor: l.processo, antes: true },
              ...(l.contrato || !repasse ? [{ rotulo: "Contrato", inciso: "VIII", valor: l.contrato, antes: true }] : []),
              ...(repasse ? [{ rotulo: l.instrumento === "convenio" ? "Publicado em" : "Extrato publicado em", valor: l.extratoPublicadoEm ? dataBr(l.extratoPublicadoEm) : null, antes: true }] : []),
              ...(repasse ? [{ rotulo: "Banco e conta dos recursos", inciso: "XVI", valor: l.conta, largo: true, antes: true }] : []),
              ...(l.planoOutrasFontes != null && l.planoOutrasFontes > 0 ? [{ rotulo: "Outras fontes previstas no plano", inciso: "IX", valor: brl(l.planoOutrasFontes) }] : []),
            ]}
          />
          {repasse && l.contaNota && (
            <p className="mt-3 text-[0.8125rem] text-[var(--p-tinta-2)]" role="note">
              {l.contaNota}
            </p>
          )}
        </Secao>
      </div>
    );

  if (aba === "documentos")
    return (
      <div className="text-[var(--p-tinta)]">
        <Secao titulo="Documentos exigidos">
          <ul className="flex flex-col gap-2">
            {repasse || planos.length ? <ItemDocumento rotulo="Plano de trabalho" inciso="IX" docs={planos} vazio={semExecucao ? "Será anexado antes da execução (IN TCE-MG 05/2025, art. 7º, § 2º)." : undefined} /> : null}
            <ItemDocumento rotulo="Relatório de gestão" inciso="X" docs={relatorios} vazio="Disponibilizado até 30 de junho do ano seguinte ao recebimento dos recursos." />
            {anuencias.length > 0 && <ItemDocumento rotulo="Anuência do SUS" inciso="XVII" docs={anuencias} />}
          </ul>
        </Secao>
        {l.docsDrive.length > 0 && (
          <Secao titulo="Documentos de publicação">
            <ul className="flex flex-col gap-2">
              {l.docsDrive.map((d) => {
                const url = urlDocumento({ id: d.id, drive_file_id: d.fileId, no_app: d.noApp }, true);
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--p-linha)] p-3">
                    <FileText className="h-5 w-5 shrink-0 text-[var(--p-acento-texto)]" aria-hidden />
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.875rem] font-semibold">{ROTULO_DRIVE[d.tipo]}</p>
                      <p className="text-[0.75rem] text-[var(--p-tinta-3)]">{montarFicha(d, l).titulo}</p>
                    </div>
                    <JanelaFicha rotuloTipo={ROTULO_DRIVE[d.tipo]} ficha={montarFicha(d, l)} driveFileId={d.fileId} urlArquivo={url} versao={d.versao} rotuloBotao="Ver ficha" classeBotao="portal-botao-sec !min-h-9 !px-3 !text-[0.8125rem]" />
                    <a href={url} target="_blank" rel="noopener noreferrer" className="portal-botao-sec !min-h-9 !px-3 !text-[0.8125rem]">
                      Ver original
                    </a>
                  </li>
                );
              })}
            </ul>
          </Secao>
        )}
      </div>
    );

  return (
    <div className="text-[var(--p-tinta)]">
      <div className="mb-5 rounded-2xl bg-[var(--p-superficie-2)] p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="pt-serif text-[1.875rem] font-semibold tracking-tight tabular-nums">{brl(l.valor)}</p>
          <SeloSituacao s={situacaoPublica(l)} />
        </div>
        <div className="mt-3">
          <BarraExecucao p={p} altura={12} titulo={`Emenda nº ${l.numero}`} />
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-[0.8125rem]">
          {(
            [
              ["Pago", p.pago],
              ["Empenhado, a pagar", p.aPagar],
              ["Ainda não empenhado", p.aEmpenhar],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-[var(--p-tinta-3)]">{k}</dt>
              <dd className="font-semibold tabular-nums">{brl(v)}</dd>
              <dd className="text-[0.75rem] text-[var(--p-tinta-3)] tabular-nums">{pct(v / (l.valor || 1))}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3">
          <Legenda />
        </div>
        {p.impedido > 0 && <p className="mt-3 text-[0.8125rem] text-[var(--p-tinta-2)]">Emenda com impedimento: enquanto ele durar, o valor fica fora do total a executar.</p>}
      </div>
      <Secao titulo="O quê">
        {l.descricao && l.descricao !== l.objeto && <p className="mb-4 whitespace-pre-line text-[0.90625rem] leading-relaxed text-[var(--p-tinta-2)]">{l.descricao}</p>}
        <Campos
          semExecucao={semExecucao}
          itens={[
            { rotulo: "Localidade beneficiada", inciso: "VI", valor: l.localidade },
            { rotulo: "Cronograma previsto", inciso: "VII", valor: cronograma, antes: true },
            { rotulo: "Fase atual", valor: nomeEtapa(l.etapa) },
            { rotulo: "Área", valor: l.saude ? "Saúde (ações e serviços públicos de saúde)" : "Demais áreas" },
            ...(repasse || l.planoMetas ? [{ rotulo: "Finalidade e metas (plano de trabalho)", inciso: "IX", valor: l.planoMetas ? <span className="whitespace-pre-line">{l.planoMetas}</span> : null, largo: true, antes: true }] : []),
            ...(l.impedimento ? [{ rotulo: "Impedimento", valor: l.impedimento, largo: true }] : []),
          ]}
        />
      </Secao>
    </div>
  );
}

function ItemDocumento({ rotulo, inciso, docs, vazio: textoVazio }: { rotulo: string; inciso: string; docs: LinhaPortal["documentos"]; vazio?: string }) {
  return (
    <li className="flex items-start gap-3 rounded-2xl border border-[var(--p-linha)] p-3">
      <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${docs.length ? "bg-[var(--p-acento-suave)] text-[var(--p-acento-texto)]" : "bg-[var(--p-superficie-2)] text-[var(--p-tinta-3)]"}`}>
        {docs.length ? <Check className="h-4 w-4" aria-hidden /> : <Minus className="h-4 w-4" aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.875rem] font-semibold">
          {rotulo} <span className="text-[0.75rem] font-normal text-[var(--p-tinta-3)]">art. 7º, {inciso}</span>
        </p>
        {docs.length === 0 ? (
          <p className="text-[0.8125rem] text-[var(--p-tinta-3)]">{textoVazio ?? "Ainda não disponibilizado."}</p>
        ) : (
          <div className="mt-1.5 flex flex-wrap gap-2">
            {docs.map((d) => (
              <a key={d.id} href={`/transparencia/emendas/documento/${d.id}`} target="_blank" rel="noopener" className="portal-botao-sec !min-h-9 !px-3 !text-[0.8125rem]">
                <FileText className="h-4 w-4" aria-hidden />
                {d.competencia ? `${d.competencia} · ` : ""}Abrir PDF
              </a>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}
