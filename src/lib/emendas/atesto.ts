import { brl, dataBr } from "@/lib/emendas/regras";
import { formatarCnpj, type NotaConferida } from "@/lib/emendas/nota-fiscal";

/**
 * Atesto de cumprimento da emenda de execução direta: texto pronto para assinatura, montado só com dados já cadastrados
 * e com as notas fiscais conferidas. O signatário é o secretário da pasta da emenda e sai só o CARGO, nunca o nome
 * (o titular muda e a plataforma não deve depender disso). Redação aprovada pelo dono em 30/11/2026.
 */

const UNIDADES = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"];
const DEZENAS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const CENTENAS = ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"];

function ate999(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "cem";
  const c = Math.floor(n / 100);
  const r = n % 100;
  const partes: string[] = [];
  if (c) partes.push(CENTENAS[c]);
  if (r) partes.push(r < 20 ? UNIDADES[r] : DEZENAS[Math.floor(r / 10)] + (r % 10 ? ` e ${UNIDADES[r % 10]}` : ""));
  return partes.join(" e ");
}

function inteiroPorExtenso(n: number): string {
  if (n === 0) return "zero";
  const grupos: [number, string, string][] = [
    [1_000_000_000, "bilhão", "bilhões"],
    [1_000_000, "milhão", "milhões"],
    [1_000, "mil", "mil"],
  ];
  const partes: string[] = [];
  let resto = n;
  for (const [base, singular, plural] of grupos) {
    const q = Math.floor(resto / base);
    if (q > 0) {
      partes.push(base === 1_000 && q === 1 ? "mil" : `${ate999(q)} ${q === 1 ? singular : plural}`);
      resto -= q * base;
    }
  }
  if (resto > 0) partes.push(ate999(resto));
  // "e" antes do último grupo quando ele é menor que 100 ou centena exata (mil e quinhentos, mil e cinquenta).
  if (partes.length > 1) {
    const ultimo = partes[partes.length - 1];
    const ultimoNum = resto > 0 ? resto : 0;
    const junta = ultimoNum > 0 && (ultimoNum < 100 || ultimoNum % 100 === 0);
    return junta ? `${partes.slice(0, -1).join(", ")} e ${ultimo}` : partes.join(", ");
  }
  return partes[0];
}

export function valorPorExtenso(valor: number): string {
  const centavosTotal = Math.round(valor * 100);
  const reais = Math.floor(centavosTotal / 100);
  const cent = centavosTotal % 100;
  const partes: string[] = [];
  if (reais > 0 || cent === 0) {
    const sufixo = reais !== 0 && reais % 1_000_000 === 0 ? " de reais" : reais === 1 ? " real" : " reais";
    partes.push(`${inteiroPorExtenso(reais)}${sufixo}`);
  }
  if (cent > 0) partes.push(`${inteiroPorExtenso(cent)} ${cent === 1 ? "centavo" : "centavos"}`);
  return partes.join(" e ");
}

export type DadosAtesto = {
  numeroEmenda: number;
  ano: number;
  vereador: string;
  secretaria: string;
  objeto: string;
  valorEmenda: number;
  dotacao: string | null;
  empenhos: string[];
  processo: string | null;
  notas: NotaConferida[];
  /** Lançamentos financeiros registrados (empenho, anulação, pagamento): saem no termo quando não há notas fiscais (exercícios até 2026). */
  movimentos?: { tipo: string; numero: string | null; data: string | null; valor: number }[];
  emitidoEm: string; // AAAA-MM-DD
};

export type ConteudoAtesto = {
  titulo: string;
  abertura: string;
  tabela: { cabecalho: string[]; linhas: string[][] };
  total: string;
  complementos: string[];
  fechamento: string;
  local: string;
  cargo: string;
};

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export function dataPorExtenso(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

const ROTULO_MOV: Record<string, string> = { empenho: "Empenho", anulacao: "Anulação de empenho", pagamento: "Pagamento", liquidacao: "Liquidação" };

/** Sem notas fiscais (até 2026): o termo traz os valores registrados na plataforma, os saldos e o que ainda está a pagar. */
function montarAtestoSemNotas(d: DadosAtesto, base: string[]): ConteudoAtesto {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const movs = (d.movimentos ?? []).filter((m) => m.tipo in ROTULO_MOV && m.tipo !== "liquidacao");
  const empenhado = r2(movs.reduce((s, m) => s + (m.tipo === "empenho" ? m.valor : m.tipo === "anulacao" ? -m.valor : 0), 0));
  const pago = r2(movs.reduce((s, m) => s + (m.tipo === "pagamento" ? m.valor : 0), 0));
  const semEmpenhar = r2(d.valorEmenda - empenhado);
  const aPagar = r2(empenhado - pago);
  const complementos = [...base.filter((c) => !c.startsWith("O valor de ") && !c.startsWith("Atesto, ainda"))];
  if (semEmpenhar > 0.005) complementos.push(`Valor da emenda não empenhado: ${brl(semEmpenhar)}, que constitui saldo não executado (economia).`);
  else if (semEmpenhar < -0.005) complementos.push(`O valor empenhado excede o valor da emenda em ${brl(-semEmpenhar)}.`);
  if (aPagar > 0.005) complementos.push(`Valor empenhado e ainda não pago: ${brl(aPagar)}.`);
  complementos.push("Os valores acima são os registrados na plataforma de acompanhamento das emendas. As notas fiscais serão reunidas e juntadas ao processo oportunamente.");
  return {
    titulo: "ATESTO DE CUMPRIMENTO DE EMENDA IMPOSITIVA",
    abertura:
      `Atesto, para os devidos fins, que a Emenda Impositiva nº ${d.numeroEmenda}/${d.ano}, de autoria do(a) Vereador(a) ${d.vereador}, no valor de ${brl(d.valorEmenda)} (${valorPorExtenso(d.valorEmenda)}), ` +
      `com o objeto "${d.objeto}", destinada à ${d.secretaria}, foi cumprida, tendo o objeto sido recebido e conferido quanto à quantidade, à especificação e à qualidade, ` +
      `conforme os valores registrados abaixo:`,
    tabela: {
      cabecalho: ["Lançamento", "Nº", "Data", "Situação", "Valor"],
      linhas: movs.length
        ? movs.map((m) => [ROTULO_MOV[m.tipo], m.numero || "—", m.data ? dataBr(m.data) : "—", m.tipo === "anulacao" ? "Reduz o empenho" : "Registrado", m.tipo === "anulacao" ? `- ${brl(m.valor)}` : brl(m.valor)])
        : [["—", "—", "—", "Sem lançamentos", brl(0)]],
    },
    total: `Valor da emenda: ${brl(d.valorEmenda)}  |  Empenhado: ${brl(empenhado)}  |  Pago: ${brl(pago)}`,
    complementos,
    fechamento: "",
    local: `Cataguases, ${dataPorExtenso(d.emitidoEm)}.`,
    cargo: `Secretário(a) Municipal de ${d.secretaria.replace(/^Secretaria (Municipal )?de /i, "")}`,
  };
}

export function montarAtesto(d: DadosAtesto): ConteudoAtesto {
  const total = Math.round(d.notas.reduce((s, n) => s + n.valor, 0) * 100) / 100;
  const economia = Math.round((d.valorEmenda - total) * 100) / 100;
  const complementos: string[] = [];
  const base = [d.dotacao ? `pela dotação ${d.dotacao}` : null, d.empenhos.length ? `empenho nº ${d.empenhos.join(", ")}` : null, d.processo ? `processo nº ${d.processo}` : null].filter(Boolean);
  if (base.length) complementos.push(`A despesa foi custeada ${base.join(", ")}.`);
  if (economia > 0.005) complementos.push(`O valor de ${brl(economia)} não foi utilizado e constitui economia da emenda.`);
  complementos.push("Atesto, ainda, que as notas fiscais correspondem ao objeto da emenda e que não há pendência de entrega.");
  const plural = d.notas.length > 1;
  if (d.notas.length === 0) return montarAtestoSemNotas(d, complementos);
  return {
    titulo: "ATESTO DE CUMPRIMENTO DE EMENDA IMPOSITIVA",
    abertura:
      `Atesto, para os devidos fins, que a Emenda Impositiva nº ${d.numeroEmenda}/${d.ano}, de autoria do(a) Vereador(a) ${d.vereador}, no valor de ${brl(d.valorEmenda)} (${valorPorExtenso(d.valorEmenda)}), ` +
      `com o objeto "${d.objeto}", destinada à ${d.secretaria}, foi cumprida, tendo o objeto sido recebido e conferido quanto à quantidade, à especificação e à qualidade, ` +
      `conforme ${plural ? "as notas fiscais abaixo relacionadas" : "a nota fiscal abaixo relacionada"}:`,
    tabela: {
      cabecalho: ["Nota fiscal", "Emissão", "Fornecedor", "CNPJ", "Valor"],
      linhas: d.notas.map((n) => [n.numero, dataBr(n.emissao), n.fornecedor, n.cnpj ? formatarCnpj(n.cnpj) : "—", brl(n.valor)]),
    },
    total: `Total das notas fiscais: ${brl(total)}`,
    complementos,
    fechamento: "",
    local: `Cataguases, ${dataPorExtenso(d.emitidoEm)}.`,
    cargo: `Secretário(a) Municipal de ${d.secretaria.replace(/^Secretaria (Municipal )?de /i, "")}`,
  };
}
