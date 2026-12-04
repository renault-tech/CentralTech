import { cnpjValido } from "@/lib/emendas/portal-verificacao";

export type TipoBeneficiario = "entidade" | "orgao_publico" | "pessoa_fisica";

export function cpfValido(cpf: string): boolean {
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const dv = (n: number) => {
    const s = d.slice(0, n).split("").reduce((a, c, i) => a + Number(c) * (n + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

export const formatarCnpj = (d: string) => `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
export const formatarCpf = (d: string) => `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;

/** Valida o documento exigido pelo tipo (CNPJ para entidade/órgão, CPF para pessoa física). */
export function validarDocumento(tipo: TipoBeneficiario, bruto: string | null | undefined): { ok: true; cnpj: string | null; cpf: string | null } | { ok: false; erro: string } {
  const d = (bruto ?? "").replace(/\D/g, "");
  if (tipo === "pessoa_fisica") {
    if (!d) return { ok: false, erro: "Pessoa física precisa de CPF." };
    if (!cpfValido(d)) return { ok: false, erro: "CPF inválido (confira os dígitos)." };
    return { ok: true, cnpj: null, cpf: formatarCpf(d) };
  }
  if (!d && tipo === "orgao_publico") return { ok: true, cnpj: null, cpf: null }; // órgão da prefeitura: vale o CNPJ do Município
  if (!d) return { ok: false, erro: "Entidade precisa de CNPJ." };
  if (!cnpjValido(d)) return { ok: false, erro: "CNPJ inválido (confira os dígitos)." };
  return { ok: true, cnpj: formatarCnpj(d), cpf: null };
}

/** Dados que o texto da emenda já traz e que não devem ser pedidos de novo em outro lugar. */
export function extrairDaDescricao(descricao: string): { cnpj: string | null; localidade: string | null } {
  const cnpjs = [...new Set((descricao.match(/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/g) ?? []).filter(cnpjValido))];
  const m = descricao.match(/situad[oa]\s+(?:na|no|à|em|nesta|neste)\s+([\s\S]*)/i);
  let localidade: string | null = null;
  if (m) {
    const t = m[1]
      .replace(/\b(Dr|Dra|Av|Prof|Profa|Cel|Pe|Pça)\.\s/g, "$1§ ")
      .replace(/((,|\s)\s*(cujo|cuja|conforme|a ser|para|com |que |onde|tendo|visando|objetivando|de forma|sendo|necess|destinad)|\.\s+[A-ZÁÉÍÓÚ])[\s\S]*$/, "")
      .replace(/§/g, ".")
      .replace(/^[\s.,;]+|[\s.,;]+$/g, "");
    if (t.length >= 8 && t.length <= 110) localidade = t.charAt(0).toUpperCase() + t.slice(1);
  }
  return { cnpj: cnpjs.length === 1 ? formatarCnpj(cnpjs[0].replace(/\D/g, "")) : null, localidade };
}

/** Máscara enquanto digita: só números, no máximo 14 (CNPJ) ou 11 (CPF), com pontos, barra e traço nos lugares certos. */
export function mascararCnpjDigitando(bruto: string): string {
  const d = bruto.replace(/\D/g, "").slice(0, 14);
  const p = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 8), d.slice(8, 12), d.slice(12, 14)];
  return [p[0], p[1] && `.${p[1]}`, p[2] && `.${p[2]}`, p[3] && `/${p[3]}`, p[4] && `-${p[4]}`].filter(Boolean).join("");
}
export function mascararCpfDigitando(bruto: string): string {
  const d = bruto.replace(/\D/g, "").slice(0, 11);
  const p = [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9), d.slice(9, 11)];
  return [p[0], p[1] && `.${p[1]}`, p[2] && `.${p[2]}`, p[3] && `-${p[3]}`].filter(Boolean).join("");
}

/** Mensagem do que está errado no CNPJ/CPF digitado (null = vazio ou correto). Vazio não é erro: quem exige o campo decide. */
export function problemaDoDocumento(tipo: "cnpj" | "cpf", valor: string): string | null {
  const d = valor.replace(/\D/g, "");
  if (!d) return null;
  const n = tipo === "cnpj" ? 14 : 11;
  const nome = tipo === "cnpj" ? "O CNPJ" : "O CPF";
  if (d.length !== n) return `${nome} precisa ter ${n} números (${d.length < n ? `faltam ${n - d.length}` : `sobram ${d.length - n}`}).`;
  const ok = tipo === "cnpj" ? cnpjValido(d) : cpfValido(d);
  return ok ? null : `${tipo === "cnpj" ? "CNPJ" : "CPF"} inválido: confira os dígitos.`;
}
