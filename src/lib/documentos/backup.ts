/**
 * Backup e importação dos documentos enviados pela plataforma ao Drive (troca de conta). Puro (sem servidor, sem rede):
 * monta e valida o manifesto que vai dentro do ZIP e decide, na importação, o que entra, o que já está na conta atual
 * e o que faltou no arquivo. O arquivo em si nunca passa por aqui.
 */
export const FORMATO_BACKUP = "centraltech.documentos.backup/v1";
export const LIMITE_ITENS_BACKUP = 5000;

export type ItemBackup = {
  /** id da linha em `emendas.documentos_enviados` (é a chave da importação). */
  id: string;
  emendaId: string;
  emendaNumero: number;
  ano: number;
  secretaria: string;
  tipo: string;
  nome: string;
  pasta: "originais" | "internos" | "habilitacao";
  status: string;
  tamanho: number | null;
  enviadoEm: string;
  /** caminho do PDF dentro do ZIP */
  arquivo: string;
};

export type LinkExterno = { emendaNumero: number; ano: number; tipo: string; titulo: string; driveFileId: string };

export type ManifestoBackup = {
  formato: typeof FORMATO_BACKUP;
  geradoEm: string;
  contaOrigem: string | null;
  arquivos: ItemBackup[];
  /** Documentos ligados por link externo (não são arquivos do app): só listados, não copiados. */
  linksExternos: LinkExterno[];
};

export const caminhoNoZip = (id: string) => `arquivos/${id}.pdf`;
export const NOME_MANIFESTO = "manifesto.json";

const ehTexto = (v: unknown, max = 400): v is string => typeof v === "string" && v.length > 0 && v.length <= max;
const ehInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);
const ehUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

function itemValido(x: unknown): x is ItemBackup {
  if (!x || typeof x !== "object") return false;
  const i = x as Record<string, unknown>;
  return (
    ehUuid(i.id) &&
    ehUuid(i.emendaId) &&
    ehInt(i.emendaNumero) &&
    ehInt(i.ano) &&
    ehTexto(i.secretaria) &&
    ehTexto(i.tipo, 40) &&
    ehTexto(i.nome, 200) &&
    (i.pasta === "originais" || i.pasta === "internos" || i.pasta === "habilitacao") &&
    ehTexto(i.status, 20) &&
    (i.tamanho === null || ehInt(i.tamanho)) &&
    ehTexto(i.enviadoEm, 40) &&
    i.arquivo === caminhoNoZip(i.id as string)
  );
}

export function montarManifesto(p: { geradoEm: string; contaOrigem: string | null; arquivos: Omit<ItemBackup, "arquivo">[]; linksExternos: LinkExterno[] }): ManifestoBackup {
  return {
    formato: FORMATO_BACKUP,
    geradoEm: p.geradoEm,
    contaOrigem: p.contaOrigem,
    arquivos: p.arquivos.map((a) => ({ ...a, arquivo: caminhoNoZip(a.id) })),
    linksExternos: p.linksExternos,
  };
}

export type LeituraManifesto = { ok: true; manifesto: ManifestoBackup } | { ok: false; erro: string };

/** Lê o texto do `manifesto.json` e confere a forma. Qualquer desvio recusa o arquivo inteiro. */
export function lerManifesto(texto: string): LeituraManifesto {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return { ok: false, erro: "O manifesto do backup não é um JSON válido." };
  }
  if (!bruto || typeof bruto !== "object") return { ok: false, erro: "Manifesto vazio." };
  const m = bruto as Record<string, unknown>;
  if (m.formato !== FORMATO_BACKUP) return { ok: false, erro: "Este arquivo não é um backup de documentos desta plataforma." };
  if (!Array.isArray(m.arquivos) || m.arquivos.length > LIMITE_ITENS_BACKUP) return { ok: false, erro: "Lista de arquivos inválida ou grande demais." };
  if (!m.arquivos.every(itemValido)) return { ok: false, erro: "Há itens malformados no manifesto." };
  const ids = new Set(m.arquivos.map((a) => a.id));
  if (ids.size !== m.arquivos.length) return { ok: false, erro: "O manifesto repete o mesmo documento." };
  const links = Array.isArray(m.linksExternos) ? (m.linksExternos as LinkExterno[]) : [];
  return {
    ok: true,
    manifesto: {
      formato: FORMATO_BACKUP,
      geradoEm: typeof m.geradoEm === "string" ? m.geradoEm : "",
      contaOrigem: typeof m.contaOrigem === "string" ? m.contaOrigem : null,
      arquivos: m.arquivos as ItemBackup[],
      linksExternos: links,
    },
  };
}

export type PlanoImportacao = {
  /** tem o PDF no ZIP e ainda está na conta anterior: vai subir */
  importar: ItemBackup[];
  /** já na conta atual: pula (reimportar não duplica) */
  jaNaConta: ItemBackup[];
  /** consta no manifesto mas o PDF não veio no ZIP */
  semArquivo: ItemBackup[];
  /** consta no manifesto mas a plataforma não conhece mais (apagado) */
  desconhecidos: ItemBackup[];
};

/**
 * Decide a importação. `pendentes` = ids de `documentos_enviados` que ainda apontam para a conta anterior;
 * `existentes` = todos os ids que existem hoje no banco; `nomesNoZip` = caminhos presentes no ZIP.
 */
export function planoDeImportacao(m: ManifestoBackup, nomesNoZip: ReadonlySet<string>, pendentes: ReadonlySet<string>, existentes: ReadonlySet<string>): PlanoImportacao {
  const plano: PlanoImportacao = { importar: [], jaNaConta: [], semArquivo: [], desconhecidos: [] };
  for (const item of m.arquivos) {
    if (!existentes.has(item.id)) plano.desconhecidos.push(item);
    else if (!pendentes.has(item.id)) plano.jaNaConta.push(item);
    else if (!nomesNoZip.has(item.arquivo)) plano.semArquivo.push(item);
    else plano.importar.push(item);
  }
  return plano;
}
