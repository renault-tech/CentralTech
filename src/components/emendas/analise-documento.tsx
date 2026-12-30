"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";

import { useDialogos } from "@/components/ui/dialogos";
import { enviarParaGoogle } from "@/lib/documentos/enviar-navegador";
import { ProgressoTopo } from "@/components/ui/progresso-topo";
import { aplicarAprendizado, chaveDeAprendizado, gravarMemoria, lerMemoria, registrarDecisao, type Memoria } from "@/lib/documentos/aprendizado-tarja";
import { criarOcr, type LeituraPagina } from "@/lib/documentos/ocr-cliente";
import { PreviaPdf } from "@/components/emendas/previa-pdf";
import { abrirPdf, gerarPdfTratado, renderizarPagina, type PdfAberto } from "@/lib/documentos/pdf-cliente";
import { ROTULO_DADO, acrescentarSugestoes, buscarTexto, caixaDeDoisPontos, chaveDoTexto, sugerirIdenticos, caixaUtil, faltaConferir, mesclarSugestoes, sugerirTarjas, type Caixa, type Tarja } from "@/lib/documentos/tarja";
import { decidirDocumentoEnviado } from "@/lib/emendas/actions-envio";
import { concluirPublicacao, iniciarPublicacao, publicarOriginal } from "@/lib/emendas/actions-publicacao";
import { CLASSE_BOTAO } from "@/components/modulo/ui";
import { qtd } from "@/lib/plural";

const BOTAO = CLASSE_BOTAO;
const BOTAO_2 = "inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-1 text-sm text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50";
const BOTAO_NAV = "inline-flex min-h-8 items-center justify-center rounded-md border border-slate-300 bg-white px-2.5 py-0.5 text-xs text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50";
const DPI_TELA = 110;
const DPI_OCR = 250;

type Props = {
  envioId: string;
  rotuloTipo: string;
  emendaNumero: number;
  /** Extrato já saiu no jornal oficial: não leva tarja, mas a publicação é uma ação explícita do gestor. */
  extrato: boolean;
  /** Nome do arquivo que está sendo tratado (o enviado pela secretaria). */
  nomeArquivo: string;
  /** Documentos públicos do mesmo tipo que a emenda já tem (id e nome do arquivo). */
  existentes: { id: string; titulo: string }[];
  podeSubstituir: boolean;
  voltarHref: string;
};

function mb(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}

/**
 * Tratamento de um documento enviado pela secretaria: o gestor confere todas as páginas, a plataforma sugere as tarjas
 * (CPF, RG, telefone e e-mail, por OCR no próprio navegador) e a pessoa ajusta. A tarja é gravada nos pixels, então o PDF
 * publicado não guarda o texto escondido. O arquivo nunca passa pelo servidor da plataforma: vai do navegador ao Drive.
 */
export function AnaliseDocumento({ envioId, rotuloTipo, emendaNumero, extrato, nomeArquivo, existentes, podeSubstituir, voltarHref }: Props) {
  const { confirmar, avisar, pedirTexto } = useDialogos();
  const roteador = useRouter();
  const [original, definirOriginal] = React.useState<Uint8Array | null>(null);
  const [pdf, definirPdf] = React.useState<PdfAberto | null>(null);
  const [erro, definirErro] = React.useState<string | null>(null);
  const [pagina, definirPagina] = React.useState(1);
  const [vistas, definirVistas] = React.useState<ReadonlySet<number>>(new Set());
  const [tarjas, definirTarjas] = React.useState<Tarja[]>([]);
  const [ocrAndamento, definirOcrAndamento] = React.useState<string | null>(null);
  const [ocrFeito, definirOcrFeito] = React.useState(false);
  const [ocrPct, definirOcrPct] = React.useState<number | undefined>(undefined);
  const [leituras, definirLeituras] = React.useState<ReadonlyMap<number, LeituraPagina[]>>(new Map());
  const [termo, definirTermo] = React.useState("");
  const [semDadosPessoais, definirSemDadosPessoais] = React.useState(false);
  const substituirIds: ReadonlySet<string> = new Set<string>();
  const [trabalhando, definirTrabalhando] = React.useState<string | null>(null);
  const [final, definirFinal] = React.useState<{ bytes: Uint8Array; url: string; aviso: string | null; tratado: boolean } | null>(null);
  const [publicado, definirPublicado] = React.useState<string | null>(null);
  const [previaAberta, definirPrevia] = React.useState(false);
  const [rascunho, definirRascunho] = React.useState<{ ax: number; ay: number; bx: number; by: number } | null>(null);
  const [aguarde, definirAguarde] = React.useState(false);
  const secao = React.useRef<HTMLElement>(null);
  const memoria = React.useRef<Memoria | null>(null);
  const primeiraPagina = React.useRef(false);
  const quadro = React.useRef<HTMLDivElement>(null);
  const sobreposicao = React.useRef<HTMLDivElement>(null);

  // Ao entrar, o topo do documento aparece (e não o rodapé, onde o navegador às vezes restaura a rolagem).
  React.useEffect(() => {
    const anterior = "scrollRestoration" in history ? history.scrollRestoration : null;
    if (anterior) history.scrollRestoration = "manual";
    irAoTopo();
    return () => {
      if (anterior) history.scrollRestoration = anterior;
    };
  }, []);

  // 1) Baixa o original (por rota do app, com a permissão do gestor) e abre no leitor de PDF.
  React.useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        const r = await fetch(`/api/documentos/arquivo/${envioId}`, { cache: "no-store" });
        if (!r.ok) throw new Error(r.status === 409 ? "O arquivo está na conta anterior do Drive. Importe o backup em Configurações → Documentos." : "Não foi possível baixar o original.");
        const bytes = new Uint8Array(await r.arrayBuffer());
        const aberto = await abrirPdf(bytes);
        if (cancelado) return;
        definirOriginal(bytes);
        definirPdf(aberto);
      } catch (e) {
        if (!cancelado) definirErro(e instanceof Error ? e.message : "Não foi possível abrir o PDF.");
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [envioId]);

  // 2) Desenha a página atual e a marca como vista.
  React.useEffect(() => {
    if (!pdf || !quadro.current) return;
    let cancelado = false;
    const alvo = quadro.current;
    (async () => {
      const canvas = await renderizarPagina(pdf.doc, pagina, DPI_TELA);
      if (cancelado) return;
      canvas.style.width = "100%";
      canvas.style.height = "auto";
      canvas.style.display = "block";
      alvo.replaceChildren(canvas);
      if (!primeiraPagina.current) {
        primeiraPagina.current = true;
        irAoTopo();
      }
      definirVistas((v) => (v.has(pagina) ? v : new Set(v).add(pagina)));
    })().catch(() => !cancelado && definirErro("Não foi possível desenhar a página."));
    return () => {
      cancelado = true;
    };
  }, [pdf, pagina]);

  // Alterou as tarjas: o PDF final gerado antes não vale mais.
  const apagarFinal = React.useCallback(() => {
    definirFinal((f) => {
      if (f) URL.revokeObjectURL(f.url);
      return null;
    });
  }, []);

  const alterarTarjas = (proximo: (t: Tarja[]) => Tarja[]) => {
    definirTarjas(proximo);
    apagarFinal();
  };

  /** Lê todas as páginas (OCR no navegador) e guarda o resultado; devolve null se o leitor não carregou. */
  async function lerPaginas(): Promise<ReadonlyMap<number, LeituraPagina[]> | null> {
    if (!pdf) return null;
    if (leituras.size === pdf.paginas) return leituras;
    const ocr = await criarOcr().catch(() => null);
    if (!ocr) {
      await avisar({ titulo: "Dificuldade para ler o PDF", mensagem: "Não foi possível carregar o leitor de texto. Desenhe as tarjas à mão, conferindo página por página.", tom: "erro" });
      return null;
    }
    try {
      const lidas = new Map<number, LeituraPagina[]>();
      for (let n = 1; n <= pdf.paginas; n++) {
        definirOcrAndamento(`Lendo a página ${n} de ${pdf.paginas}…`);
        definirOcrPct(((n - 1) / pdf.paginas) * 100);
        const canvas = await renderizarPagina(pdf.doc, n, DPI_OCR);
        // Duas leituras: a normal e a de texto solto (formulários em grade e tabelas, onde a normal perde campos).
        const normal = await ocr.lerPagina(canvas, "auto");
        definirOcrPct(((n - 0.5) / pdf.paginas) * 100);
        const esparsa = await ocr.lerPagina(canvas, "esparso");
        lidas.set(n, [normal, esparsa]);
        definirOcrPct((n / pdf.paginas) * 100);
        canvas.width = 0;
        canvas.height = 0;
      }
      definirLeituras(lidas);
      // Página com quase nenhuma palavra lida = imagem ruim, torta ou escura: a conferência manual é obrigatória nelas.
      const fracas = [...lidas.entries()].filter(([, ls]) => ls.every((l) => l.linhas.reduce((s, x) => s + x.palavras.length, 0) < 5)).map(([n]) => n);
      if (fracas.length > 0) {
        await avisar({
          titulo: "Dificuldade para ler o PDF",
          mensagem: `Quase não consegui ler o texto ${fracas.length === 1 ? `da página ${fracas[0]}` : `das páginas ${fracas.join(", ")}`} (imagem fraca, torta ou escura). Os dados pessoais dessas páginas podem não ter sido sugeridos: confira-as com atenção e desenhe as tarjas à mão.`,
          tom: "erro",
        });
      }
      return lidas;
    } catch (e) {
      console.error("[analise:ocr]", e);
      await avisar({ titulo: "A leitura automática falhou", mensagem: "Desenhe as tarjas à mão, página a página.", tom: "erro" });
      return null;
    } finally {
      definirOcrAndamento(null);
      definirOcrPct(undefined);
      definirAguarde(false);
      await ocr.encerrar();
    }
  }

  // As sugestões entram TRANSPARENTES (sem decisão): o gestor confere cada uma com ✓ (tarjar) ou ✗ (ignorar).
  const comoSugestao = (t: Tarja): Tarja => ({ ...t, ativa: false, revisar: true });

  // A plataforma aprende com o que o gestor decide: o mesmo texto decidido mais de uma vez no mesmo sentido entra já decidido.
  const memoriaAtual = () => (memoria.current ??= lerMemoria());
  const aprender = (itens: Tarja[], tarjou: (t: Tarja) => boolean) => {
    const vistas = new Set<string>();
    let m = memoriaAtual();
    for (const t of itens) {
      const k = chaveDeAprendizado(t);
      if (!k || vistas.has(k)) continue;
      vistas.add(k);
      m = registrarDecisao(m, k, tarjou(t));
    }
    memoria.current = m;
    gravarMemoria(m);
  };

  async function procurarDados() {
    const lidas = await lerPaginas();
    if (!lidas) return;
    const base = acrescentarSugestoes([], [...lidas.entries()].flatMap(([n, ls]) => ls.flatMap((l) => sugerirTarjas(n, l.linhas, l.largura, l.altura))));
    // Quem acha um acha todos: as ocorrências idênticas (outras linhas e páginas) entram juntas.
    const achadas = aplicarAprendizado(memoriaAtual(), acrescentarSugestoes(base, sugerirIdenticos(base, lidas)).map(comoSugestao));
    // Não desfaz o que já foi decidido: só troca as sugestões ainda sem decisão.
    alterarTarjas((atuais) => mesclarSugestoes(atuais, achadas));
    definirOcrFeito(true);
  }

  async function procurarTexto() {
    const alvo = termo.trim();
    if (!alvo) return;
    const lidas = await lerPaginas();
    if (!lidas) return;
    const achadas = acrescentarSugestoes([], [...lidas.entries()].flatMap(([n, ls]) => ls.flatMap((l) => buscarTexto(n, l.linhas, l.largura, l.altura, alvo)))).map(comoSugestao);
    if (acrescentarSugestoes(tarjas, achadas).length === tarjas.length) {
      await avisar({ titulo: "Nada encontrado", mensagem: achadas.length > 0 ? `“${alvo}” já está marcado.` : `Não encontrei “${alvo}” no texto lido. Se o documento é uma foto ou está pouco nítido, desenhe a tarja à mão.` });
      return;
    }
    alterarTarjas((atuais) => acrescentarSugestoes(atuais, achadas));
    definirTermo("");
  }

  const decidir = (id: string, tarjar: boolean) => {
    const alvo = tarjas.find((t) => t.id === id);
    const chave = chaveDoTexto(alvo?.texto);
    if (alvo) aprender([alvo], () => tarjar);
    alterarTarjas((l) => {
      // O que é idêntico vale da mesma forma: a mesma decisão vai para as outras sugestões iguais ainda pendentes.
      const igual = (t: Tarja) => t.id === id || (t.revisar && chave !== "" && chaveDoTexto(t.texto) === chave);
      let r = l.map((t) => (igual(t) ? { ...t, ativa: tarjar, revisar: false } : t));
      // Ao tarjar, ocorrências iguais que o leitor ainda não tinha achado também entram já tarjadas.
      if (tarjar && alvo?.texto && alvo.tipo && leituras.size > 0) r = acrescentarSugestoes(r, sugerirIdenticos([alvo], leituras).map((t) => ({ ...t, ativa: true, revisar: false })));
      return r;
    });
  };
  const decidirTodas = (modo: "recomendadas" | "ignorar") => {
    aprender(tarjas.filter((t) => t.revisar), (t) => modo === "recomendadas" && t.recomendada !== false);
    alterarTarjas((l) => l.map((t) => (t.revisar ? { ...t, ativa: modo === "recomendadas" ? t.recomendada !== false : false, revisar: false } : t)));
  };

  // Ao abrir o documento a busca já roda em todas as páginas (uma vez); o botão serve para repetir.
  const buscaAutomatica = React.useRef(false);
  React.useEffect(() => {
    if (!pdf || buscaAutomatica.current) return;
    buscaAutomatica.current = true;
    void procurarDados();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pdf]);

  // Desenho de tarja à mão: arrastar sobre a página.
  const ponto = (e: React.PointerEvent) => {
    const r = sobreposicao.current?.getBoundingClientRect();
    if (!r || r.width === 0 || r.height === 0) return null;
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const comecar = (e: React.PointerEvent) => {
    const p = ponto(e);
    if (!p) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    definirRascunho({ ax: p.x, ay: p.y, bx: p.x, by: p.y });
  };
  const mover = (e: React.PointerEvent) => {
    const p = ponto(e);
    if (p && rascunho) definirRascunho({ ...rascunho, bx: p.x, by: p.y });
  };
  const soltar = () => {
    if (!rascunho) return;
    const caixa = caixaDeDoisPontos(rascunho.ax, rascunho.ay, rascunho.bx, rascunho.by);
    definirRascunho(null);
    if (caixaUtil(caixa)) alterarTarjas((t) => [...t, { id: `m-${Date.now()}-${t.length}`, pagina, caixa, tipo: null, ativa: true }]);
  };

  /** Pelos botões de baixo: só troca a página (a tela não rola; o botão fica onde está). */
  const irParaPagina = (n: number) => {
    definirPagina(n);
  };

  const ativas = tarjas.filter((t) => t.ativa);
  const aprendidas = tarjas.filter((t) => t.aprendida).length;
  const semDecisao = tarjas.filter((t) => t.revisar).length;
  const naPagina = tarjas.filter((t) => t.pagina === pagina);
  const faltam = pdf ? faltaConferir(pdf.paginas, vistas) : [];
  const caixaRascunho: Caixa | null = rascunho ? caixaDeDoisPontos(rascunho.ax, rascunho.ay, rascunho.bx, rascunho.by) : null;
  const semTarja = ativas.length === 0;
  // Sem tarja, só avança com a confirmação de que o documento não tem dado pessoal (o extrato é o caso comum).
  const confirmadoSemTarja = semDadosPessoais;
  const podeGerar = Boolean(pdf && original) && faltam.length === 0 && semDecisao === 0 && (!semTarja || confirmadoSemTarja) && !trabalhando;

  /** Monta o que será publicado: o original (sem tarja) ou o PDF tratado (com tarja). Não abre nada na tela. */
  async function montarFinal(): Promise<{ bytes: Uint8Array; aviso: string | null; tratado: boolean }> {
    if (!pdf || !original) throw new Error("O documento ainda não foi aberto.");
    // Sem tarja o próprio arquivo enviado é o documento público: nada é regravado (e o texto continua pesquisável).
    if (semTarja) return { bytes: original, aviso: null, tratado: false };
    const r = await gerarPdfTratado(pdf, tarjas, { aoProgresso: definirTrabalhando });
    return { bytes: r.bytes, aviso: r.acimaDoAlvo ? `O PDF ficou com ${mb(r.tamanho)}, acima de 3 MB, mesmo na menor qualidade.` : null, tratado: true };
  }

  async function gerar() {
    if (!pdf || !original) return;
    definirTrabalhando(semTarja ? "Preparando…" : "Gerando o PDF…");
    try {
      const f = await montarFinal();
      apagarFinal();
      const url = URL.createObjectURL(new Blob([f.bytes as BlobPart], { type: "application/pdf" }));
      definirFinal({ ...f, url });
      // A prévia abre aqui mesmo, só depois de pronta (nada de aba em branco esperando a geração).
      definirPrevia(true);
    } catch (e) {
      console.error("[analise:gerar]", e);
      await avisar({ titulo: "Não foi possível gerar o PDF", mensagem: e instanceof Error ? e.message : "Tente de novo.", tom: "erro" });
    } finally {
      definirTrabalhando(null);
    }
  }

  /** Devolve o envio a quem mandou, com o motivo, sem voltar à tela de aprovações. */
  async function devolver() {
    const motivo = await pedirTexto({ titulo: "Devolver o documento", mensagem: "Diga o que precisa ser corrigido. Quem enviou recebe o aviso com este texto.", rotuloConfirmar: "Devolver", minimo: 5, multilinha: true });
    if (!motivo) return;
    definirTrabalhando("Devolvendo…");
    try {
      const r = await decidirDocumentoEnviado({ id: envioId, decisao: "devolver", motivo });
      if (!r.sucesso) {
        await avisar({ titulo: "Não foi possível devolver", mensagem: r.erro, tom: "erro" });
        return;
      }
      roteador.push(voltarHref);
    } finally {
      definirTrabalhando(null);
    }
  }

  /** Texto que o OCR leu (todas as páginas), enviado só para atualizar o cadastro quando o PDF é digitalizado. */
  function textoDaLeitura(): string | undefined {
    if (leituras.size === 0) return undefined;
    const partes: string[] = [];
    for (const [, lidas] of [...leituras.entries()].sort((a, b) => a[0] - b[0])) {
      // A primeira leitura de cada página é a normal; a de texto solto repete o conteúdo e só atrapalharia a leitura do cadastro.
      for (const l of lidas.slice(0, 1).flatMap((x) => x.linhas)) partes.push(l.palavras.map((w) => w.texto).join(" "));
    }
    const t = partes.join("\n");
    return t.length > 190_000 ? t.slice(0, 190_000) : t;
  }

  /** Publica com o PDF já conferido (`final`) ou, sem conferir, gera na hora a partir das tarjas atuais. */
  async function publicar() {
    if (!pdf || !original) return;
    definirPrevia(false);
    const tratado = final ? final.tratado : !semTarja;
    const ok = await confirmar({
      titulo: final ? "Publicar este documento?" : "Publicar sem conferir o PDF final?",
      mensagem: (
        <>
          O {rotuloTipo.toLowerCase()} da emenda nº {emendaNumero}, a partir do arquivo “{nomeArquivo}”, ficará disponível no portal da transparência, {tratado ? `com ${qtd(ativas.length, "tarja aplicada", "tarjas aplicadas")}` : "sem nenhuma tarja"}. {tratado ? "O original continua guardado em Originais, sem acesso público." : "Como não há tarja, o próprio arquivo enviado será o documento público (não é gravada outra cópia)."}
          {existentes.length > 0 && <> O documento vigente anterior passa para o histórico da etapa (continua guardado, riscado).</>}
        </>
      ),
      rotuloConfirmar: "Publicar",
    });
    if (!ok) return;
    definirTrabalhando(tratado ? "Gerando o PDF…" : "Publicando…");
    try {
      if (!tratado) {
        // Sem tarja: nada é enviado de novo; o arquivo original passa a ser o documento público.
        const r = await publicarOriginal({ envioId, semTarjaConfirmado: true, substituirIds: [...substituirIds], textoLido: textoDaLeitura() });
        if (!r.sucesso) throw new Error(r.erro);
        definirPublicado(r.aviso ?? "Documento publicado.");
        return;
      }
      const f = final ?? (await montarFinal());
      definirTrabalhando("Enviando ao Drive…");
      const inicio = await iniciarPublicacao({ envioId, tamanho: f.bytes.length });
      if (!inicio.sucesso) throw new Error(inicio.erro);
      const driveFileId = await enviarParaGoogle(inicio.urlEnvio, new Blob([f.bytes as BlobPart], { type: "application/pdf" }), (pct) => definirTrabalhando(`Enviando ao Drive… ${pct}%`));
      const fim = await concluirPublicacao({ envioId, driveFileId, nome: inicio.nome, tarjas: ativas.length, semTarjaConfirmado: semDadosPessoais, substituirIds: [...substituirIds], textoLido: textoDaLeitura() });
      if (!fim.sucesso) throw new Error(fim.erro);
      definirPublicado(`${fim.aviso ?? "Documento publicado."}${f.aviso ? ` ${f.aviso}` : ""}`);
    } catch (e) {
      await avisar({ titulo: "Não foi possível publicar", mensagem: e instanceof Error ? e.message : "Tente de novo.", tom: "erro" });
    } finally {
      definirTrabalhando(null);
    }
  }

  if (publicado) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900" role="status">
        <p className="font-medium">{publicado}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={voltarHref} className={BOTAO}>
            Voltar às aprovações
          </Link>
        </div>
      </div>
    );
  }
  if (erro) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800" role="alert">
        <p>{erro}</p>
        <Link href={voltarHref} className={`${BOTAO_2} mt-3`}>
          Voltar
        </Link>
      </div>
    );
  }
  if (!pdf) return <p className="text-sm text-slate-600">Abrindo o documento…</p>;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
      {trabalhando && !ocrAndamento && <ProgressoTopo rotulo={trabalhando} />}
      <section ref={secao} aria-label="Páginas do documento" className="relative min-w-0 scroll-mt-24">
        {/* Enquanto o texto das páginas está sendo lido, o documento fica travado: qualquer toque avisa para aguardar. */}
        {ocrAndamento && <div className="absolute inset-0 z-20 cursor-wait" aria-hidden onPointerDown={() => definirAguarde(true)} />}
        <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
          <button type="button" className={BOTAO_NAV} disabled={pagina <= 1 || Boolean(ocrAndamento)} onClick={() => definirPagina((p) => p - 1)}>
            ← Anterior
          </button>
          <span className="text-xs tabular-nums text-slate-700">
            Página {pagina} de {pdf.paginas}
          </span>
          <button type="button" className={BOTAO_NAV} disabled={pagina >= pdf.paginas || Boolean(ocrAndamento)} onClick={() => definirPagina((p) => p + 1)}>
            Próxima →
          </button>
          <span className={`basis-full text-center text-xs ${faltam.length === 0 ? "text-emerald-700" : "text-amber-700"}`}>{faltam.length === 0 ? "Todas as páginas conferidas" : `Falta ver: ${faltam.join(", ")}`}</span>
        </div>
        <div className="relative mx-auto w-full max-w-3xl overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm">
          <div ref={quadro} />
          <div ref={sobreposicao} className="absolute inset-0 cursor-crosshair touch-none" onPointerDown={comecar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={() => definirRascunho(null)}>
            {naPagina.map((t) => (
              <div
                key={t.id}
                className={t.ativa ? "absolute bg-black/90" : t.revisar ? "absolute border-2 border-amber-500 bg-amber-300/25" : "absolute border border-dashed border-slate-400 bg-slate-300/10"}
                style={{ left: `${t.caixa.x * 100}%`, top: `${t.caixa.y * 100}%`, width: `${t.caixa.w * 100}%`, height: `${t.caixa.h * 100}%` }}
              >
                {t.revisar && (
                  <span className={`absolute right-0 flex gap-1 ${t.caixa.y > 0.05 ? "bottom-full mb-0.5" : "top-full mt-0.5"}`} onPointerDown={(e) => e.stopPropagation()}>
                    <button type="button" title={`Tarjar ${t.tipo ? ROTULO_DADO[t.tipo].toLowerCase() : "esta área"}`} aria-label="Tarjar" className="grid h-6 w-6 place-items-center rounded-full bg-emerald-600 text-sm font-bold leading-none text-white shadow hover:bg-emerald-700" onClick={() => decidir(t.id, true)}>
                      ✓
                    </button>
                    <button type="button" title="Não tarjar" aria-label="Não tarjar" className="grid h-6 w-6 place-items-center rounded-full bg-red-600 text-sm font-bold leading-none text-white shadow hover:bg-red-700" onClick={() => decidir(t.id, false)}>
                      ✕
                    </button>
                  </span>
                )}
              </div>
            ))}
            {caixaRascunho && <div className="absolute border-2 border-[#6B4FBB] bg-[#6B4FBB]/20" style={{ left: `${caixaRascunho.x * 100}%`, top: `${caixaRascunho.y * 100}%`, width: `${caixaRascunho.w * 100}%`, height: `${caixaRascunho.h * 100}%` }} />}
          </div>
        </div>
        <div className="mt-2 flex items-center justify-center gap-2">
          <button type="button" className={BOTAO_NAV} disabled={pagina <= 1 || Boolean(ocrAndamento)} onClick={() => irParaPagina(pagina - 1)} aria-label="Página anterior">
            ‹ Anterior
          </button>
          <span className="text-xs tabular-nums text-slate-600">
            {pagina} / {pdf.paginas}
          </span>
          <button type="button" className={BOTAO_NAV} disabled={pagina >= pdf.paginas || Boolean(ocrAndamento)} onClick={() => irParaPagina(pagina + 1)} aria-label="Próxima página">
            Próxima ›
          </button>
        </div>
        <p className="mt-2 text-center text-xs text-slate-500">Arraste sobre a página para desenhar uma tarja. Caixa amarela com ✓ ✕ = sugestão para você decidir; preta = será aplicada; cinza tracejada = ignorada.</p>
      </section>

      <aside className="flex flex-col gap-3" aria-label="Tarjas e publicação">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          {ocrAndamento ? (
            <BarraDeLeitura rotulo={ocrAndamento} pct={ocrPct ?? 0} />
          ) : (
            <button type="button" className={`${BOTAO} w-full`} disabled={Boolean(trabalhando)} onClick={procurarDados}>
              {ocrFeito ? "Procurar de novo" : "Procurar dados pessoais"}
            </button>
          )}
          <form
            className="mt-2 flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              void procurarTexto();
            }}
          >
            <input value={termo} onChange={(e) => definirTermo(e.target.value)} placeholder="Tarjar este texto (ex.: um nome)" className="h-9 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-800" aria-label="Texto a procurar para tarjar" />
            <button type="submit" className={BOTAO_2} disabled={!termo.trim() || Boolean(ocrAndamento) || Boolean(trabalhando)}>
              Procurar
            </button>
          </form>
          <p className="mt-1.5 text-xs text-slate-500">{extrato ? "Extrato do jornal oficial normalmente não leva tarja. " : ""}Ao abrir, já procura em todas as páginas: CPF (inclusive parcial), RG, telefone e e-mail. Nomes não precisam de tarja. O que você decide repetidamente a plataforma aprende. A leitura roda neste computador; o documento não sai dele até a publicação.</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-sm font-medium text-cataguases-marinho">
            Tarjas desta página ({naPagina.length}) · aplicadas no total: {ativas.length}
          </p>
          {aprendidas > 0 && <p className="mt-1.5 rounded-md bg-sky-50 px-2 py-1 text-xs text-sky-900">{qtd(aprendidas, "achado já decidido", "achados já decididos")} pelo que você decidiu em outros documentos (marcados como “aprendido”). Confira e corrija se precisar.</p>}
          {semDecisao > 0 && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-900" role="status">
              <span className="font-medium">{qtd(semDecisao, "sugestão", "sugestões")} sem decisão.</span>
              <button type="button" className="font-medium text-[#5B3FA8] hover:underline" onClick={() => decidirTodas("recomendadas")}>
                Tarjar as recomendadas
              </button>
              <button type="button" className="text-slate-600 hover:underline" onClick={() => decidirTodas("ignorar")}>
                Ignorar todas
              </button>
            </div>
          )}
          {naPagina.length === 0 ? (
            <p className="mt-1 text-xs text-slate-500">Nenhuma nesta página.</p>
          ) : (
            <ul className="mt-1.5 flex flex-col gap-1">
              {naPagina.map((t) => (
                <li key={t.id} className="flex items-center gap-2 text-xs">
                  {t.revisar ? (
                    <>
                      <span className="min-w-0 flex-1 truncate" title={t.texto}>{t.tipo ? `${ROTULO_DADO[t.tipo]}${t.texto ? `: ${t.texto}` : ""}` : "Tarja manual"}</span>
                      <button type="button" aria-label="Tarjar" title="Tarjar" className="grid h-6 w-6 place-items-center rounded-full bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700" onClick={() => decidir(t.id, true)}>✓</button>
                      <button type="button" aria-label="Não tarjar" title="Não tarjar" className="grid h-6 w-6 place-items-center rounded-full bg-red-600 text-sm font-bold text-white hover:bg-red-700" onClick={() => decidir(t.id, false)}>✕</button>
                    </>
                  ) : (
                    <label className="flex min-w-0 flex-1 items-center gap-1.5">
                      <input type="checkbox" checked={t.ativa} onChange={(e) => { aprender([t], () => e.target.checked); alterarTarjas((l) => l.map((x) => (x.id === t.id ? { ...x, ativa: e.target.checked, aprendida: undefined } : x))); }} />
                      <span className="truncate" title={t.texto}>{t.tipo ? `${ROTULO_DADO[t.tipo]}${t.texto ? `: ${t.texto}` : ""}` : "Tarja manual"}</span>
                      {t.aprendida && <span className="shrink-0 rounded bg-sky-50 px-1 text-[0.75rem] text-sky-800" title="A plataforma decidiu pelo que você já decidiu antes. Desmarque ou marque para corrigir.">aprendido</span>}
                    </label>
                  )}
                  <button type="button" className="text-slate-500 hover:text-red-700 hover:underline" onClick={() => { if (t.ativa) aprender([t], () => false); alterarTarjas((l) => l.filter((x) => x.id !== t.id)); }}>
                    Remover
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {semTarja && semDecisao === 0 && (
          <label className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <input type="checkbox" className="mt-0.5" checked={semDadosPessoais} onChange={(e) => { definirSemDadosPessoais(e.target.checked); apagarFinal(); }} />
            <span>{extrato ? "Conferi: este extrato não tem dado pessoal e será publicado sem tarja." : "Conferi todas as páginas: o documento não tem CPF, RG, telefone, e-mail nem endereço de pessoa física e será publicado sem tarja."}</span>
          </label>
        )}

        {existentes.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs">
            <p className="font-medium text-cataguases-marinho">Já publicado nesta emenda ({existentes.length}) · passa para o histórico</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {existentes.map((d) => (
                <li key={d.id}>
                  <span className="break-words text-slate-700">{d.titulo}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1.5 text-slate-500">{podeSubstituir ? "Os marcados perdem o vínculo com a emenda; o arquivo antigo continua no Drive." : "O novo será somado a eles. O administrador da Central pode remover o antigo."}</p>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <button type="button" className={`${BOTAO_2} w-full`} disabled={!podeGerar} onClick={gerar}>
            {trabalhando && !final ? trabalhando : final ? "Gerar de novo e conferir" : semTarja ? "Conferir o documento" : "Gerar PDF e conferir"}
          </button>
          {final && (
            <div className="mt-2 flex flex-col gap-1.5">
              <p className="text-xs text-slate-600">
                {final.tratado ? "PDF tratado" : "Arquivo original (sem alteração)"}: {mb(final.bytes.length)}.
              </p>
              {final.aviso && <p className="rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-900">{final.aviso}</p>}
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
                <button type="button" className="font-medium text-[#5B3FA8] hover:underline" onClick={() => definirPrevia(true)}>
                  Ver a prévia
                </button>
                <a href={final.url} target="_blank" rel="noopener noreferrer" className="font-medium text-[#5B3FA8] hover:underline">
                  Abrir em outra aba
                </a>
              </div>
            </div>
          )}
          <button type="button" className={`${BOTAO} mt-3 w-full`} disabled={!podeGerar} onClick={publicar}>
            {trabalhando ?? (final ? "Publicar" : "Publicar sem conferir o PDF")}
          </button>
          {faltam.length > 0 && <p className="mt-1.5 text-xs text-amber-700">Veja todas as páginas antes de publicar.</p>}
          {semDecisao > 0 && <p className="mt-1.5 text-xs text-amber-700">Decida as {qtd(semDecisao, "sugestão pendente", "sugestões pendentes")} (✓ ou ✕) antes de publicar.</p>}
          <button type="button" className={`${BOTAO_2} mt-3 w-full`} disabled={Boolean(trabalhando)} onClick={devolver}>
            Devolver a quem enviou
          </button>
        </div>
      </aside>
      {aguarde && ocrAndamento && <ModalAguarde rotulo={ocrAndamento} pct={ocrPct ?? 0} aoFechar={() => definirAguarde(false)} />}
      {previaAberta && final && <PreviaPdf bytes={final.bytes} titulo={`Prévia do que será publicado · ${rotuloTipo} · emenda nº ${emendaNumero}`} urlOutraAba={final.url} ocupado={Boolean(trabalhando)} aoFechar={() => definirPrevia(false)} aoPublicar={() => void publicar()} />}
    </div>
  );
}

function irAoTopo() {
  window.scrollTo({ top: 0, left: 0 });
  document.querySelector("main")?.scrollTo?.({ top: 0, left: 0 });
}

/** Barra de andamento da leitura do documento (substitui o botão enquanto as páginas são lidas). */
function BarraDeLeitura({ rotulo, pct }: { rotulo: string; pct: number }) {
  const valor = Math.max(0, Math.min(100, Math.round(pct)));
  return (
    <div role="status" aria-live="polite">
      <div className="flex items-baseline justify-between gap-2 text-sm font-medium text-cataguases-marinho">
        <span className="min-w-0 truncate">{rotulo}</span>
        <span className="tabular-nums text-slate-600">{valor}%</span>
      </div>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={valor} aria-label={rotulo}>
        <div className="h-full rounded-full bg-[#6B4FBB] transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{ width: `${valor}%` }} />
      </div>
    </div>
  );
}

/** Aviso quando a pessoa mexe no documento enquanto ele ainda está sendo lido. Some sozinho quando a leitura termina. */
function ModalAguarde({ rotulo, pct, aoFechar }: { rotulo: string; pct: number; aoFechar: () => void }) {
  return createPortal(
    <div className="fixed inset-0 z-[130] grid place-items-center bg-slate-900/40 p-4" role="alertdialog" aria-modal="true" aria-labelledby="aguarde-titulo">
      <div className="w-full max-w-sm rounded-[1rem] border border-slate-200 bg-white p-5 shadow-xl">
        <h2 id="aguarde-titulo" className="text-base font-semibold text-cataguases-marinho">
          Aguarde, estou lendo o documento
        </h2>
        <p className="mt-1 text-sm text-slate-600">O documento fica bloqueado até a leitura terminar, para que nenhuma sugestão de tarja se perca. Isso leva só alguns instantes.</p>
        <div className="mt-3">
          <BarraDeLeitura rotulo={rotulo} pct={pct} />
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" className={BOTAO_2} onClick={aoFechar}>
            Entendi
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
