/**
 * Leitura (proposta) e conferência das notas fiscais da execução direta. O servidor lê o TEXTO do PDF e propõe os campos;
 * a pessoa confere e confirma, e só o que foi confirmado vai para o atesto. Nota escaneada (imagem) não tem texto: preenche à mão.
 * Calibrado com textos de exemplo de DANFE e de NFS-e: ajustar com as primeiras notas reais.
 */

import { cnpjValido } from "@/lib/emendas/portal-verificacao";
import { qtd } from "@/lib/plural";

export type NotaLida = {
  numero: string | null;
  emissao: string | null; // AAAA-MM-DD
  valor: number | null;
  fornecedor: string | null;
  cnpj: string | null; // só dígitos
};

export type NotaConferida = {
  id: string;
  numero: string;
  emissao: string;
  valor: number;
  fornecedor: string;
  cnpj: string | null;
};

const CNPJ_PREFEITURA = "17702499000181";

const soDigitos = (s: string) => s.replace(/\D/g, "");

export function formatarCnpj(c: string | null | undefined): string {
  const d = soDigitos(c ?? "");
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : (c ?? "");
}

function valorBr(s: string): number | null {
  const n = Number(s.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

const DATA = String.raw`(\d{2})[\/.-](\d{2})[\/.-](\d{4})`;
const aaaammdd = (m: RegExpMatchArray | null) => (m ? `${m[3]}-${m[2]}-${m[1]}` : null);
const MODO_PREF = /(munic[ií]pio|prefeitura|c[aâ]mara)\s+(municipal\s+)?de\s+cataguases/i;

export function lerNotaFiscalDoTexto(texto: string): NotaLida {
  const t = texto.replace(/\r/g, "").replace(/[ \t]+/g, " ");

  // CNPJ do emitente: o primeiro que não seja o da Prefeitura (que costuma ser o destinatário/tomador).
  let cnpj: string | null = null;
  for (const m of t.matchAll(/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/g)) {
    const d = soDigitos(m[0]);
    if (d.length === 14 && d !== CNPJ_PREFEITURA) {
      cnpj = d;
      break;
    }
  }

  let fornecedor: string | null = null;
  const recebemos = t.match(/RECEBEMOS DE\s+([\s\S]+?)\s+OS PRODUTOS/i);
  if (recebemos) fornecedor = recebemos[1].replace(/\s+/g, " ").trim();
  if (!fornecedor) {
    const rotulos = /(?:Raz[ãa]o Social(?: do Prestador| do Emitente)?|Nome\s*\/\s*Raz[ãa]o Social|Prestador(?: de Servi[çc]os?)?|Emitente|Fornecedor)\s*[:\-]?\s*\n?\s*([^\n]{3,120})/gi;
    for (const m of t.matchAll(rotulos)) {
      const nome = m[1].replace(/\s+/g, " ").replace(/^(?:Raz[ãa]o Social|Nome(?:\s*\/\s*Raz[ãa]o Social)?)\s*[:\-]?\s*/i, "").trim();
      if (nome.length >= 3 && !MODO_PREF.test(nome) && !/^(CNPJ|CPF|INSCRI|ENDERE)/i.test(nome)) {
        fornecedor = nome;
        break;
      }
    }
  }
  if (fornecedor) fornecedor = fornecedor.replace(/\s*(CNPJ|CPF|INSCRI[ÇC][ÃA]O|ENDERE[ÇC]O).*$/i, "").trim() || null;

  let numero: string | null = null;
  const nNota =
    t.match(/(?:NF-?e|NFS-?e|NOTA FISCAL)[^\n]{0,60}?N[º°o.]*\s*:?\s*([\d.]{1,15})/i) ??
    t.match(/N[úu]mero\s+(?:da|do)\s+(?:NFS-?e|NF-?e|Nota(?: Fiscal)?(?: Eletr[ôo]nica)?|Documento)\s*:?\s*\n?\s*([\d.]{1,15})/i) ??
    t.match(/N[ÚU]MERO(?: DA NOTA)?\s*:?\s*\n?\s*([\d.]{1,15})/i) ??
    t.match(/\bN[º°]\s*:?\s*([\d.]{1,15})/i);
  if (nNota) numero = nNota[1].replace(/\./g, "").replace(/^0+(?=\d)/, "") || null;

  let emissao = aaaammdd(t.match(new RegExp(String.raw`(?:Data(?: e Hora)? (?:de|da) Emiss[ãa]o|Emiss[ãa]o|Emitida em)[^\d\n]{0,30}\n?\s*${DATA}`, "i")));
  if (!emissao) {
    // Sem rótulo reconhecível: a primeira data completa do documento (quem confere corrige se for outra).
    emissao = aaaammdd(t.match(new RegExp(DATA)));
  }

  let valor: number | null = null;
  const rotulosValor = [
    /VALOR TOTAL DA NOTA/i,
    /Valor L[íi]quido da NFS-?e/i,
    /Valor Total da NFS-?e/i,
    /Valor Total dos Servi[çc]os/i,
    /Valor (?:Total|L[íi]quido|dos Servi[çc]os|do Servi[çc]o)/i,
    /TOTAL (?:DA|DO) (?:NOTA|DOCUMENTO)/i,
    /TOTAL A PAGAR/i,
  ];
  for (const r of rotulosValor) {
    const m = t.match(new RegExp(r.source + String.raw`[^\d\n]{0,40}\n?[^\d\n]{0,15}([\d.]+,\d{2})`, "i"));
    const v = m ? valorBr(m[1]) : null;
    if (v) {
      valor = v;
      break;
    }
  }
  if (!valor) {
    // Sem rótulo: o maior valor em reais do documento (o total costuma ser o maior).
    const todos = [...t.matchAll(/(?<![\d.,])(\d{1,3}(?:\.\d{3})*,\d{2})(?![\d,])/g)].map((m) => valorBr(m[1])).filter((v): v is number => v !== null);
    if (todos.length) valor = Math.max(...todos);
  }

  return { numero, emissao, valor, fornecedor, cnpj };
}

export type ComparacaoNotas = { situacao: "ok" | "diferente" | "sem_notas"; diferenca: number; mensagem: string | null };

/**
 * Compara o total das notas com o valor da emenda. Não bloqueia: só avisa (a diferença pode ser economia ou nota ainda por anexar).
 * Se o total bate com o empenhado (e não com o valor), diz isso, porque aí a diferença é a sobra não empenhada.
 */
export function compararNotasComEmenda(totalNotas: number, valorEmenda: number, empenhado: number | null = null): ComparacaoNotas {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
  if (totalNotas <= 0) return { situacao: "sem_notas", diferenca: r2(valorEmenda), mensagem: null };
  const dif = r2(totalNotas - valorEmenda);
  if (Math.abs(dif) < 0.005) return { situacao: "ok", diferenca: 0, mensagem: null };
  const aMais = dif > 0;
  let msg = `O total das notas (${brl(totalNotas)}) ${aMais ? "passa" : "fica abaixo"} do valor da emenda (${brl(valorEmenda)}) em ${brl(Math.abs(dif))}.`;
  if (empenhado !== null && empenhado > 0 && Math.abs(r2(totalNotas - empenhado)) < 0.005) msg += ` Bate com o valor empenhado (${brl(empenhado)}): a diferença é a parte da emenda que não foi empenhada.`;
  else msg += aMais ? " Confira se há nota repetida ou valor lido errado." : " Confira se falta anexar alguma nota; se não falta, a diferença é economia.";
  return { situacao: "diferente", diferenca: dif, mensagem: msg };
}

/**
 * O atesto só pode ser gerado com pelo menos uma nota, todas conferidas, a emenda totalmente paga (o pago alcança o empenhado)
 * e a soma das notas igual ao valor pago (nota ligada sem dados conferidos não conta).
 */
export const ANO_EXIGE_NOTAS = 2027;
/** Até 2026 o atesto sai sem as notas fiscais (decisão do dono, 04/12/2026: não dá para reunir as notas neste exercício); a partir de 2027 volta a exigir. */
export const exigeNotasNoAtesto = (regra: RegraNotas) => (typeof regra === "boolean" ? regra : regra === null || regra === undefined || regra >= ANO_EXIGE_NOTAS);
/** O ano (vale o padrão dele) ou a regra já resolvida do exercício (`regrasDoExercicio(ex).exige_notas_atesto`). Sem nada: exige. */
export type RegraNotas = number | boolean | null | undefined;

export function podeGerarAtesto(
  documentosNotaFiscal: number,
  conferidas: number,
  financeiro?: { totalNotas: number; pago: number; empenhado: number },
  regra?: RegraNotas,
): { pode: boolean; motivo: string | null } {
  if (!exigeNotasNoAtesto(regra)) return { pode: true, motivo: null };
  if (documentosNotaFiscal === 0) return { pode: false, motivo: "Anexe pelo menos uma nota fiscal para gerar o atesto." };
  if (conferidas < documentosNotaFiscal) {
    const faltam = documentosNotaFiscal - conferidas;
    return { pode: false, motivo: `Confira os dados de ${qtd(faltam, "nota fiscal", "notas fiscais")} antes de gerar o atesto.` };
  }
  if (financeiro) {
    const r2 = (n: number) => Math.round(n * 100) / 100;
    const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
    const { totalNotas, pago, empenhado } = financeiro;
    if (!(pago > 0)) return { pode: false, motivo: "O atesto só é liberado depois do pagamento: ainda não há pagamento lançado." };
    if (r2(pago) < r2(empenhado)) return { pode: false, motivo: `O atesto só é liberado com a emenda totalmente paga: faltam ${brl(r2(empenhado - pago))} para pagar do empenhado.` };
    if (Math.abs(r2(totalNotas) - r2(pago)) >= 0.005) {
      return { pode: false, motivo: `O total das notas conferidas (${brl(totalNotas)}) precisa ser igual ao valor pago (${brl(pago)}); ${totalNotas < pago ? "faltam" : "sobram"} ${brl(Math.abs(r2(pago - totalNotas)))}.` };
    }
  }
  return { pode: true, motivo: null };
}

export function validarNota(n: { numero: string; emissao: string; valor: number; fornecedor: string; cnpj?: string | null }): string | null {
  if (!n.numero.trim()) return "Informe o número da nota fiscal.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(n.emissao)) return "Informe a data de emissão.";
  if (!(n.valor > 0)) return "Informe o valor da nota.";
  if (!n.fornecedor.trim()) return "Informe o fornecedor.";
  const dc = (n.cnpj ?? "").replace(/\D/g, "");
  if (dc && !cnpjValido(dc)) return dc.length !== 14 ? "O CNPJ precisa ter 14 números." : "CNPJ inválido (confira os dígitos).";
  return null;
}
