import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { edicaoDeAbertura, edicaoDeNovidades, mensagemDeConfirmacao, urlDoRecorte } from "@/lib/emendas/portal-boletim";
import { montarLinhas, type EmendaBruta } from "@/lib/emendas/portal-montagem";
import { consolidar, estadoDe, interessa, novidadesDeExemplo, novidadesEntre, venceHoje, type Novidade } from "@/lib/emendas/portal-novidades";
import type { LinhaPortal, MovimentoPortal } from "@/lib/emendas/portal-tipos";

const bruta = (o: EmendaBruta): EmendaBruta => ({
  id: `id-${o.numero}`, ano: 2026, numero: 1, objeto: "Compra de material", descricao: "Compra de material", valor: 1000, saude: false, modalidade: "direta", tipo_execucao: "direta", etapa: "indicada", situacao: "normal",
  vereador_nome: "Ana", secretaria_nome: "Obras", unidade_codigo: "02", unidade_nome: "Obras", natureza_despesa: "3.3.90.30", empenhado: 0, liquidado: 0, pago: 0, beneficiario_nome: null, ...o,
});
const linhas = (es: EmendaBruta[], movimentos = new Map<string, MovimentoPortal[]>(), docsDrive = new Map()): LinhaPortal[] =>
  montarLinhas({ emendas: es, ex: null, partidos: new Map(), execucao: new Map(), impedimentos: new Map(), movimentos, documentos: new Map(), docsDrive, contaReforcada: new Set(), compras: new Map() });
const uma = (o: EmendaBruta = {}, docs = new Map()) => linhas([bruta({ numero: 1, ...o })], new Map(), docs);
const mudou = (a: LinhaPortal[], b: LinhaPortal[]) => novidadesEntre(a.map(estadoDe), b, (c) => c.toUpperCase());
const enderecos = { portal: "https://p/transparencia/emendas", preferencias: "https://p/pref", cancelar: "https://p/canc", logo: "https://p/l.png" };
const agora = new Date("2026-12-30T12:00:00Z");

describe("o que virou novidade", () => {
  it("empenho e pagamento no mesmo período geram as duas (antes só saía o pagamento)", () => {
    const n = mudou(uma(), uma({ empenhado: 1000, pago: 400, etapa: "paga" }));
    expect(n.map((x) => [x.tipo, x.valor])).toEqual([["empenho", 1000], ["pagamento", 400]]);
    expect(n[1].quitada).toBe(false);
  });
  it("fase só quando nada mais explica; impedimento, valor, redução de empenho e emenda nova", () => {
    expect(mudou(uma(), uma({ etapa: "termo_parceria" })).map((x) => [x.tipo, x.de, x.para])).toEqual([["fase", "INDICADA", "TERMO_PARCERIA"]]);
    expect(mudou(uma(), uma({ situacao: "impedida" })).map((x) => x.tipo)).toEqual(["impedimento"]);
    expect(mudou(uma({ situacao: "impedida" }), uma()).map((x) => x.tipo)).toEqual(["impedimento_resolvido"]);
    expect(mudou(uma(), uma({ valor: 800 })).map((x) => [x.tipo, x.valor])).toEqual([["valor", 800]]);
    expect(mudou(uma({ empenhado: 1000 }), uma({ empenhado: 900 })).map((x) => [x.tipo, x.valor])).toEqual([["correcao", 100]]);
    expect(mudou([], uma()).map((x) => x.tipo)).toEqual(["nova"]);
    expect(mudou(uma(), uma())).toEqual([]);
  });
  it("documento novo no portal", () => {
    const docs = new Map([["id-1", [{ id: "d", tipo: "termo", titulo: "t", fileId: "x".repeat(30), versao: null, noApp: true }]]]);
    expect(mudou(uma(), uma({}, docs)).map((x) => [x.tipo, x.documentos])).toEqual([["documento", ["Termo de fomento"]]]);
  });
  it("cada pessoa recebe só o que acompanha", () => {
    const x = { ano: 2026, numero: 7, vereador: "Ana", secretaria: "Obras" };
    expect(interessa({}, x)).toBe(true);
    expect(interessa({ vereador: "Bia" }, x)).toBe(false);
    expect(interessa({ vereador: "Ana", secretaria: "Saúde" }, x)).toBe(false);
    expect(interessa({ emenda_ano: 2026, emenda_numero: 7 }, x)).toBe(true);
    expect(interessa({ emenda_ano: 2027, emenda_numero: 7 }, x)).toBe(false);
  });
  it("edição semanal: segunda-feira, ou uma semana desde a última", () => {
    const quarta = agora, segunda = new Date("2026-12-28T12:00:00Z");
    expect(venceHoje("diaria", null, quarta)).toBe(true);
    expect(venceHoje("semanal", "2026-12-28T12:00:00Z", quarta)).toBe(false);
    expect(venceHoje("semanal", "2026-12-24T12:00:00Z", segunda)).toBe(true);
    expect(venceHoje("semanal", "2026-12-20T12:00:00Z", quarta)).toBe(true);
  });
  it("resumo semanal soma os pagamentos da emenda e fica com o último estado do impedimento", () => {
    const b: Omit<Novidade, "tipo"> = { ano: 2026, numero: 1, vereador: "Ana", secretaria: "Obras", objeto: "x", beneficiario: null };
    const c = consolidar([{ ...b, tipo: "pagamento", valor: 10, pagoTotal: 10 }, { ...b, tipo: "impedimento" }, { ...b, tipo: "pagamento", valor: 5.5, pagoTotal: 15.5, quitada: true }, { ...b, tipo: "impedimento_resolvido" }]);
    expect(c.map((x) => [x.tipo, x.valor, x.pagoTotal])).toEqual([["pagamento", 15.5, 15.5], ["impedimento_resolvido", undefined, undefined]]);
  });
});

describe("e-mails", () => {
  const atual = uma({ empenhado: 1000, pago: 1000, etapa: "paga", objeto: 'Obra "A" <b>&</b>' });
  const comum = { ano: 2026, linhas: atual, interesse: { vereador: "Ana" }, frequencia: "diaria", enderecos, agora };
  it("escapa o texto do cadastro, liga cada emenda, traz texto puro, preferências e cancelamento", () => {
    const m = edicaoDeNovidades({ ...comum, novidades: mudou(uma(), atual) });
    expect(m.html).not.toContain("<b>&</b>");
    expect(m.html).toContain("https://p/transparencia/emendas?ano=2026&amp;emenda=1");
    for (const x of [m.html, m.texto]) for (const y of ["https://p/pref", "https://p/canc", "1.000,00"]) expect(x).toContain(y);
    expect(m.assunto).toBe("Emendas de Ana: R$ 1.000,00 pagos e R$ 1.000,00 empenhados");
  });
  it("muitas novidades não passam do limite em que o Gmail corta a mensagem (102 kB)", () => {
    const muitas = Array.from({ length: 200 }, (_, i) => bruta({ numero: i + 1, objeto: "Objeto bem comprido da emenda ".repeat(5) }));
    const antes = linhas(muitas), depois = linhas(muitas.map((e) => ({ ...e, empenhado: 1000, pago: 500 })));
    const m = edicaoDeNovidades({ ...comum, interesse: {}, linhas: depois, novidades: mudou(antes, depois) });
    expect(Buffer.byteLength(m.html)).toBeLessThan(100_000);
    expect(m.html).toContain("E mais 185 no portal.");
  });
  it("só impedidas no recorte: não divide por zero", () => {
    const m = edicaoDeAbertura({ ...comum, linhas: uma({ situacao: "impedida" }) });
    expect(m.html).toContain("com impedimento");
    expect(m.html).not.toMatch(/NaN|Infinity/);
  });
  it("confirmação diz o que será enviado; link do recorte leva os filtros", () => {
    expect(mensagemDeConfirmacao({ urlConfirmar: "https://p/c", interesse: { emenda_ano: 2026, emenda_numero: 12 }, frequencia: "semanal", logo: "x" }).html).toContain("emenda nº 12/2026");
    expect(urlDoRecorte("https://p", 2026, { vereador: "Ana Maria" })).toBe("https://p?ano=2026&vereador=Ana+Maria");
  });
});

/** Amostras para olhar no navegador: PORTAL_RETRATO=real.json BOLETIM_AMOSTRA=/pasta npx vitest run portal-boletim */
const { PORTAL_RETRATO: retrato, BOLETIM_AMOSTRA: pasta } = process.env;
describe.skipIf(!retrato || !pasta || !existsSync(retrato))("amostras", () => {
  it("gera", () => {
    const d = JSON.parse(readFileSync(retrato!, "utf8")) as { emendas: EmendaBruta[]; mov: (MovimentoPortal & { emenda_id: string })[] };
    const movs = new Map<string, MovimentoPortal[]>();
    for (const m of d.mov) movs.set(m.emenda_id, [...(movs.get(m.emenda_id) ?? []), { ...m, valor: Number(m.valor) }]);
    const ls = linhas(d.emendas, movs);
    const c = { ano: 2026, linhas: ls, interesse: {}, frequencia: "semanal", enderecos: { ...enderecos, logo: "http://localhost:3111/brasao-email.png" }, agora };
    writeFileSync(`${pasta}/m-abertura.html`, edicaoDeAbertura(c).html);
    const exemplo = novidadesDeExemplo(ls, 9);
    writeFileSync(`${pasta}/m-novidades.html`, edicaoDeNovidades({ ...c, novidades: [...exemplo, { ...exemplo[0], tipo: "documento", documentos: ["Termo de fomento", "Extrato publicado"] }] }).html);
    writeFileSync(`${pasta}/m-confirma.html`, mensagemDeConfirmacao({ urlConfirmar: "https://p", interesse: { vereador: ls[0].vereador }, frequencia: "diaria", logo: c.enderecos.logo }).html);
  });
});
