import { unzipSync, strFromU8 } from "fflate";

/** Tabela que a prévia mostra: primeira linha = cabeçalho. */
export type TabelaPrevia = { nome: string; linhas: string[][]; totalLinhas: number };

export type TipoArquivo = "pdf" | "xlsx" | "csv" | "zip" | "outro";

export const LIMITE_LINHAS_PREVIA = 200;
export const LIMITE_COLUNAS_PREVIA = 40;

/** Descobre o tipo pelo nome do arquivo (o que o servidor manda em Content-Disposition) ou, na falta, pelo Content-Type. */
export function tipoDoArquivo(nome: string, contentType = ""): TipoArquivo {
  const ext = nome.toLowerCase().split(".").pop() ?? "";
  if (ext === "pdf" || contentType.includes("pdf")) return "pdf";
  if (ext === "xlsx" || contentType.includes("spreadsheetml")) return "xlsx";
  if (ext === "csv" || contentType.includes("csv")) return "csv";
  if (ext === "zip" || contentType.includes("zip")) return "zip";
  return "outro";
}

/** Nome do arquivo a partir do cabeçalho Content-Disposition (aceita filename= e filename*=UTF-8''). */
export function nomeDoCabecalho(disposicao: string | null, padrao: string): string {
  if (!disposicao) return padrao;
  const estendido = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposicao);
  if (estendido) {
    try {
      return decodeURIComponent(estendido[1].trim().replace(/^"|"$/g, ""));
    } catch {
      /* cai para o filename simples */
    }
  }
  const simples = /filename="?([^";]+)"?/i.exec(disposicao);
  return simples ? simples[1].trim() : padrao;
}

/** Lê o CSV que a plataforma gera (BOM, `;`, aspas duplas) em linhas de células. */
export function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^﻿/, "");
  const linhas: string[][] = [];
  let linha: string[] = [];
  let atual = "";
  let aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') {
        atual += '"';
        i++;
      } else if (c === '"') aspas = false;
      else atual += c;
    } else if (c === '"') aspas = true;
    else if (c === ";") {
      linha.push(atual);
      atual = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(atual);
      linhas.push(linha);
      linha = [];
      atual = "";
    } else atual += c;
  }
  if (atual !== "" || linha.length > 0) {
    linha.push(atual);
    linhas.push(linha);
  }
  return linhas;
}

function entidades(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}

function textoDe(xml: string): string {
  return [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => entidades(m[1])).join("");
}

function colunaIndice(ref: string): number {
  const letras = /^[A-Z]+/.exec(ref)?.[0] ?? "A";
  let n = 0;
  for (const ch of letras) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/**
 * Lê as planilhas de um .xlsx (zip de XMLs) sem biblioteca de planilha: nomes das abas, textos compartilhados e células.
 * Mostra os VALORES gravados (número como número, sem a formatação de moeda ou data que o Excel aplica ao abrir).
 */
export function lerXlsx(bytes: Uint8Array): TabelaPrevia[] {
  const arquivos = unzipSync(bytes);
  const ler = (nome: string) => (arquivos[nome] ? strFromU8(arquivos[nome]) : "");
  const compartilhados = [...ler("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDe(m[1]));
  const relacoes = new Map<string, string>();
  for (const m of ler("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\s[^>]*>/g)) {
    const id = /\bId="([^"]+)"/.exec(m[0])?.[1];
    const alvo = /\bTarget="([^"]+)"/.exec(m[0])?.[1];
    if (id && alvo) relacoes.set(id, alvo.startsWith("/") ? alvo.slice(1) : `xl/${alvo}`);
  }
  const abas: TabelaPrevia[] = [];
  for (const m of ler("xl/workbook.xml").matchAll(/<sheet\s[^>]*>/g)) {
    const nome = entidades(/\bname="([^"]*)"/.exec(m[0])?.[1] ?? "Planilha");
    const rid = /\br:id="([^"]+)"/.exec(m[0])?.[1];
    const xml = ler((rid && relacoes.get(rid)) || "");
    if (!xml) continue;
    const linhas: string[][] = [];
    let total = 0;
    for (const lm of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      total++;
      if (linhas.length >= LIMITE_LINHAS_PREVIA + 1) continue;
      const celulas: string[] = [];
      for (const cm of lm[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attrs = cm[1];
        const corpo = cm[2] ?? "";
        const ref = /\br="([^"]+)"/.exec(attrs)?.[1] ?? "A1";
        const tipo = /\bt="([^"]+)"/.exec(attrs)?.[1];
        const v = /<v>([\s\S]*?)<\/v>/.exec(corpo)?.[1] ?? "";
        let valor = "";
        if (tipo === "s") valor = compartilhados[Number(v)] ?? "";
        else if (tipo === "inlineStr") valor = textoDe(corpo);
        else if (tipo === "b") valor = v === "1" ? "Sim" : "Não";
        else if (/<f[\s>]/.test(corpo) && v === "") valor = "";
        else valor = entidades(v);
        celulas[colunaIndice(ref)] = valor;
      }
      linhas.push(Array.from(celulas, (c) => c ?? ""));
    }
    abas.push({ nome, linhas, totalLinhas: total });
  }
  return abas;
}

/** Lista o conteúdo de um .zip (nome e tamanho), sem descompactar para mostrar. */
export function listarZip(bytes: Uint8Array): { nome: string; tamanho: number }[] {
  const arquivos = unzipSync(bytes);
  return Object.entries(arquivos)
    .filter(([nome]) => !nome.endsWith("/"))
    .map(([nome, dados]) => ({ nome, tamanho: dados.length }));
}

export function formatarTamanho(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}
