"use client";

import * as React from "react";
import { AlertTriangle, Check, Circle, CircleDot, ExternalLink, FileText, Info, Link2, Mail, Printer } from "lucide-react";

import { TIPOS_EXECUCAO } from "@/lib/emendas/fases";
import { objetoResumido } from "@/lib/emendas/objeto-resumido";
import { partes, situacaoPublica } from "@/lib/emendas/portal-agregados";
import { documentosDaEmenda } from "@/lib/emendas/portal-documentos";
import type { LinhaPortal } from "@/lib/emendas/portal-tipos";
import { brl, dataBr } from "@/lib/emendas/regras";

import { BarraExecucao, SERIES } from "./graficos";
import { SeloSituacao } from "./selos";
import { CabecalhoImpresso, parcela } from "./vistas";

const NOME_MOV = { empenho: "Empenho", liquidacao: "Liquidação", pagamento: "Pagamento", anulacao: "Anulação de empenho" } as const;
const SUS = { sim: "Sim, houve anuência prévia do gestor do SUS", nao: "Não houve anuência prévia", nao_se_aplica: "Não se aplica" } as const;

export const ABAS_DETALHE = [
  { chave: "resumo", nome: "Resumo" },
  { chave: "envolvidos", nome: "Envolvidos" },
  { chave: "dinheiro", nome: "Dinheiro" },
  { chave: "documentos", nome: "Documentos" },
] as const;
export type AbaDetalhe = (typeof ABAS_DETALHE)[number]["chave"];

type Item = { rotulo: string; valor: React.ReactNode; inciso?: string; largo?: boolean; /** só exigível antes da execução (IN TCE-MG 05/2025, art. 7º, § 2º) */ antes?: boolean };

const vazio = (v: React.ReactNode) => v === null || v === undefined || v === "";

/**
 * Mostra só os campos preenchidos; os que faltam vão para um aviso único no fim do grupo,
 * em vez de uma fileira de "Não informado". Nada é escondido: o que falta é dito.
 */
function Campos({ itens, semExecucao }: { itens: Item[]; semExecucao: boolean }) {
  const cheios = itens.filter((i) => !vazio(i.valor));
  const antes = itens.filter((i) => vazio(i.valor) && i.antes && semExecucao);
  const faltam = itens.filter((i) => vazio(i.valor) && !(i.antes && semExecucao));
  return (
    <>
      {cheios.length > 0 && (
        <dl className="pt-campos">
          {cheios.map((i) => (
            <div key={i.rotulo} className={i.largo ? "largo" : undefined}>
              <dt>
                {i.rotulo}
                {i.inciso && <span title={`IN TCE-MG 05/2025, ${i.inciso}`}>{i.inciso.replace("art. 7º, ", "")}</span>}
              </dt>
              <dd>{i.valor}</dd>
            </div>
          ))}
        </dl>
      )}
      {antes.length > 0 && (
        <p className="pt-aviso-campo">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            <strong>A divulgar antes da execução:</strong> {antes.map((i) => i.rotulo.toLowerCase()).join(", ")}.
          </span>
        </p>
      )}
      {faltam.length > 0 && (
        <p className="pt-aviso-campo">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            <strong>Ainda não informado:</strong> {faltam.map((i) => i.rotulo.toLowerCase()).join(", ")}.
          </span>
        </p>
      )}
    </>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="pt-secao">
      <h3>{titulo}</h3>
      {children}
    </section>
  );
}

const semExecucao = (l: LinhaPortal) => l.empenhado <= 0.004 && l.pago <= 0.004;
const periodo = (a: string | null, b: string | null) => (a || b ? `${a ? dataBr(a) : "—"} a ${b ? dataBr(b) : "—"}` : null);

/* ———————— o caminho desta emenda, da lei ao relatório ———————— */

type Passo = { nome: string; estado: "feito" | "andamento" | "falta" | "parado"; texto: string };

function passosDaEmenda(l: LinhaPortal, dataLoa: string | null): Passo[] {
  const data = (t: "empenho" | "pagamento", qual: "primeira" | "ultima") => {
    const ds = l.movimentos.filter((m) => m.tipo === t && m.data).map((m) => m.data!).sort();
    return ds.length ? dataBr(qual === "primeira" ? ds[0] : ds[ds.length - 1]) : null;
  };
  const impedida = l.situacao === "impedida";
  const repasse = l.tipo !== "direta";
  const passos: Passo[] = [{ nome: "Aprovada no orçamento", estado: "feito", texto: [l.leiLoa, dataLoa ? dataBr(dataLoa) : null].filter(Boolean).join(", ") || `Exercício ${l.ano}` }];
  if (impedida) {
    passos.push({ nome: l.impedimento ?? "Com impedimento", estado: "parado", texto: "Execução suspensa enquanto o impedimento durar" });
    return passos;
  }
  const instrumento = repasse ? l.termo : (l.processo ?? l.contrato);
  passos.push({
    nome: repasse ? (l.instrumento === "convenio" ? "Convênio assinado" : "Termo assinado") : "Processo de compra",
    estado: instrumento ? "feito" : semExecucao(l) ? "falta" : "andamento",
    texto: instrumento ? `nº ${instrumento}${repasse && l.extratoPublicadoEm ? `, publicado em ${dataBr(l.extratoPublicadoEm)}` : ""}` : semExecucao(l) ? "Em preparação" : "Número ainda não informado",
  });
  passos.push({
    nome: "Empenho",
    estado: l.empenhado <= 0.004 ? "falta" : l.aEmpenhar > 0.004 ? "andamento" : "feito",
    texto: l.empenhado <= 0.004 ? "Ainda não reservado" : [brl(l.empenhado), data("empenho", "primeira") && `desde ${data("empenho", "primeira")}`].filter(Boolean).join(", "),
  });
  const paga = situacaoPublica(l) === "paga";
  passos.push({
    nome: "Pagamento",
    estado: paga ? "feito" : l.pago > 0.004 ? "andamento" : "falta",
    texto: l.pago <= 0.004 ? "Ainda não pago" : [brl(l.pago), data("pagamento", "ultima") && `último em ${data("pagamento", "ultima")}`].filter(Boolean).join(", "),
  });
  const rel = documentosDaEmenda(l).find((d) => d.tipo === "relatorio_gestao")!;
  passos.push({ nome: "Relatório de gestão", estado: rel.arquivos.length ? "feito" : "falta", texto: rel.arquivos.length ? "Publicado" : rel.falta });
  return passos;
}
const ICONE_PASSO = { feito: Check, andamento: CircleDot, falta: Circle, parado: AlertTriangle } as const;
const NOME_ESTADO = { feito: "concluído", andamento: "em andamento", falta: "ainda não", parado: "parado" } as const;

/* ———————— partes do detalhe (as mesmas na tela e na ficha impressa) ———————— */

function Resumo({ l, dataLoa }: { l: LinhaPortal; dataLoa: string | null }) {
  const p = partes(l);
  const repasse = l.tipo !== "direta";
  const cronograma = periodo(l.inicioPrevisto, l.terminoPrevisto) ?? periodo(l.vigenciaInicio, l.vigenciaFim);
  const impedida = l.situacao === "impedida";
  const s = situacaoPublica(l);
  return (
    <>
      <div className="pt-valor">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="total">{brl(l.valor)}</p>
          <SeloSituacao s={s} />
        </div>
        {!impedida && (
          <>
            <BarraExecucao p={p} altura={10} titulo={`Emenda nº ${l.numero}`} />
            <dl>
              {SERIES.filter((x) => p[x.chave] > 0.004).map((x) => (
                <div key={x.chave}>
                  <dt>
                    <i className={x.classe} aria-hidden /> {x.nome}
                  </dt>
                  <dd>
                    {brl(p[x.chave])} <span>{parcela(p[x.chave], l.valor)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {l.empenhado > l.valor + 0.004 && <p className="pt-nota">O empenhado passa do valor da emenda; a diferença é paga com outro recurso do Município.</p>}
      </div>
      <Secao titulo="Caminho desta emenda">
        <ol className="pt-passos">
          {passosDaEmenda(l, dataLoa).map((x) => {
            const Icone = ICONE_PASSO[x.estado];
            return (
              <li key={x.nome} data-estado={x.estado}>
                <span className="ico">
                  <Icone className="h-3.5 w-3.5" aria-hidden />
                </span>
                <span className="nome">
                  {x.nome} <span className="sr-only">({NOME_ESTADO[x.estado]})</span>
                </span>
                <span className="texto">{x.texto}</span>
              </li>
            );
          })}
        </ol>
      </Secao>
      <Secao titulo="Para que serve">
        <p className="pt-descricao">{l.descricao || l.objeto}</p>
        <Campos
          semExecucao={semExecucao(l)}
          itens={[
            { rotulo: "Localidade beneficiada", inciso: "art. 7º, VI", valor: l.localidade },
            { rotulo: "Cronograma previsto", inciso: "art. 7º, VII", valor: cronograma, antes: true },
            ...(repasse || l.planoMetas ? [{ rotulo: "Finalidade e metas", inciso: "art. 7º, IX", valor: l.planoMetas ? <span className="whitespace-pre-line">{l.planoMetas}</span> : null, largo: true, antes: true }] : []),
          ]}
        />
      </Secao>
    </>
  );
}

function Envolvidos({ l }: { l: LinhaPortal }) {
  const repasse = l.tipo !== "direta";
  return (
    <>
      <Secao titulo="Quem indicou">
        <Campos
          semExecucao={semExecucao(l)}
          itens={[
            { rotulo: "Vereador(a)", inciso: "art. 7º, I", valor: l.vereador },
            { rotulo: "Partido", inciso: "art. 7º, I", valor: l.partido },
            { rotulo: "Unidade parlamentar", inciso: "art. 7º, I", valor: l.unidadeParlamentar },
            { rotulo: "Emenda e lei que a aprovou", inciso: "art. 7º, II", valor: `nº ${l.numero}/${l.ano}${l.leiLoa ? ` · ${l.leiLoa}` : ""}` },
          ]}
        />
      </Secao>
      <Secao titulo="Quem executa">
        <Campos
          semExecucao={semExecucao(l)}
          itens={[
            { rotulo: "Órgão executor", inciso: "art. 7º, V", valor: `${l.secretaria} · ${l.unidade}`, largo: true },
            { rotulo: "Município", inciso: "art. 7º, XII", valor: l.municipio ? `${l.municipio}${l.municipioCnpj ? ` · CNPJ ${l.municipioCnpj}` : ""}` : null, largo: true },
            { rotulo: "Gestor responsável na Prefeitura", inciso: "art. 7º, XIV", valor: l.gestorPrefeitura, antes: true },
            ...(repasse ? [{ rotulo: "Gestor responsável na entidade", inciso: "art. 7º, XIV", valor: l.gestorEntidade, antes: true }] : []),
          ]}
        />
      </Secao>
      <Secao titulo="Quem recebe">
        <Campos
          semExecucao={semExecucao(l)}
          itens={[
            { rotulo: "Beneficiário", inciso: "art. 7º, XI", valor: l.beneficiario ?? (repasse ? null : l.municipio) },
            { rotulo: "CNPJ do recebedor", inciso: "art. 7º, XI", valor: l.cnpj },
            ...(l.saude && repasse ? [{ rotulo: "Anuência prévia do SUS", inciso: "art. 7º, XVII", valor: l.anuenciaSus ? SUS[l.anuenciaSus] : null, largo: true, antes: true }] : []),
          ]}
        />
      </Secao>
    </>
  );
}

function Dinheiro({ l, todos }: { l: LinhaPortal; todos?: boolean }) {
  const repasse = l.tipo !== "direta";
  const [abertos, setAbertos] = React.useState(false);
  const mostrar = todos || abertos ? l.movimentos : l.movimentos.slice(0, 8);
  return (
    <>
      <Secao titulo="Empenhos e pagamentos">
        {l.movimentos.length === 0 ? (
          <p className="text-[0.875rem] text-[var(--p-tinta-2)]">Ainda sem movimentação financeira.</p>
        ) : (
          <>
            <ol className="pt-movimentos">
              {mostrar.map((m, i) => (
                <li key={i} data-tipo={m.tipo}>
                  <span className="nome">{NOME_MOV[m.tipo]}</span>
                  <span className="valor">
                    {m.tipo === "anulacao" ? "− " : ""}
                    {brl(m.valor)}
                  </span>
                  <span className="quando">
                    {m.data ? dataBr(m.data) : "data não informada"}
                    {m.numero ? ` · nº ${m.numero}` : ""}
                  </span>
                </li>
              ))}
            </ol>
            {l.movimentos.length > mostrar.length && (
              <button type="button" className="pt-link mt-2" onClick={() => setAbertos(true)}>
                Ver os {l.movimentos.length} lançamentos
              </button>
            )}
          </>
        )}
      </Secao>
      <Secao titulo="Instrumento e conta">
        <Campos
          semExecucao={semExecucao(l)}
          itens={[
            ...(repasse ? [{ rotulo: l.instrumento === "convenio" ? "Convênio ou contrato de rateio" : "Termo de fomento", inciso: "art. 7º, VIII", valor: l.termo, antes: true }] : []),
            // No repasse, o número do termo é também o do processo administrativo.
            ...(repasse && !l.processo ? [] : [{ rotulo: "Processo administrativo", inciso: "art. 7º, VIII", valor: l.processo, antes: true }]),
            ...(l.contrato ? [{ rotulo: "Contrato", inciso: "art. 7º, VIII", valor: l.contrato }] : []),
            ...(repasse ? [{ rotulo: "Banco e conta dos recursos", inciso: "art. 7º, XVI", valor: l.conta, largo: true, antes: true }] : []),
            ...(l.planoOutrasFontes ? [{ rotulo: "Outras fontes previstas no plano", inciso: "art. 7º, IX", valor: brl(l.planoOutrasFontes) }] : []),
          ]}
        />
        {repasse && l.contaNota && (
          <p className="pt-aviso-campo" role="note">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <span>{l.contaNota}</span>
          </p>
        )}
      </Secao>
      <Secao titulo="No orçamento">
        <Campos
          semExecucao={semExecucao(l)}
          itens={[
            { rotulo: "Grupo de natureza da despesa", inciso: "art. 7º, XV", valor: l.gnd ? `${l.gnd}${l.categoria ? ` · ${l.categoria}` : ""}` : null },
            { rotulo: "Natureza da despesa", valor: l.natureza },
            { rotulo: "Identificador contábil", inciso: "art. 5º", valor: l.identificadorContabil ?? l.fonteRecurso, largo: true, antes: true },
            ...(l.funcional ? [{ rotulo: "Funcional programática", valor: l.funcional, largo: true }] : []),
          ]}
        />
      </Secao>
    </>
  );
}

function Documentos({ l }: { l: LinhaPortal }) {
  return (
    <Secao titulo="Documentos publicados">
      <ul className="pt-documentos">
        {documentosDaEmenda(l).map((d) => (
          <li key={d.tipo} data-tem={d.arquivos.length ? "1" : "0"}>
            <span className="ico">{d.arquivos.length ? <FileText className="h-[18px] w-[18px]" aria-hidden /> : <Circle className="h-[18px] w-[18px]" aria-hidden />}</span>
            <span className="min-w-0 flex-1">
              <b>{d.nome}</b>
              <small>{d.arquivos.length ? d.base : d.falta}</small>
            </span>
            <span className="flex flex-wrap justify-end gap-1.5">
              {d.arquivos.map((a, i) => (
                <a key={a.id} href={a.url} target="_blank" rel="noopener noreferrer" className="pt-botao sec pequeno">
                  Abrir{a.competencia ? ` ${a.competencia}` : d.arquivos.length > 1 ? ` ${i + 1}` : ""} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  <span className="sr-only">
                    {d.nome} da emenda {l.numero} (abre em outra aba)
                  </span>
                </a>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="pt-nota">CPF, RG e endereço de pessoas físicas são retirados da versão pública (Lei 13.709/2018).</p>
    </Secao>
  );
}

export function DetalheEmenda({ l, aba, dataLoa }: { l: LinhaPortal; aba: AbaDetalhe; dataLoa: string | null }) {
  return (
    <div id="pt-painel-detalhe" role="tabpanel" aria-labelledby={`pt-aba-${aba}`} key={`${l.numero}-${aba}`} className="pt-detalhe-conteudo">
      {aba === "resumo" && <Resumo l={l} dataLoa={dataLoa} />}
      {aba === "envolvidos" && <Envolvidos l={l} />}
      {aba === "dinheiro" && <Dinheiro l={l} />}
      {aba === "documentos" && <Documentos l={l} />}
    </div>
  );
}

/** Compartilhar, imprimir e acompanhar: as três coisas que se faz com uma emenda depois de ler. */
export function AcoesDetalhe({ aoCompartilhar, aoAcompanhar }: { aoCompartilhar: () => void; aoAcompanhar: () => void }) {
  return (
    <div className="pt-detalhe-acoes">
      <button type="button" onClick={aoAcompanhar} title="Receber um e-mail quando esta emenda mudar">
        <Mail className="h-4 w-4" aria-hidden /> Acompanhar
      </button>
      <button type="button" onClick={aoCompartilhar} title="Enviar ou copiar o link desta emenda">
        <Link2 className="h-4 w-4" aria-hidden /> Compartilhar
      </button>
      <button type="button" onClick={() => window.print()} title="Imprimir a ficha ou salvar em PDF">
        <Printer className="h-4 w-4" aria-hidden /> Imprimir
      </button>
    </div>
  );
}

/** Ficha completa da emenda, só na impressão (ou "salvar em PDF"): todas as partes, uma depois da outra. */
export function FichaImpressa({ l, dataLoa, geradoEm }: { l: LinhaPortal; dataLoa: string | null; geradoEm: string }) {
  return (
    <div className="pt-so-impressao ficha">
      <CabecalhoImpresso titulo={objetoResumido(l.objeto, 160)} subtitulo={`Emenda impositiva nº ${l.numero}/${l.ano} · ${TIPOS_EXECUCAO[l.tipo].nome}`} geradoEm={geradoEm} />
      <Resumo l={l} dataLoa={dataLoa} />
      <Envolvidos l={l} />
      <Dinheiro l={l} todos />
      <Documentos l={l} />
    </div>
  );
}
