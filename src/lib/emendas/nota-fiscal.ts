/**
 * Leitura (proposta) e conferência das notas fiscais da execução direta. O servidor lê o TEXTO do PDF e propõe os campos;
 * a pessoa confere e confirma, e só o que foi confirmado vai para o atesto. Nota escaneada (imagem) não tem texto: preenche à mão.
 * Calibrado com textos de exemplo de DANFE e de NFS-e: ajustar com as primeiras notas reais.
 */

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

export function lerNotaFiscalDoTexto(texto: string): NotaLida {
  const t = texto.replace(/\r/g, "").replace(/[ \t]+/g, " ");

  // CNPJ do emitente: o primeiro que não seja o da Prefeitura (que costuma ser o destinatário).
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
    const rotulo = t.match(/(?:Prestador de Servi[çc]os?|Raz[ãa]o Social(?: do Prestador| do Emitente)?|Emitente)\s*[:\-]?\s*\n?\s*([^\n]{3,120})/i);
    if (rotulo) fornecedor = rotulo[1].replace(/\s+/g, " ").trim();
  }
  if (fornecedor) fornecedor = fornecedor.replace(/\s*(CNPJ|CPF|INSCRI[ÇC][ÃA]O).*$/i, "").trim() || null;

  let numero: string | null = null;
  const nNota = t.match(/(?:NF-?e|NFS-?e|NOTA FISCAL)[^\n]{0,60}?N[º°o.]*\s*:?\s*([\d.]{1,15})/i) ?? t.match(/N[ÚU]MERO(?: DA NOTA)?\s*:?\s*([\d.]{1,15})/i);
  if (nNota) numero = nNota[1].replace(/\./g, "").replace(/^0+(?=\d)/, "") || null;

  let emissao: string | null = null;
  const dt = t.match(/(?:Data (?:de|da) Emiss[ãa]o|Emiss[ãa]o)\s*:?\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  if (dt) emissao = `${dt[3]}-${dt[2]}-${dt[1]}`;

  let valor: number | null = null;
  const v = t.match(/VALOR TOTAL DA NOTA\s*:?\s*R?\$?\s*([\d.]+,\d{2})/i) ?? t.match(/Valor (?:Total|L[íi]quido|dos Servi[çc]os)[^\d\n]{0,30}([\d.]+,\d{2})/i);
  if (v) valor = valorBr(v[1]);

  return { numero, emissao, valor, fornecedor, cnpj };
}

/** O atesto só pode ser gerado com pelo menos uma nota e todas conferidas (nota ligada sem dados conferidos não conta). */
export function podeGerarAtesto(documentosNotaFiscal: number, conferidas: number): { pode: boolean; motivo: string | null } {
  if (documentosNotaFiscal === 0) return { pode: false, motivo: "Anexe pelo menos uma nota fiscal para gerar o atesto." };
  if (conferidas < documentosNotaFiscal) {
    const faltam = documentosNotaFiscal - conferidas;
    return { pode: false, motivo: `Confira os dados de ${faltam} nota(s) fiscal(is) antes de gerar o atesto.` };
  }
  return { pode: true, motivo: null };
}

export function validarNota(n: { numero: string; emissao: string; valor: number; fornecedor: string }): string | null {
  if (!n.numero.trim()) return "Informe o número da nota fiscal.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(n.emissao)) return "Informe a data de emissão.";
  if (!(n.valor > 0)) return "Informe o valor da nota.";
  if (!n.fornecedor.trim()) return "Informe o fornecedor.";
  return null;
}
