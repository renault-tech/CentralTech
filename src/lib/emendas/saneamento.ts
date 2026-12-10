import { brl, dataBr } from "@/lib/emendas/regras";
import { dataPorExtenso } from "@/lib/emendas/atesto";
import type { ConteudoOficio } from "@/lib/emendas/oficio-impedimento";
import { ITEM_ADITIVO_CORRETIVO, type DocumentoDrive, type TipoDrive } from "@/lib/emendas/documentos-drive";

/**
 * Saneamento DENTRO da etapa do documento: quando há uma irregularidade que se corrige com documento, a própria linha do
 * termo, do plano ou do extrato ganha o quadro "Para sanear" com os passos. Nada fica numa área à parte: o documento novo
 * assume a linha principal e o anterior desce para o histórico. Puro e testado.
 */
export type PassoSaneamento = {
  chave: string;
  rotulo: string;
  /** Tipo do documento que o passo anexa (quando é anexo). */
  tipoDoc?: TipoDrive;
  /** O passo já está cumprido. */
  feito: boolean;
  /** Passo que só se cumpre anexando uma NOVA VERSÃO do documento da linha (termo, plano). */
  novaVersao?: boolean;
  /** Documento gerado pela plataforma antes de anexar o assinado. */
  gerar?: { href: string; rotulo: string };
  /** Item do documento anexado neste passo (aditivo corretivo: `corrige_termo`/`corrige_convenio`). */
  itemChave?: string;
  /** Passo cumprido fora daqui (ex.: data no cadastro). */
  dica?: string;
  bloqueio?: string;
};
export type Saneamento = { id: string; /** Linha (tipo) onde o quadro aparece. */ tipoLinha: TipoDrive; titulo: string; detalhe: string; passos: PassoSaneamento[] };

type Pend = { regra: string; justificada?: boolean; resolvida?: boolean; motivos?: { chave: string }[] };

/** Quais quadros "Para sanear" a emenda tem agora, a partir das pendências abertas e dos documentos vigentes. */
export function saneamentosDaEmenda(d: {
  emendaId: string;
  pendencias: Pend[];
  docs: Pick<DocumentoDrive, "tipo" | "criado_em" | "aditivo_corretivo">[];
  linhas: TipoDrive[];
  execucao: { data_extrato_saneador?: string | null } | null;
}): Saneamento[] {
  const abertas = d.pendencias.filter((p) => !p.justificada && !p.resolvida);
  const out: Saneamento[] = [];
  const aditivo = d.docs.find((x) => x.tipo === "termo_aditivo" || x.aditivo_corretivo);
  const instrumento: TipoDrive = d.linhas.includes("convenio") ? "convenio" : "termo";
  if (abertas.some((p) => p.regra === "conta_banco_nao_oficial") && d.linhas.includes(instrumento)) {
    const termoNovo = d.docs.find((x) => x.tipo === instrumento);
    const novoDepois = !!aditivo && !!termoNovo?.criado_em && !!aditivo.criado_em && termoNovo.criado_em > aditivo.criado_em;
    out.push({
      id: "conta_banco_nao_oficial",
      tipoLinha: instrumento,
      titulo: "Irregular · conta fora de banco público",
      detalhe: "pendência “conta em banco não oficial”: troque a conta, assine o termo aditivo e anexe o termo (e o plano) já com a conta nova",
      passos: [
        { chave: "aditivo", rotulo: "Termo aditivo da conta (faz a vez do termo atual)", tipoDoc: "termo_aditivo", itemChave: ITEM_ADITIVO_CORRETIVO[instrumento === "convenio" ? "convenio" : "termo"], feito: !!aditivo, gerar: { href: `/emendas/${d.emendaId}/saneamento?d=aditivo`, rotulo: "Gerar termo aditivo" } },
        { chave: "novo", rotulo: instrumento === "convenio" ? "Novo convênio (conta corrigida)" : "Novo termo de fomento (conta corrigida)", tipoDoc: instrumento, novaVersao: true, feito: novoDepois, bloqueio: aditivo ? undefined : "libera depois do termo aditivo" },
        { chave: "cadastro", rotulo: "Conta corrigida no cadastro", feito: false, dica: "Atualize a conta na aba Parceria; a pendência baixa sozinha." },
      ],
    });
  }
  if (abertas.some((p) => (p.motivos ?? []).some((m) => m.chave.startsWith("data_fora_de_ordem:extrato"))) && d.linhas.includes("extrato")) {
    const desp = d.docs.some((x) => x.tipo === "extrato_saneador");
    out.push({
      id: "extrato_depois_do_repasse",
      tipoLinha: "extrato",
      titulo: "Irregular · datas fora de ordem",
      detalhe: "o repasse é anterior ao extrato (Lei 13.019/2014, art. 38): o despacho saneador corrige; não precisa publicar novo extrato",
      passos: [
        { chave: "despacho", rotulo: "Despacho saneador", tipoDoc: "extrato_saneador", feito: desp, gerar: { href: `/emendas/${d.emendaId}/saneamento?d=despacho`, rotulo: "Gerar despacho" } },
        { chave: "publicacao", rotulo: "Publicação do despacho", feito: !!d.execucao?.data_extrato_saneador, bloqueio: desp ? undefined : "libera depois do despacho", dica: "Informe a data da publicação na aba Parceria (campo “Publicação do despacho saneador”)." },
      ],
    });
  }
  return out;
}

/**
 * Quadro "Termo errado ou desatualizado" aberto à mão pelo gestor, quando o erro NÃO aparece como pendência (ex.: o cadastro já
 * está certo e o termo assinado ainda cita outro banco, outra vigência ou outro gestor). O termo aditivo ou o termo novo faz a
 * vez do atual, que desce para o histórico; vigência, gestores e conta do cadastro passam a seguir o documento novo.
 */
export function saneamentoManual(emendaId: string, instrumento: "termo" | "convenio", docs: Pick<DocumentoDrive, "tipo" | "criado_em" | "aditivo_corretivo">[]): Saneamento {
  const aditivo = docs.find((x) => x.tipo === "termo_aditivo" || x.aditivo_corretivo);
  const nome = instrumento === "convenio" ? "convênio" : "termo de fomento";
  return {
    id: `manual_${instrumento}`,
    tipoLinha: instrumento,
    titulo: `Irregular · ${nome} errado ou desatualizado`,
    detalhe: `anexe o termo aditivo (que faz a vez do ${nome} atual) ou o ${nome} novo; o anterior vai para o histórico. Use o documento novo para a vigência, o gestor e a conta`,
    passos: [
      { chave: "aditivo", rotulo: `Termo aditivo corretivo (faz a vez do ${nome})`, tipoDoc: "termo_aditivo", itemChave: ITEM_ADITIVO_CORRETIVO[instrumento], feito: !!aditivo, gerar: { href: `/emendas/${emendaId}/saneamento?d=aditivo`, rotulo: "Gerar termo aditivo" } },
      { chave: "novo", rotulo: `ou ${nome} novo`, tipoDoc: instrumento, novaVersao: true, feito: false },
      { chave: "cadastro", rotulo: "Cadastro igual ao documento novo", feito: false, dica: "Ao anexar o documento novo, a plataforma lê o PDF e atualiza sozinha conta, vigência, gestores e nº do termo (o que ler sem dúvida) e avisa o que mudou. Confira na aba Parceria; o que não foi lido você ajusta à mão." },
    ],
  };
}

export type DadosSaneamento = {
  data: string;
  emenda: { numero: number; ano: number; valor: number; objeto: string; secretaria: string; beneficiario: string | null; cnpj: string | null };
  termo: string | null;
  vigencia: { inicio: string | null; fim: string | null };
  conta: string | null;
  extratoEm: string | null;
  setor: string;
  cargo: string;
};

const BRANCO = "____________________";

/** Termo aditivo para trocar a conta bancária específica da parceria (texto-base: revisão do Jurídico antes do uso). */
export function montarTermoAditivoConta(d: DadosSaneamento): ConteudoOficio {
  const e = d.emenda;
  return {
    titulo: `TERMO ADITIVO AO TERMO ${d.termo ? `Nº ${d.termo}` : "DE FOMENTO"} — CONTA BANCÁRIA`,
    data: `Cataguases, ${dataPorExtenso(d.data)}.`,
    destinatario: [e.beneficiario ?? "Organização da sociedade civil", ...(e.cnpj ? [`CNPJ ${e.cnpj}`] : [])],
    assunto: `Assunto: alteração da conta bancária específica — Emenda Impositiva nº ${e.numero}/${e.ano}.`,
    abertura: `O Município de Cataguases e a organização acima identificada, partes do termo ${d.termo ? `nº ${d.termo} ` : ""}referente à Emenda Impositiva nº ${e.numero}/${e.ano}, resolvem alterá-lo para substituir a conta bancária específica da parceria por conta de instituição financeira pública.`,
    dados: [
      ["Emenda", `nº ${e.numero}/${e.ano} — ${brl(e.valor)}`],
      ["Objeto", e.objeto],
      ["Vigência do termo", `${d.vigencia.inicio ? dataBr(d.vigencia.inicio) : BRANCO} a ${d.vigencia.fim ? dataBr(d.vigencia.fim) : BRANCO}`],
      ["Conta anterior", d.conta ?? BRANCO],
      ["Conta nova (banco / agência / conta)", BRANCO],
    ],
    paragrafos: [
      "Fica substituída a conta bancária específica indicada no termo e no plano de trabalho pela conta nova acima, de instituição financeira pública, onde serão movimentados exclusivamente os recursos da parceria (Lei 13.019/2014, art. 51).",
      "Permanecem inalteradas as demais cláusulas e condições do termo. O plano de trabalho será reapresentado com a conta nova e o extrato deste termo aditivo será publicado.",
    ],
    fechamento: "Atenciosamente,",
    cargo: d.cargo,
    setor: d.setor,
  };
}

/** Despacho saneador do extrato publicado depois do repasse. */
export function montarDespachoSaneador(d: DadosSaneamento): ConteudoOficio {
  const e = d.emenda;
  return {
    titulo: "DESPACHO SANEADOR",
    data: `Cataguases, ${dataPorExtenso(d.data)}.`,
    destinatario: ["Publicação oficial do Município de Cataguases"],
    assunto: `Assunto: regularização da publicação do extrato do termo ${d.termo ? `nº ${d.termo}` : "de fomento"} — Emenda Impositiva nº ${e.numero}/${e.ano}.`,
    abertura: "Considerando que o extrato do termo foi publicado em data posterior ao repasse dos recursos (Lei 13.019/2014, art. 38), e a fim de sanear a irregularidade formal, este despacho ratifica os atos praticados e fixa as informações corretas do instrumento.",
    dados: [
      ["Emenda", `nº ${e.numero}/${e.ano} — ${brl(e.valor)}`],
      ["Beneficiário", e.beneficiario ?? BRANCO],
      ["Termo", d.termo ? `nº ${d.termo}` : BRANCO],
      ["Vigência", `${d.vigencia.inicio ? dataBr(d.vigencia.inicio) : BRANCO} a ${d.vigencia.fim ? dataBr(d.vigencia.fim) : BRANCO}`],
      ["Extrato publicado em", d.extratoEm ? dataBr(d.extratoEm) : BRANCO],
    ],
    paragrafos: ["Determina-se a publicação deste despacho no mesmo veículo oficial do extrato, para que produza os efeitos regularizadores."],
    fechamento: "Atenciosamente,",
    cargo: d.cargo,
    setor: d.setor,
  };
}
