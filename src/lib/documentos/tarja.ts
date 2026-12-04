/**
 * Tarja de dados pessoais em documentos públicos. Puro (sem navegador, sem rede): recebe as linhas lidas pelo OCR e
 * devolve SUGESTÕES de caixas; quem decide o que fica tarjado é o gestor, página a página.
 * Coordenadas das caixas em FRAÇÃO da página (0 a 1), para valer em qualquer resolução de renderização.
 */
export type TipoDado = "cpf" | "rg" | "telefone" | "email" | "cpf_parcial" | "nome" | "texto";

export type Caixa = { x: number; y: number; w: number; h: number };

/**
 * Uma sugestão (ou uma tarja desenhada à mão, com `tipo` nulo). `ativa` = vai ser aplicada. `revisar` = sugestão ainda sem decisão
 * do gestor (aparece transparente, com ✓ para tarjar e ✗ para ignorar). `recomendada` = o leitor recomenda tarjar (telefone e
 * e-mail do rodapé, que costumam ser da Secretaria, vêm sem recomendação).
 */
export type Tarja = { id: string; pagina: number; caixa: Caixa; tipo: TipoDado | null; texto?: string; ativa: boolean; revisar?: boolean; recomendada?: boolean };

export type PalavraOcr = { texto: string; x0: number; y0: number; x1: number; y1: number };
export type LinhaOcr = { palavras: PalavraOcr[] };

export const ROTULO_DADO: Record<TipoDado, string> = { cpf: "CPF", rg: "RG", telefone: "Telefone", email: "E-mail", cpf_parcial: "CPF parcial", nome: "Nome", texto: "Texto" };

/** Dígitos verificadores do CPF (evita tarjar qualquer número de 11 dígitos). */
export function cpfValido(valor: string): boolean {
  const d = valor.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dig = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dig(9) === Number(d[9]) && dig(10) === Number(d[10]);
}

/** Trecho com cara de CPF: 11 posições (dígitos, letras que o OCR troca por dígito, ou máscara), com ou sem pontuação. */
const FORMA_CPF = /^[\dOolISB*•]{3}[.,\s]{0,2}[\dOolISB*•]{3}[.,\s]{0,2}[\dOolISB*•]{3}[-–.\s]{0,2}[\dOolISB*•]{2}(?![\dOolISB*•])/;

type Padrao = { tipo: TipoDado; re: RegExp; grupo?: number; valida?: (m: RegExpExecArray) => boolean; corta?: (alvo: string) => string };

const PADROES: Padrao[] = [
  // CPF formatado, tolerando espaço e vírgula no lugar de ponto (erros comuns do OCR). Só vale com os dígitos corretos.
  // Formatado com pontos e traço: sugere mesmo se o dígito verificador não bater (o OCR erra dígitos e o gestor confere);
  // tolera letras que o OCR troca por número (O, l, I, S, B).
  { tipo: "cpf", re: /(?<![\dOolISB])[\dOolISB]{3}\s?[.,]\s?[\dOolISB]{3}\s?[.,]\s?[\dOolISB]{3}\s?[-–]\s?[\dOolISB]{2}(?![\dOolISB])/g, valida: (m) => (m[0].match(/\d/g) ?? []).length >= 8 },
  { tipo: "cpf", re: /(?<!\d)\d{11}(?!\d)/g, valida: (m) => cpfValido(m[0]) },
  // RG depois do rótulo ("RG", "Identidade", "CI") e no formato MG-00.000.000.
  { tipo: "rg", re: /(?:\bR\.?\s?G\.?|IDENTIDADE|\bC\.?\s?I\.?)\s*(?:N[º°o.]?|:)?\s*((?:[A-Z]{2}[-\s]?)?[0-9][0-9.\-\sA-Za-z]{4,14}[0-9A-Za-z])/gi, grupo: 1, valida: (m) => /\d{5,}/.test((m[1] ?? "").replace(/\D/g, "")) },
  // Formato MG-00.000.000; aceita um último caractere mal lido pelo OCR (ex.: "67é" no lugar de "678").
  { tipo: "rg", re: /(?<![A-Za-z])MG[-\s]?\d{1,2}[.,]?\d{3}[.,]?\d{2}[0-9A-Za-zé]?(?!\d)/gi },
  { tipo: "telefone", re: /\(\s?\d{2}\s?\)\s?9?\d{4}\s?[-.\s]?\s?\d{4}(?!\d)/g },
  { tipo: "telefone", re: /(?<!\d)\d{2}\s9\d{4}\s?[-.\s]?\s?\d{4}(?!\d)/g },
  { tipo: "telefone", re: /(?<![\d.])9?\d{4}-\d{4}(?!\d)/g },
  // CPF depois do rótulo "CPF" / "CPF/CNPJ", mesmo escrito de outro jeito (sem pontuação, com espaços, com letras no lugar de números).
  // Só o trecho com cara de CPF (11 posições); CNPJ (14) não entra: dado de empresa é público.
  {
    tipo: "cpf",
    re: /\b(?:CPF\s*\/\s*CNPJ|CNPJ\s*\/\s*CPF|CPF)\b\s*(?:n[º°o.]?\s*)?[:\-–]?\s*([\dOolISB*•][\dOolISB*•.,\-–\s]{9,20})/gi,
    grupo: 1,
    corta: (a) => FORMA_CPF.exec(a)?.[0] ?? "",
    valida: (m) => FORMA_CPF.test(m[1] ?? "") && !/^[\dOolISB*•]{2}[.,\s]?[\dOolISB*•]{3}[.,\s]?[\dOolISB*•]{3}\s?[/\\]/.test(m[1] ?? ""),
  },
  { tipo: "email", re: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  // CPF mascarado (ex.: ***.456.789-** ou 123.456.***-**): a parte que sobra ainda identifica a pessoa; o gestor decide.
  { tipo: "cpf_parcial", re: /(?<![\d*•])[\d*•]{3}\s?[.,]?\s?[\d*•]{3}\s?[.,]?\s?[\d*•]{3}\s?[-–]?\s?[\d*•]{2}(?![\d*•])/g, valida: (m) => /[*•]/.test(m[0]) && (m[0].match(/\d/g) ?? []).length >= 3 },
  // Nome depois de um rótulo de pessoa (não pega presidente/prefeito: o nome de dirigente fica público).
  {
    tipo: "nome",
    re: /\b(?:nome(?:\s+completo)?|destinat[áa]rio|tomador|cliente|favorecido|consumidor|contribuinte|raz[ãa]o\s+social)\b\s*(?:\/\s*raz[ãa]o\s+social)?\s*[:\-–]?\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'.\s]{2,70})/gi,
    grupo: 1,
    corta: (a) => a.replace(/\s+(?:CPF|CNPJ|RG|Telefone|Fone|E-?mail|Endere[çc]o|Data|Inscri[çc][ãa]o)\b.*$/i, "").trim(),
    valida: (m) => {
      const ws = (m[1] ?? "").trim().split(/\s+/);
      return ws.filter((w) => w.replace(/\W/g, "").length >= 2).length >= 2 && /^\p{Lu}/u.test(ws[0] ?? "");
    },
  },
];

const FOLGA = 0.004; // margem em volta da palavra, em fração da página

function uniao(ps: PalavraOcr[], largura: number, altura: number): Caixa {
  const x0 = Math.min(...ps.map((p) => p.x0));
  const y0 = Math.min(...ps.map((p) => p.y0));
  const x1 = Math.max(...ps.map((p) => p.x1));
  const y1 = Math.max(...ps.map((p) => p.y1));
  const x = Math.max(0, x0 / largura - FOLGA);
  const y = Math.max(0, y0 / altura - FOLGA);
  return { x, y, w: Math.min(1 - x, (x1 - x0) / largura + 2 * FOLGA), h: Math.min(1 - y, (y1 - y0) / altura + 2 * FOLGA) };
}

/** Telefone e e-mail no rodapé costumam ser os da Secretaria (ficam à mostra): a sugestão vem desmarcada. */
export const LIMITE_RODAPE = 0.9;

/**
 * Procura CPF, RG, telefone e e-mail nas linhas lidas pelo OCR de UMA página. `largura` e `altura` são as da imagem
 * que o OCR leu (as palavras vêm em pixels dessa imagem).
 */
export function sugerirTarjas(pagina: number, linhas: LinhaOcr[], largura: number, altura: number): Tarja[] {
  const saida: Tarja[] = [];
  const vistos = new Set<string>();
  for (let k = 0; k < linhas.length; k++) {
    const linha = linhas[k];
    if (linha.palavras.length === 0) continue;
    const trechos: { ini: number; fim: number }[] = [];
    let texto = "";
    for (const p of linha.palavras) {
      texto += (texto ? " " : "") + p.texto;
      trechos.push({ ini: texto.length - p.texto.length, fim: texto.length });
    }
    const aceitas: { tipo: TipoDado; idx: number[] }[] = [];
    const registrar = (tipo: TipoDado, idx: number[], alvo: string) => {
      // Rótulo de formulário ("Número do documento", "Data de emissão"…) não é nome de pessoa.
      if (tipo === "nome" && alvo.split(/\s+/).some((w) => ROTULOS_DE_FORMULARIO.has(normalizar(soLetras(w))))) return;
      aceitas.push({ tipo, idx });
      const caixa = uniao(idx.map((i) => linha.palavras[i]), largura, altura);
      const chave = `${tipo}:${caixa.x.toFixed(3)}:${caixa.y.toFixed(3)}`;
      if (vistos.has(chave)) return;
      vistos.add(chave);
      const noRodape = caixa.y > LIMITE_RODAPE;
      const recomendada = !(noRodape && (tipo === "telefone" || tipo === "email"));
      saida.push({ id: `s-${pagina}-${saida.length}`, pagina, caixa, tipo, texto: alvo.trim(), ativa: recomendada, recomendada });
    };
    for (const padrao of PADROES) {
      padrao.re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = padrao.re.exec(texto))) {
        if (m[0].length === 0) padrao.re.lastIndex++;
        if (padrao.valida && !padrao.valida(m)) continue;
        const bruto = padrao.grupo ? m[padrao.grupo] : m[0];
        const alvo = bruto && padrao.corta ? padrao.corta(bruto) : bruto;
        if (!alvo) continue;
        if (padrao.tipo === "nome" && alvo.split(/\s+/).length < 2) continue;
        const ini = padrao.grupo ? m.index + m[0].indexOf(alvo) : m.index;
        const fim = ini + alvo.length;
        const idx = linha.palavras.map((_, i) => i).filter((i) => trechos[i].fim > ini && trechos[i].ini < fim);
        if (idx.length === 0) continue;
        // Um padrão mais largo já pegou estas palavras (ex.: "(32)" + "99999-1234" e depois só "99999-1234").
        if (aceitas.some((a) => a.tipo === padrao.tipo && idx.every((i) => a.idx.includes(i)))) continue;
        registrar(padrao.tipo, idx, alvo);
      }
    }
    // "CPF" sozinho na linha de cima e o número na linha de baixo (formulário em grade).
    if (k > 0 && rotuloCpfSozinho(linhas[k - 1])) {
      const m = FORMA_CPF.exec(texto);
      if (m) {
        const idx = linha.palavras.map((_, i) => i).filter((i) => trechos[i].ini < m[0].length);
        if (idx.length > 0 && !aceitas.some((a) => a.tipo === "cpf" && idx.every((i) => a.idx.includes(i)))) registrar("cpf", idx, m[0]);
      }
    }
    // Nome de pessoa mesmo sem rótulo: primeiro nome comum seguido de sobrenomes, ou o valor logo abaixo de um rótulo "Nome" sozinho na linha.
    const candidatos = nomesNaLinha(linha.palavras);
    if (k > 0 && rotuloSozinho(linhas[k - 1])) {
      const abaixo = corridaDeNome(linha.palavras, 0);
      if (abaixo) candidatos.push(abaixo);
    }
    for (const idx of candidatos) {
      if (aceitas.some((a) => a.tipo === "nome" && idx.some((i) => a.idx.includes(i)))) continue;
      registrar("nome", idx, idx.map((i) => linha.palavras[i].texto).join(" "));
    }
  }
  return saida;
}

const CONECTORES = new Set(["de", "da", "do", "dos", "das", "e"]);
const ehMaiuscula = (t: string) => /^[^\p{L}]*\p{Lu}/u.test(t);
const soLetras = (t: string) => t.replace(/[^\p{L}'-]/gu, "");

/** Palavras seguidas que parecem um nome (maiúscula inicial, com "de/da/do…" no meio), a partir de `desde`. Pelo menos duas. */
function corridaDeNome(palavras: PalavraOcr[], desde: number): number[] | null {
  const idx: number[] = [];
  for (let j = desde; j < palavras.length && idx.length < 6; j++) {
    const w = palavras[j].texto;
    const l = soLetras(w);
    if (idx.length > 0 && CONECTORES.has(l.toLowerCase())) idx.push(j);
    else if (ehMaiuscula(w) && l.length >= 2) idx.push(j);
    else break;
    if (/[,:;]$/.test(w)) break;
  }
  while (idx.length > 0 && CONECTORES.has(soLetras(palavras[idx[idx.length - 1]].texto).toLowerCase())) idx.pop();
  return idx.length >= 2 ? idx : null;
}

function nomesNaLinha(palavras: PalavraOcr[]): number[][] {
  const achados: number[][] = [];
  let i = 0;
  while (i < palavras.length) {
    const w = palavras[i].texto;
    if (ehMaiuscula(w) && PRIMEIROS_NOMES.has(normalizar(soLetras(w)))) {
      const corrida = corridaDeNome(palavras, i);
      if (corrida) {
        achados.push(corrida);
        i = corrida[corrida.length - 1] + 1;
        continue;
      }
    }
    i++;
  }
  return achados;
}

const ROTULOS_DE_FORMULARIO = new Set(
  "numero documento data valor total nota fiscal servico servicos endereco municipio estado bairro cep telefone email cpf cnpj inscricao razao social prefeitura municipal secretaria descricao discriminacao item itens quantidade unitario codigo natureza operacao emissao vencimento competencia nome identificacao obrigatorio campo informacoes assinatura aliquota imposto retencao".split(" ")
);
function rotuloCpfSozinho(linha: LinhaOcr): boolean {
  const t = linha.palavras.map((p) => p.texto).join(" ").replace(/[:\-–.]+/g, " ").replace(/\s+/g, " ").trim();
  return /^(?:cpf|cpf\s*\/\s*cnpj|cnpj\s*\/\s*cpf)$/i.test(t);
}

const ROTULOS_DE_NOME = /^(?:nome(?:\s+completo)?|raz[ãa]o\s+social|nome\s*\/\s*raz[ãa]o\s+social|destinat[áa]rio|tomador|cliente|favorecido|consumidor|contribuinte)$/i;
function rotuloSozinho(linha: LinhaOcr): boolean {
  const t = linha.palavras.map((p) => p.texto).join(" ").replace(/[:\-–.]+/g, " ").replace(/\s+/g, " ").trim();
  return ROTULOS_DE_NOME.test(t);
}

/** Primeiros nomes brasileiros comuns (sem acento, minúsculos). Serve só para PROPOR candidatos; o gestor decide cada um. */
const PRIMEIROS_NOMES = new Set(
  (
    "joao jose antonio francisco carlos paulo pedro lucas luiz luis marcos gabriel rafael daniel marcelo bruno eduardo felipe raimundo rodrigo manoel manuel nelson roberto fernando fabio leonardo gustavo guilherme anderson ricardo marcio jorge sergio alexandre andre adriano diego thiago tiago vinicius mateus matheus renato rogerio sebastiao geraldo wellington wilson edson ederson evandro claudio julio cesar henrique igor jonas luciano mauro mauricio miguel otavio ronaldo samuel sandro saulo valdir vitor victor washington willian william "
    + "alan alberto alessandro alex alexsandro altair amilton ari arlindo armando arthur artur augusto aurelio benedito bernardo caio celso cicero cleber cristiano damiao danilo davi david denis dirceu domingos edgar edilson edmilson elias emerson enzo erick fabricio fausto flavio frederico gilberto gilmar gilson giovani giovanni helio heitor hugo ivan jair jefferson jeferson joaquim jonathan josue juliano junior kleber leandro leonel lourival lucio luan magno marcus marlon mario martins moises murilo natanael neto nilson nilton odair odomar orlando oscar osvaldo patrick paulino pablo reinaldo renan ronan rubens rui salvador sidney silvio tadeu tarcisio telmo thales tulio valter vagner vanderlei vicente wagner wallace wander weverton yuri "
    + "maria ana francisca antonia adriana juliana marcia fernanda patricia aline sandra camila amanda bruna jessica leticia julia luciana vanessa mariana beatriz gabriela rita rosa rosangela simone tatiane daniela debora elaine eliane claudia cristina carla carolina celia denise edna elisabete fatima flavia helena ivone jaqueline joana josiane katia larissa laura lucia luzia marlene monica natalia neusa paula raquel regina renata silvia sonia solange suzana tereza teresa valeria vera viviane yara "
    + "aparecida alessandra angela angelica anita barbara bianca brenda carmen catarina cecilia cintia clara clarice cleide dalila dayane diana eduarda elisa eloisa emilia erica estela eunice evelyn fabiana fabiola francine geovana giovana gisele glaucia graca graziela heloisa ines irene isabel isabela isabella iracema ivana janaina jussara karina karen lais leandra leila lidia ligia liliane lorena luana lucimara ludmila luiza magda maiara marilda marina marisa marta michele milena miriam nadia nair nayara nilza nubia olga patricia pamela priscila rafaela rebeca roberta rosana rosemeire rosimeire samara sara selma sheila silmara sueli tais talita thais tania vilma vitoria wanda zilda zuleica rosalia "
  )
    .trim()
    .split(/\s+/)
);

/** Duas caixas cobrem praticamente a mesma área (a interseção é grande em relação à menor). */
export function sobrepoe(a: Caixa, b: Caixa): boolean {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return false;
  return (w * h) / Math.min(a.w * a.h, b.w * b.h) > 0.4;
}

/**
 * Junta sugestões novas às tarjas atuais SEM perder decisões: tudo o que o gestor já decidiu (aplicado, ignorado, ou desenhado à mão)
 * fica como está; as sugestões antigas ainda sem decisão são substituídas pelas novas; sugestão nova em cima de uma área já decidida
 * ou repetida é descartada. Um "Procurar de novo" nunca desfaz o que já foi conferido.
 */
export function mesclarSugestoes(atuais: Tarja[], novas: Tarja[]): Tarja[] {
  const mantidas = atuais.filter((t) => !t.revisar);
  const saida = [...mantidas];
  for (const n of novas) if (!saida.some((t) => t.pagina === n.pagina && sobrepoe(t.caixa, n.caixa))) saida.push(n);
  return saida;
}

/** Acrescenta sugestões às tarjas atuais sem tirar nada (nem as pendentes): descarta só a que cai em cima de uma área já marcada. */
export function acrescentarSugestoes(atuais: Tarja[], novas: Tarja[]): Tarja[] {
  const saida = [...atuais];
  for (const n of novas) if (!saida.some((t) => t.pagina === n.pagina && sobrepoe(t.caixa, n.caixa))) saida.push(n);
  return saida;
}

/** Caixa desenhada à mão a partir de dois cantos (em fração da página, em qualquer ordem). */
export function caixaDeDoisPontos(ax: number, ay: number, bx: number, by: number): Caixa {
  const c = (v: number) => Math.min(1, Math.max(0, v));
  const x0 = c(Math.min(ax, bx));
  const y0 = c(Math.min(ay, by));
  return { x: x0, y: y0, w: c(Math.max(ax, bx)) - x0, h: c(Math.max(ay, by)) - y0 };
}

/** Uma caixa minúscula (clique sem arrastar) não vira tarja. */
export function caixaUtil(c: Caixa): boolean {
  return c.w > 0.01 && c.h > 0.004;
}

export type PassoCompressao = { dpi: number; qualidade: number };

/** Do melhor ao menor: tenta-se cada passo até o PDF caber no limite de tamanho. */
export const PASSOS_COMPRESSAO: PassoCompressao[] = [
  { dpi: 150, qualidade: 0.75 },
  { dpi: 150, qualidade: 0.6 },
  { dpi: 130, qualidade: 0.55 },
  { dpi: 110, qualidade: 0.5 },
  { dpi: 96, qualidade: 0.45 },
  { dpi: 80, qualidade: 0.4 },
];

export const ALVO_BYTES = 3 * 1024 * 1024;

/** Quantas páginas já foram vistas inteiras: a publicação só libera depois de conferir todas. */
export function faltaConferir(totalPaginas: number, vistas: ReadonlySet<number>): number[] {
  const f: number[] = [];
  for (let p = 1; p <= totalPaginas; p++) if (!vistas.has(p)) f.push(p);
  return f;
}

const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}*]/gu, "");

/**
 * Procura um texto digitado pelo gestor (nome, número…) nas linhas lidas de UMA página, sem diferenciar maiúsculas, acentos nem
 * pontuação. Cada ocorrência vira uma sugestão para o gestor decidir. Uma palavra só (com 4+ letras) também casa dentro de outra.
 */
/** Duas palavras iguais a menos de UM erro de leitura (troca, falta ou sobra de uma letra), só para palavras de 5+ letras. */
function quase(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  if (a.length === b.length) {
    let dif = 0;
    for (let i = 0; i < a.length && dif < 2; i++) if (a[i] !== b[i]) dif++;
    return dif <= 1;
  }
  const [curta, longa] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < curta.length && curta[i] === longa[i]) i++;
  return curta.slice(i) === longa.slice(i + 1);
}

/** Chave para saber se duas sugestões são "a mesma coisa" (mesmo texto, sem diferenciar acento, caixa nem pontuação). */
export function chaveDoTexto(texto: string | undefined): string {
  return (texto ?? "").trim().split(/\s+/).map(normalizar).filter(Boolean).join(" ");
}

type LeituraLinhas = { linhas: LinhaOcr[]; largura: number; altura: number };

/**
 * Para cada coisa achada (nome, CPF, RG, telefone, e-mail…), procura as MESMAS ocorrências em todas as páginas e leituras
 * (tolerando um erro do OCR). Quem acha um acha todos: o que é idêntico recebe o mesmo tratamento. Nome com 3+ palavras também é
 * procurado só pelas duas primeiras ("Daniel Renault"), porque costuma aparecer abreviado.
 */
export function sugerirIdenticos(achadas: Tarja[], leituras: ReadonlyMap<number, LeituraLinhas[]>): Tarja[] {
  const termos = new Map<string, { texto: string; tipo: TipoDado }>();
  for (const t of achadas) {
    if (!t.texto || !t.tipo) continue;
    if (!termos.has(chaveDoTexto(t.texto))) termos.set(chaveDoTexto(t.texto), { texto: t.texto, tipo: t.tipo });
    const palavras = t.texto.trim().split(/\s+/);
    if (t.tipo === "nome" && palavras.length >= 3) {
      const curto = palavras.slice(0, 2).join(" ");
      if (!termos.has(chaveDoTexto(curto))) termos.set(chaveDoTexto(curto), { texto: curto, tipo: "nome" });
    }
  }
  const saida: Tarja[] = [];
  for (const { texto, tipo } of termos.values()) {
    for (const [n, ls] of leituras) {
      for (const l of ls) for (const b of buscarTexto(n, l.linhas, l.largura, l.altura, texto)) saida.push({ ...b, tipo, texto, recomendada: true });
    }
  }
  return saida;
}

let contadorBusca = 0;
export function buscarTexto(pagina: number, linhas: LinhaOcr[], largura: number, altura: number, termo: string): Tarja[] {
  const alvo = termo.trim().split(/\s+/).map(normalizar).filter(Boolean);
  if (alvo.length === 0) return [];
  const saida: Tarja[] = [];
  for (const linha of linhas) {
    const ps = linha.palavras.map((p) => normalizar(p.texto));
    for (let i = 0; i + alvo.length <= ps.length; i++) {
      const casa = alvo.every((t, j) => ps[i + j] === t || quase(ps[i + j], t) || (alvo.length === 1 && t.length >= 4 && ps[i + j].includes(t)));
      if (!casa) continue;
      saida.push({ id: `t-${pagina}-${++contadorBusca}`, pagina, caixa: uniao(linha.palavras.slice(i, i + alvo.length), largura, altura), tipo: "texto", texto: termo.trim(), ativa: false, recomendada: true });
    }
  }
  return saida;
}
