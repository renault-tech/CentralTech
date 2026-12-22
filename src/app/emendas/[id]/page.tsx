import { emendaSuspensa } from "@/lib/emendas/pendencias";
import { FaixaCumprida, FaixaRestos } from "@/components/emendas/selo-cumprida";
import { CategoriaSelo } from "@/components/emendas/categoria-selo";
import { INFO_CATEGORIA } from "@/lib/emendas/categorias";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { DetalheEmendaCliente } from "@/components/emendas/detalhe-emenda";
import { PainelParceria } from "@/components/emendas/painel-parceria";
import { Chip, LinhaEtapas, LinkVoltar } from "@/components/emendas/ui";
import { PainelTransparencia } from "@/components/emendas/painel-transparencia";
import { VinculoCompras } from "@/components/emendas/vinculo-compras";
import { carregarDetalheCompleto } from "@/lib/emendas/detalhe-completo";
import { TipoSelo } from "@/components/emendas/tipo-selo";
import { identificadorDaFicha } from "@/lib/emendas/conformidade";
import { TIPOS_EXECUCAO, progresso } from "@/lib/emendas/fases";
import { AnelAndamento } from "@/components/emendas/anel-andamento";
import { NOME_MODALIDADE, brl, dataBr, numeroVereador, termoAssinadoDos, ultimoPagamento } from "@/lib/emendas/regras";
import type { EtapaEmenda } from "@/types/emendas";

export const dynamic = "force-dynamic";

export default async function PaginaEmenda({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ aba?: string }> }) {
  const { id } = await params;
  const { aba } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const r = await carregarDetalheCompleto(id);
  if (r.situacao === "sem_acesso") redirect("/emendas");
  if (r.situacao === "nao_encontrada") notFound();
  const { detalhe, catalogo, beneficiarios, unidades, auditoria: registros, exclusoes: listaExclusoes, nomesUsuarios, calculo, processoCompras, exercicio, podeEditar, gestor, tipo, envio } = r;
  const { emenda, andamentos, movimentos, execucao } = detalhe;
  const vinculo = <VinculoCompras emendaId={emenda.id} processo={processoCompras} numeroLivre={execucao?.processo_licitatorio ?? null} podeEditar={podeEditar} />;

  const rotulos: Partial<Record<EtapaEmenda, string>> = { indicada: `LOA ${emenda.ano}` };
  for (const a of andamentos.slice().reverse()) rotulos[a.etapa] = dataBr(a.data);
  const empenho = movimentos.find((m) => m.tipo === "empenho" && m.numero);
  if (empenho) rotulos.empenhada = `EMP ${empenho.numero}`;
  if (emenda.ultimo_pagamento) rotulos.paga = `em ${dataBr(emenda.ultimo_pagamento)}`;
  // Fases acompanhadas pela planilha de cumprimento: o dado vem do bloco de parceria.
  if (execucao?.numero_termo && !rotulos.termo_parceria) rotulos.termo_parceria = `nº ${execucao.numero_termo}`;

  const andamento = progresso(calculo.fases);

  return (
    <div className="flex flex-col gap-5">
      <LinkVoltar href={`/emendas/lista?ano=${emenda.ano}`}>Voltar para a lista</LinkVoltar>

      {calculo.cumprida && <FaixaCumprida emendaId={emenda.id} cumprida={calculo.cumprida} acompanhamento={tipo !== "direta"} />}
      {calculo.restos && <FaixaRestos restos={calculo.restos} />}

      <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap justify-between gap-4">
          <div className="flex max-w-3xl flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="rounded-md bg-violet-50 px-2 py-0.5 font-mono font-medium text-violet-900">Emenda nº {emenda.numero}</span>
              <TipoSelo tipo={tipo} />
              <CategoriaSelo categoria={emenda.beneficiario_categoria} tipo={tipo} />
              <Chip tom="azul">{NOME_MODALIDADE[emenda.modalidade]}</Chip>
              {emenda.saude && emenda.beneficiario_categoria !== "saude_sus" && <Chip tom="saude">Saúde</Chip>}
              {emenda.remanejada && <Chip tom="amarelo">Remanejada</Chip>}
              {emenda.situacao === "cancelada" && <Chip>Cancelada</Chip>}
            </div>
            <h1 className="text-2xl font-semibold leading-tight text-cataguases-marinho">{emenda.objeto}</h1>
            <p className="text-sm text-slate-600">
              {emenda.beneficiario_nome ? `${emenda.beneficiario_nome} · ` : ""}
              {emenda.secretaria_nome} ({emenda.unidade_codigo} {emenda.unidade_nome}) · Vereador(a){" "}
              <Link href={`/emendas/vereadores/${emenda.vereador_id}?ano=${emenda.ano}`} className="text-cataguases-azul hover:underline">
                {numeroVereador(emenda.vereador_numero)} · {emenda.vereador_nome}
              </Link>{" "}
              · {emenda.numero_vereador}ª emenda dele(a)
            </p>
          </div>
          <div className="flex items-center gap-4">
            {andamento.total > 0 && (
              <div className="flex items-center gap-2.5" title={`${andamento.concluidas} de ${andamento.total} fases concluídas`}>
                <AnelAndamento concluidas={andamento.concluidas} total={andamento.total} tamanho={56} espessura={5} />
                <span className="text-xs leading-snug text-slate-600">
                  <span className="block font-medium text-cataguases-marinho">Andamento</span>
                  <span className="block tabular-nums">{andamento.concluidas}/{andamento.total} fases</span>
                </span>
              </div>
            )}
            <span className="text-3xl font-semibold tabular-nums text-cataguases-marinho">{brl(emenda.valor)}</span>
          </div>
        </div>
        <LinhaEtapas modalidade={emenda.modalidade} etapa={emenda.etapa} situacao={emenda.situacao} rotulos={rotulos} fases={calculo.fases} catalogo={catalogo} />
      </section>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
          <DetalheEmendaCliente
            detalhe={detalhe}
            podeEditar={podeEditar}
            gestor={gestor}
            beneficiarios={beneficiarios}
            unidades={unidades}
            auditoria={registros}
            exclusoes={listaExclusoes}
            podeCorrigirLancamento={podeEditar && !!exercicio?.secretaria_edita_lancamentos}
            nomesUsuarios={nomesUsuarios}
            envio={envio}
            fases={calculo.fases}
            pendencias={calculo.pendencias}
            corTipo={TIPOS_EXECUCAO[tipo].cor}
            atalhos={
              processoCompras
                ? { processo: processoCompras.numero, licitacao: processoCompras.numero_licitacao, contrato: processoCompras.contratos[0]?.numero ?? processoCompras.contrato_vinculado }
                : undefined
            }
            abaInicial={aba}
            vinculo={tipo === "direta" ? vinculo : undefined}
          />
        </div>
        <aside className="flex flex-[1_1_300px] flex-col gap-4">
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="mb-3 text-sm font-semibold text-cataguases-marinho">Dados orçamentários</h2>
            <dl className="flex flex-col gap-2.5 text-[0.8125rem]">
              {[
                ["Funcional programática", emenda.funcional_programatica],
                ["Natureza da despesa", emenda.natureza_despesa ? `${emenda.natureza_despesa} · ${NOME_MODALIDADE[emenda.modalidade].toLowerCase()}` : null],
                ["Nova dotação (ficha)", emenda.ficha],
                ["Unidade orçamentária", `${emenda.unidade_codigo} ${emenda.unidade_nome}`],
                ["Secretaria responsável", emenda.secretaria_nome],
                ["Beneficiário", emenda.beneficiario_nome ? `${emenda.beneficiario_nome}${emenda.beneficiario_cnpj ? ` · CNPJ ${emenda.beneficiario_cnpj}` : ""}${emenda.beneficiario_categoria ? ` · ${INFO_CATEGORIA[emenda.beneficiario_categoria].nome}` : ""}` : null],
              ].map(([k, v]) => (
                <div key={k as string}>
                  <dt className="text-xs text-slate-500">{k}</dt>
                  <dd className="mt-0.5 font-medium text-cataguases-marinho">{v || "—"}</dd>
                </div>
              ))}
            </dl>
          </section>
          <div id="bloco-parceria">
            <PainelParceria emendaId={emenda.id} modalidade={tipo === "direta" ? "direta" : "repasse"} execucao={execucao} podeEditar={podeEditar} permiteConvenio={tipo === "ente"} termoAssinadoEm={termoAssinadoDos(detalhe.docsDrive)} pagamentos={{ empenhado: emenda.empenhado, pago: emenda.pago, ultimoPagamento: ultimoPagamento(movimentos) }} />
          </div>
          <PainelTransparencia emendaId={emenda.id} execucao={execucao} itens={calculo.conformidade} saude={emenda.saude} podeEditar={podeEditar} identificadorDaDotacao={identificadorDaFicha(emenda.ficha, emenda.natureza_despesa)} suspensa={emendaSuspensa(emenda)} />
          {tipo !== "direta" && vinculo}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="mb-2 text-sm font-semibold text-cataguases-marinho">Descrição completa</h2>
            <p className="whitespace-pre-line text-[0.8125rem] leading-relaxed text-slate-700">{emenda.descricao}</p>
          </section>
          <section className="rounded-xl border border-slate-200 bg-white p-4 text-[0.8125rem] text-slate-600">
            <h2 className="mb-1.5 text-sm font-semibold text-cataguases-marinho">Quem pode mexer</h2>
            Registram a execução: gestores e a equipe de <strong className="text-cataguases-marinho">{emenda.secretaria_nome}</strong> com permissão de
            edição. Valor e dotação mudam por remanejamento (com ato e motivo) ou em “Corrigir cadastro”, feitos pelo gestor.
            <p className="mt-2 text-xs">{podeEditar ? "Você pode registrar andamentos nesta emenda." : "Você só visualiza esta emenda."}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
