import { totais, type Partes } from "@/lib/emendas/portal-agregados";
import type { LinhaPortal } from "@/lib/emendas/portal-tipos";
import { consolidar, nomeDoInteresse, type Interesse, type Novidade, type TipoNovidade } from "@/lib/emendas/portal-novidades";
import { situacaoPublica, SITUACOES_PUBLICAS } from "@/lib/emendas/portal-agregados";
import { objetoResumido } from "@/lib/emendas/objeto-resumido";
import { palavra, qtd } from "@/lib/plural";

/**
 * Os e-mails do portal (puro): confirmação, primeira edição ("como estão hoje") e novidades. Tabelas e estilos em linha, porque
 * é o que os programas de e-mail entendem; toda mensagem tem versão em texto. Só dado que já está no portal público entra aqui.
 */
export type Mensagem = { assunto: string; html: string; texto: string };
export type Enderecos = { portal: string; preferencias: string; cancelar: string; logo: string };

const COR = { marinho: "#0c1d33", dourado: "#e9a63b", ouroClaro: "#f3c879", papel: "#f4f2ec", tinta: "#13202f", tinta2: "#3d4a5a", tinta3: "#5b6877", linha: "#e6e3da", pago: "#0f766e", aPagar: "#d99a2b", aEmpenhar: "#c9d0d9", naoUtilizado: "#8fa3ba", impedida: "#b4401f", azul: "#1d5f92" };
const SERIFA = "Georgia,'Times New Roman',serif";
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\u00a0/g, " ");
const pct = (v: number) => (v > 0 && v < 0.005 ? "<1%" : `${Math.round(v * 100)}%`);
const curto = (v: number) => (v >= 1e6 ? `R$ ${(v / 1e6).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mi` : v >= 1e4 ? `R$ ${Math.round(v / 1e3)} mil` : brl(v));
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const dataLonga = (d: Date) => new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(d);

export function urlDoRecorte(portal: string, ano: number, i: Interesse): string {
  const q = new URLSearchParams({ ano: String(ano) });
  if (i.emenda_numero) q.set("emenda", String(i.emenda_numero));
  if (i.vereador) q.set("vereador", i.vereador);
  if (i.secretaria) q.set("secretaria", i.secretaria);
  return `${portal}?${q}`;
}
const urlEmenda = (portal: string, ano: number, numero: number) => `${portal}?ano=${ano}&emenda=${numero}`;

/* ———————————————— peças ———————————————— */

function moldura(a: { titulo: string; sobre: string; previa: string; corpo: string; rodape: string; logo: string }): string {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(a.titulo)}</title>
<style>@media (max-width:480px){.c{padding-left:20px!important;padding-right:20px!important}.h1{font-size:24px!important}.n{font-size:18px!important}}a{color:${COR.azul}}</style></head>
<body style="margin:0;padding:0;background:${COR.papel};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(a.previa)}${"&#8203;&nbsp;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COR.papel}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border:1px solid ${COR.linha};border-radius:16px;overflow:hidden">
<tr><td class="c" style="background:${COR.marinho};border-bottom:3px solid ${COR.dourado};padding:22px 32px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="52" valign="middle"><img src="${esc(a.logo)}" width="40" height="44" alt="" style="display:block;border:0"></td>
<td valign="middle"><div style="font:600 17px/1.2 ${SERIFA};color:#ffffff">Prefeitura de Cataguases</div><div style="font:600 11px/1.4 ${SANS};letter-spacing:.14em;text-transform:uppercase;color:${COR.ouroClaro};margin-top:3px">Portal da Transparência</div></td>
</tr></table></td></tr>
<tr><td class="c" style="padding:28px 32px 4px"><div style="font:600 12px/1.4 ${SANS};color:${COR.tinta3}">${esc(a.sobre)}</div>
<h1 class="h1" style="margin:6px 0 0;font:600 28px/1.2 ${SERIFA};color:${COR.tinta}">${esc(a.titulo)}</h1></td></tr>
${a.corpo}
<tr><td class="c" style="background:#faf9f5;border-top:1px solid ${COR.linha};padding:18px 32px 24px;font:12px/1.6 ${SANS};color:${COR.tinta3}">${a.rodape}</td></tr>
</table></td></tr></table></body></html>`;
}

const bloco = (html: string, alto = 20) => `<tr><td class="c" style="padding:${alto}px 32px 0">${html}</td></tr>`;
const botao = (url: string, texto: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${COR.marinho};border-radius:10px"><a href="${esc(url)}" style="display:inline-block;padding:13px 22px;font:600 15px/1.2 ${SANS};color:#ffffff;text-decoration:none">${esc(texto)}</a></td></tr></table>`;

function numeros(itens: { rotulo: string; valor: string; cor?: string }[]): string {
  const l = Math.floor(100 / itens.length);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${COR.linha};border-bottom:1px solid ${COR.linha}"><tr>${itens
    .map((i, k) => `<td width="${l}%" valign="top" style="padding:14px 12px 14px ${k ? 12 : 0}px;${k ? `border-left:1px solid ${COR.linha};` : ""}"><div style="font:12px/1.35 ${SANS};color:${COR.tinta3}">${esc(i.rotulo)}</div><div class="n" style="margin-top:4px;font:600 21px/1.15 ${SERIFA};color:${i.cor ?? COR.tinta}">${esc(i.valor)}</div></td>`)
    .join("")}</tr></table>`;
}

const FAIXAS: { chave: "pago" | "aPagar" | "aEmpenhar" | "naoUtilizado"; nome: string }[] = [
  { chave: "pago", nome: "Pago" },
  { chave: "aPagar", nome: "Empenhado, a pagar" },
  { chave: "aEmpenhar", nome: "Ainda não empenhado" },
  { chave: "naoUtilizado", nome: "Não utilizado" },
];

/** Barra da execução em tabela (funciona sem imagens e no Outlook) + legenda com valores. */
function barra(p: Partes): string {
  if (p.total <= 0) return `<p style="margin:0;font:14px/1.5 ${SANS};color:${COR.tinta2}">Não há valor a executar neste recorte: as emendas estão com impedimento.</p>`;
  const cheias = FAIXAS.filter((f) => p[f.chave] / p.total >= 0.005);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:6px;overflow:hidden"><tr>${cheias.map((f) => `<td width="${Math.max(1, Math.round((p[f.chave] / p.total) * 100))}%" height="14" style="background:${COR[f.chave]};font-size:0;line-height:0">&nbsp;</td>`).join("")}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px">${FAIXAS.filter((f) => p[f.chave] > 0.004)
    .map((f) => `<tr><td width="18" style="padding:4px 0"><div style="width:10px;height:10px;border-radius:3px;background:${COR[f.chave]};font-size:0">&nbsp;</div></td><td style="padding:4px 0;font:14px/1.4 ${SANS};color:${COR.tinta2}">${f.nome}</td><td align="right" style="padding:4px 0;font:600 14px/1.4 ${SANS};color:${COR.tinta};white-space:nowrap">${brl(p[f.chave])}</td><td align="right" width="48" style="padding:4px 0;font:14px/1.4 ${SANS};color:${COR.tinta3}">${esc(pct(p[f.chave] / p.total))}</td></tr>`)
    .join("")}</table>`;
}

function rodape(e: Enderecos, i: Interesse, frequencia: string): string {
  return `Você recebe esta mensagem porque confirmou o cadastro no Portal da Transparência para acompanhar: <strong style="color:${COR.tinta2}">${esc(nomeDoInteresse(i))}</strong>, em edição ${frequencia === "semanal" ? "semanal" : "diária, só nos dias em que há novidade"}.<br>
<a href="${esc(e.preferencias)}" style="color:${COR.azul}">Mudar o que recebo</a> &nbsp;·&nbsp; <a href="${esc(e.cancelar)}" style="color:${COR.azul}">Cancelar o recebimento</a><br><br>
Seu e-mail é usado só para este envio (Lei 13.709/2018). Esta caixa não recebe respostas: para pedir informação, use o e-SIC ou a Ouvidoria da Prefeitura (Lei 12.527/2011).`;
}
const rodapeTexto = (e: Enderecos, i: Interesse) => `\n---\nVocê acompanha: ${nomeDoInteresse(i)}.\nMudar o que recebo: ${e.preferencias}\nCancelar: ${e.cancelar}\nSeu e-mail é usado só para este envio (Lei 13.709/2018).`;

/* ———————————————— edição com as novidades ———————————————— */

const SECOES: { tipos: TipoNovidade[]; titulo: string; cor: string }[] = [
  { tipos: ["pagamento"], titulo: "Pagamentos", cor: COR.pago },
  { tipos: ["empenho"], titulo: "Empenhos", cor: COR.azul },
  { tipos: ["documento"], titulo: "Documentos publicados", cor: COR.marinho },
  { tipos: ["impedimento", "impedimento_resolvido"], titulo: "Impedimentos", cor: COR.impedida },
  { tipos: ["nova", "valor", "correcao"], titulo: "Emendas novas ou alteradas", cor: COR.aPagar },
  { tipos: ["fase"], titulo: "Andamento", cor: COR.tinta3 },
];
/** Por seção, no máximo este tanto de linhas; o resto fica no portal (Gmail corta mensagem acima de 102 kB). */
const POR_SECAO = 15;

export function textoDaNovidade(n: Novidade): { destaque: string; apoio: string | null } {
  switch (n.tipo) {
    case "pagamento":
      return { destaque: `${brl(n.valor ?? 0)} pagos`, apoio: n.quitada ? "Nada mais a pagar nesta emenda." : `Já pagos ${brl(n.pagoTotal ?? 0)} de ${brl(n.total ?? 0)}.` };
    case "empenho":
      return { destaque: `${brl(n.valor ?? 0)} empenhados`, apoio: "O valor foi reservado e aguarda a entrega ou o pagamento." };
    case "documento":
      return { destaque: (n.documentos ?? []).join(", "), apoio: "Disponível para leitura no portal." };
    case "impedimento":
      return { destaque: "Execução suspensa por impedimento", apoio: `Valor da emenda: ${brl(n.total ?? 0)}.` };
    case "impedimento_resolvido":
      return { destaque: "Impedimento resolvido", apoio: "A emenda voltou a ser executada." };
    case "nova":
      return { destaque: `Nova emenda, de ${brl(n.valor ?? 0)}`, apoio: null };
    case "valor":
      return { destaque: `Valor alterado para ${brl(n.valor ?? 0)}`, apoio: n.de ? `Antes: ${brl(Number(n.de))}.` : null };
    case "correcao":
      return n.de === "pago" ? { destaque: `Valor pago reduzido em ${brl(n.valor ?? 0)}`, apoio: "Correção ou estorno do lançamento." } : { destaque: `Empenho reduzido em ${brl(n.valor ?? 0)}`, apoio: "Anulação de saldo que não será usado." };
    case "fase":
      return { destaque: `Agora em: ${n.para}`, apoio: n.de ? `Antes: ${n.de}.` : null };
  }
}

export function edicaoDeNovidades(a: { ano: number; novidades: Novidade[]; linhas: LinhaPortal[]; interesse: Interesse; frequencia: string; enderecos: Enderecos; agora: Date }): Mensagem {
  const ns = consolidar(a.novidades);
  const soma = (t: TipoNovidade) => ns.filter((n) => n.tipo === t).reduce((s, n) => s + (n.valor ?? 0), 0);
  const conta = (...t: TipoNovidade[]) => ns.filter((n) => t.includes(n.tipo)).length;
  const emendas = new Set(ns.map((n) => `${n.ano}/${n.numero}`)).size;
  const [pago, empenhado] = [soma("pagamento"), soma("empenho")];
  const hoje = totais(a.linhas);

  const partes: string[] = [];
  if (pago > 0) partes.push(`${curto(pago)} pagos`);
  if (empenhado > 0) partes.push(`${curto(empenhado)} empenhados`);
  if (conta("documento")) partes.push(qtd(conta("documento"), "documento publicado", "documentos publicados"));
  if (!partes.length) partes.push(qtd(ns.length, "atualização", "atualizações"));
  const assunto = `${maiuscula(nomeDoInteresse(a.interesse))}: ${partes.slice(0, 2).join(" e ")}`;
  const titulo = a.interesse.emenda_numero ? `Novidade na ${nomeDoInteresse(a.interesse)}` : `Novidades nas ${nomeDoInteresse(a.interesse)}`;

  const secoes = SECOES.map((s) => ({ ...s, itens: ns.filter((n) => s.tipos.includes(n.tipo)).sort((x, y) => (y.valor ?? 0) - (x.valor ?? 0) || x.numero - y.numero) })).filter((s) => s.itens.length);
  const corpo =
    bloco(numeros([
      { rotulo: "Pago no período", valor: curto(pago), cor: pago > 0 ? COR.pago : COR.tinta3 },
      { rotulo: "Empenhado no período", valor: curto(empenhado), cor: empenhado > 0 ? COR.azul : COR.tinta3 },
      { rotulo: palavra(emendas, "Emenda com novidade", "Emendas com novidade"), valor: String(emendas) },
    ])) +
    secoes
      .map((s) =>
        bloco(
          `<div style="font:600 16px/1.3 ${SERIFA};color:${COR.tinta};border-bottom:2px solid ${s.cor};padding-bottom:6px">${s.titulo} <span style="font:400 13px ${SANS};color:${COR.tinta3}">${s.itens.length}</span></div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${s.itens.slice(0, POR_SECAO).map((n) => linhaDaNovidade(n, a.enderecos.portal)).join("")}</table>${s.itens.length > POR_SECAO ? `<p style="margin:10px 0 0;font:13px/1.5 ${SANS};color:${COR.tinta3}">E mais ${s.itens.length - POR_SECAO} no portal.</p>` : ""}`,
          26
        )
      )
      .join("") +
    bloco(`<div style="font:600 16px/1.3 ${SERIFA};color:${COR.tinta};margin-bottom:12px">Situação hoje <span style="font:400 13px ${SANS};color:${COR.tinta3}">${brl(hoje.total)} a executar em ${a.ano}</span></div>${barra(hoje)}`, 30) +
    `<tr><td class="c" style="padding:24px 32px 30px">${botao(urlDoRecorte(a.enderecos.portal, a.ano, a.interesse), a.interesse.emenda_numero ? "Ver a emenda no portal" : "Ver no portal")}</td></tr>`;

  const texto = [
    titulo, dataLonga(a.agora), "",
    `Pago no período: ${brl(pago)}`, `Empenhado no período: ${brl(empenhado)}`, "",
    ...secoes.flatMap((s) => [s.titulo.toUpperCase(), ...s.itens.slice(0, POR_SECAO).map((n) => { const t = textoDaNovidade(n); return `- Emenda nº ${n.numero}: ${t.destaque}. ${objetoResumido(n.objeto)} (${n.vereador}). ${t.apoio ?? ""}`.trim(); }), ""]),
    `Situação hoje: ${brl(hoje.pago)} pagos de ${brl(hoje.total)} a executar.`,
    urlDoRecorte(a.enderecos.portal, a.ano, a.interesse), rodapeTexto(a.enderecos, a.interesse),
  ].join("\n");
  return {
    assunto,
    html: moldura({ titulo, sobre: `${a.frequencia === "semanal" ? "Edição semanal" : "Edição do dia"} · ${dataLonga(a.agora)}`, previa: `${maiuscula(partes.join(", "))}. Hoje: ${pct(hoje.total ? hoje.pago / hoje.total : 0)} do valor a executar já foi pago.`, corpo, rodape: rodape(a.enderecos, a.interesse, a.frequencia), logo: a.enderecos.logo }),
    texto,
  };
}

function linhaDaNovidade(n: Novidade, portal: string): string {
  const t = textoDaNovidade(n);
  return `<tr><td style="padding:13px 0;border-bottom:1px solid ${COR.linha}">
<div style="font:600 15px/1.4 ${SANS};color:${COR.tinta}">${esc(t.destaque)}</div>
<div style="margin-top:2px;font:14px/1.45 ${SANS};color:${COR.tinta2}"><a href="${esc(urlEmenda(portal, n.ano, n.numero))}" style="color:${COR.azul}">Emenda nº ${n.numero}</a> · ${esc(objetoResumido(n.objeto))}</div>
<div style="margin-top:2px;font:13px/1.45 ${SANS};color:${COR.tinta3}">${esc(n.vereador)}${n.beneficiario ? ` · ${esc(n.beneficiario)}` : ""}${t.apoio ? ` · ${esc(t.apoio)}` : ""}</div></td></tr>`;
}

/* ———————————————— primeira edição: como estão hoje ———————————————— */

export function edicaoDeAbertura(a: { ano: number; linhas: LinhaPortal[]; interesse: Interesse; frequencia: string; enderecos: Enderecos; agora: Date }): Mensagem {
  const t = totais(a.linhas);
  const uma = a.interesse.emenda_numero ? a.linhas[0] : null;
  const titulo = uma ? `Como está a ${nomeDoInteresse(a.interesse)}` : `Como estão as ${nomeDoInteresse(a.interesse)}`;
  const situacoes = SITUACOES_PUBLICAS.map((s) => ({ ...s, ...t.porSituacao[s.chave] })).filter((s) => s.quantidade > 0);
  const maiores = [...a.linhas].filter((l) => l.situacao !== "impedida" && l.aPagar + l.aEmpenhar > 0.005).sort((x, y) => y.aPagar + y.aEmpenhar - (x.aPagar + x.aEmpenhar)).slice(0, 5);
  const corpo =
    bloco(
      uma
        ? `<p style="margin:0;font:15px/1.6 ${SANS};color:${COR.tinta2}"><strong style="color:${COR.tinta}">${esc(uma.objeto)}</strong><br>${esc(uma.vereador)}${uma.beneficiario ? ` · ${esc(uma.beneficiario)}` : ""} · ${esc(uma.secretaria)}</p>`
        : `<p style="margin:0;font:15px/1.6 ${SANS};color:${COR.tinta2}">Cadastro confirmado. Esta é a sua primeira edição, com o retrato de hoje. A partir de agora você recebe ${a.frequencia === "semanal" ? "um resumo por semana" : "um aviso nos dias em que houver novidade"}.</p>`,
      12
    ) +
    bloco(numeros([
      { rotulo: "A executar", valor: curto(t.total) },
      { rotulo: "Já pago", valor: curto(t.pago), cor: COR.pago },
      uma ? { rotulo: "Situação", valor: SITUACOES_PUBLICAS.find((s) => s.chave === situacaoPublica(uma))!.nome } : { rotulo: palavra(a.linhas.length, "Emenda", "Emendas"), valor: String(a.linhas.length) },
    ])) +
    bloco(`<div style="font:600 16px/1.3 ${SERIFA};color:${COR.tinta};margin-bottom:12px">Onde está o dinheiro</div>${barra(t)}`, 26) +
    (uma ? "" : bloco(`<div style="font:600 16px/1.3 ${SERIFA};color:${COR.tinta};margin-bottom:6px">Situação das emendas</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${situacoes.map((s) => `<tr><td style="padding:8px 0;border-bottom:1px solid ${COR.linha};font:14px/1.4 ${SANS};color:${COR.tinta2}">${s.nome}</td><td align="right" style="padding:8px 0;border-bottom:1px solid ${COR.linha};font:600 14px/1.4 ${SANS};color:${COR.tinta}">${s.quantidade}</td><td align="right" width="120" style="padding:8px 0;border-bottom:1px solid ${COR.linha};font:14px/1.4 ${SANS};color:${COR.tinta3}">${curto(s.valor)}</td></tr>`).join("")}</table>`, 26)) +
    (uma || !maiores.length ? "" : bloco(`<div style="font:600 16px/1.3 ${SERIFA};color:${COR.tinta}">Maiores valores ainda não pagos</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${maiores.map((l) => `<tr><td style="padding:11px 0;border-bottom:1px solid ${COR.linha}"><div style="font:14px/1.45 ${SANS};color:${COR.tinta2}"><a href="${esc(urlEmenda(a.enderecos.portal, l.ano, l.numero))}" style="color:${COR.azul}">Emenda nº ${l.numero}</a> · ${esc(objetoResumido(l.objeto))}</div><div style="font:13px/1.45 ${SANS};color:${COR.tinta3}">${esc(l.vereador)}</div></td><td align="right" valign="top" style="padding:11px 0 11px 14px;border-bottom:1px solid ${COR.linha};font:600 14px/1.45 ${SANS};color:${COR.tinta};white-space:nowrap">${brl(l.aPagar + l.aEmpenhar)}</td></tr>`).join("")}</table>`, 26)) +
    `<tr><td class="c" style="padding:24px 32px 30px">${botao(urlDoRecorte(a.enderecos.portal, a.ano, a.interesse), uma ? "Ver a emenda no portal" : "Ver no portal")}</td></tr>`;
  const texto = [
    titulo, dataLonga(a.agora), "",
    `A executar: ${brl(t.total)}`, ...FAIXAS.filter((f) => t[f.chave] > 0.004).map((f) => `${f.nome}: ${brl(t[f.chave])}`), "",
    ...(uma ? [uma.objeto] : situacoes.map((s) => `${s.nome}: ${s.quantidade}`)), "",
    urlDoRecorte(a.enderecos.portal, a.ano, a.interesse), rodapeTexto(a.enderecos, a.interesse),
  ].join("\n");
  return {
    assunto: titulo,
    html: moldura({ titulo, sobre: `Exercício ${a.ano} · ${dataLonga(a.agora)}`, previa: `${curto(t.pago)} pagos de ${curto(t.total)} a executar (${pct(t.total ? t.pago / t.total : 0)}).`, corpo, rodape: rodape(a.enderecos, a.interesse, a.frequencia), logo: a.enderecos.logo }),
    texto,
  };
}

/* ———————————————— confirmação ———————————————— */

export function mensagemDeConfirmacao(a: { urlConfirmar: string; interesse: Interesse; frequencia: string; logo: string }): Mensagem {
  const oque = nomeDoInteresse(a.interesse);
  const titulo = "Confirme seu cadastro";
  return {
    assunto: "Confirme seu cadastro no Portal da Transparência",
    html: moldura({
      titulo, sobre: "Boletim das emendas impositivas", previa: `Falta um toque para acompanhar: ${oque}.`, logo: a.logo,
      corpo:
        bloco(`<p style="margin:0;font:15px/1.6 ${SANS};color:${COR.tinta2}">Recebemos um pedido para enviar a este endereço as novidades de: <strong style="color:${COR.tinta}">${esc(oque)}</strong>, em edição ${a.frequencia === "semanal" ? "semanal" : "diária, só nos dias em que há novidade"}.</p><p style="margin:12px 0 0;font:15px/1.6 ${SANS};color:${COR.tinta2}">Ao confirmar, você já recebe a primeira edição, com a situação de hoje.</p>`, 12) +
        `<tr><td class="c" style="padding:22px 32px 30px">${botao(a.urlConfirmar, "Confirmar meu cadastro")}</td></tr>`,
      rodape: "Se não foi você, ignore esta mensagem: nada será enviado sem a confirmação. O e-mail é usado só para este boletim e pode ser cancelado a qualquer momento (Lei 13.709/2018).",
    }),
    texto: `Confirme seu cadastro para acompanhar: ${oque}.\n\n${a.urlConfirmar}\n\nSe não foi você, ignore esta mensagem: nada será enviado sem a confirmação.`,
  };
}

/** Quem já está cadastrado e pede de novo recebe o caminho para mudar as preferências (a tela nunca revela que o e-mail existe). */
export function mensagemJaCadastrado(a: { enderecos: Enderecos; interesse: Interesse }): Mensagem {
  const titulo = "Você já recebe o boletim";
  return {
    assunto: "Seu cadastro no Portal da Transparência",
    html: moldura({
      titulo, sobre: "Boletim das emendas impositivas", previa: `Hoje você acompanha: ${nomeDoInteresse(a.interesse)}.`, logo: a.enderecos.logo,
      corpo: bloco(`<p style="margin:0;font:15px/1.6 ${SANS};color:${COR.tinta2}">Este endereço já está cadastrado e acompanha: <strong style="color:${COR.tinta}">${esc(nomeDoInteresse(a.interesse))}</strong>. Para acompanhar outra coisa ou mudar a frequência, use o botão abaixo.</p>`, 12) + `<tr><td class="c" style="padding:22px 32px 30px">${botao(a.enderecos.preferencias, "Mudar o que recebo")}</td></tr>`,
      rodape: "Se não foi você, ignore esta mensagem: nada mudou no seu cadastro.",
    }),
    texto: `Este endereço já acompanha: ${nomeDoInteresse(a.interesse)}.\nMudar: ${a.enderecos.preferencias}`,
  };
}
