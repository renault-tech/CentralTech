"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useDialogos } from "@/components/ui/dialogos";
import { enviarParaGoogle } from "@/lib/documentos/enviar-navegador";
import { ProgressoTopo } from "@/components/ui/progresso-topo";
import { criarOcr, type LeituraPagina } from "@/lib/documentos/ocr-cliente";
import { PreviaPdf } from "@/components/emendas/previa-pdf";
import { abrirPdf, gerarPdfTratado, renderizarPagina, type PdfAberto } from "@/lib/documentos/pdf-cliente";
import { ROTULO_DADO, acrescentarSugestoes, buscarTexto, caixaDeDoisPontos, chaveDoTexto, sugerirIdenticos, caixaUtil, faltaConferir, mesclarSugestoes, sugerirTarjas, type Caixa, type Tarja } from "@/lib/documentos/tarja";
import { decidirDocumentoEnviado } from "@/lib/emendas/actions-envio";
import { concluirPublicacao, iniciarPublicacao, publicarOriginal } from "@/lib/emendas/actions-publicacao";

const BOTAO = "inline-flex min-h-10 items-center justify-center rounded-lg bg-[#6B4FBB] px-4 py-1 text-sm font-medium text-white hover:bg-[#5B3FA8] disabled:opacity-50";
const BOTAO_2 = "inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-1 text-sm text-cataguases-marinho hover:bg-slate-50 disabled:opacity-50";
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
  const [substituirIds, definirSubstituirIds] = React.useState<ReadonlySet<string>>(() => new Set(podeSubstituir ? existentes.map((d) => d.id) : []));
  const [trabalhando, definirTrabalhando] = React.useState<string | null>(null);
  const [final, definirFinal] = React.useState<{ bytes: Uint8Array; url: string; aviso: string | null; tratado: boolean } | null>(null);
  const [publicado, definirPublicado] = React.useState<string | null>(null);
  const [previaAberta, definirPrevia] = React.useState(false);
  const [rascunho, definirRascunho] = React.useState<{ ax: number; ay: number; bx: number; by: number } | null>(null);
  const quadro = React.useRef<HTMLDivElement>(null);
  const sobreposicao = React.useRef<HTMLDivElement>(null);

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
      await avisar({ titulo: "Leitura automática indisponível", mensagem: "Não foi possível carregar o leitor de texto. Desenhe as tarjas à mão.", tom: "erro" });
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
        const esparsa = await ocr.lerPagina(canvas, "esparso");
        lidas.set(n, [normal, esparsa]);
        canvas.width = 0;
        canvas.height = 0;
      }
      definirLeituras(lidas);
      return lidas;
    } catch (e) {
      console.error("[analise:ocr]", e);
      await avisar({ titulo: "A leitura automática falhou", mensagem: "Desenhe as tarjas à mão, página a página.", tom: "erro" });
      return null;
    } finally {
      definirOcrAndamento(null);
      definirOcrPct(undefined);
      await ocr.encerrar();
    }
  }

  // As sugestões entram TRANSPARENTES (sem decisão): o gestor confere cada uma com ✓ (tarjar) ou ✗ (ignorar).
  const comoSugestao = (t: Tarja): Tarja => ({ ...t, ativa: false, revisar: true });

  async function procurarDados() {
    const lidas = await lerPaginas();
    if (!lidas) return;
    const base = acrescentarSugestoes([], [...lidas.entries()].flatMap(([n, ls]) => ls.flatMap((l) => sugerirTarjas(n, l.linhas, l.largura, l.altura))));
    // Quem acha um acha todos: as ocorrências idênticas (outras linhas e páginas) entram juntas.
    const achadas = acrescentarSugestoes(base, sugerirIdenticos(base, lidas)).map(comoSugestao);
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
    alterarTarjas((l) => {
      // O que é idêntico vale da mesma forma: a mesma decisão vai para as outras sugestões iguais ainda pendentes.
      const igual = (t: Tarja) => t.id === id || (t.revisar && chave !== "" && chaveDoTexto(t.texto) === chave);
      let r = l.map((t) => (igual(t) ? { ...t, ativa: tarjar, revisar: false } : t));
      // Ao tarjar, ocorrências iguais que o leitor ainda não tinha achado também entram já tarjadas.
      if (tarjar && alvo?.texto && alvo.tipo && leituras.size > 0) r = acrescentarSugestoes(r, sugerirIdenticos([alvo], leituras).map((t) => ({ ...t, ativa: true, revisar: false })));
      return r;
    });
  };
  const decidirTodas = (modo: "recomendadas" | "ignorar") =>
    alterarTarjas((l) => l.map((t) => (t.revisar ? { ...t, ativa: modo === "recomendadas" ? t.recomendada !== false : false, revisar: false } : t)));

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

  const ativas = tarjas.filter((t) => t.ativa);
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

  /** Publica com o PDF já conferido (`final`) ou, sem conferir, gera na hora a partir das tarjas atuais. */
  async function publicar() {
    if (!pdf || !original) return;
    definirPrevia(false);
    const tratado = final ? final.tratado : !semTarja;
    const ok = await confirmar({
      titulo: final ? "Publicar este documento?" : "Publicar sem conferir o PDF final?",
      mensagem: (
        <>
          O {rotuloTipo.toLowerCase()} da emenda nº {emendaNumero}, a partir do arquivo “{nomeArquivo}”, ficará disponível no portal da transparência, {tratado ? `com ${ativas.length} tarja(s) aplicada(s)` : "sem nenhuma tarja"}. {tratado ? "O original continua guardado em Originais, sem acesso público." : "Como não há tarja, o próprio arquivo enviado será o documento público (não é gravada outra cópia)."}
          {substituirIds.size > 0 && (
            <>
              {" "}
              Será removido o vínculo de: {existentes.filter((d) => substituirIds.has(d.id)).map((d) => `“${d.titulo}”`).join(", ")}.
            </>
          )}
        </>
      ),
      rotuloConfirmar: "Publicar",
    });
    if (!ok) return;
    definirTrabalhando(tratado ? "Gerando o PDF…" : "Publicando…");
    try {
      if (!tratado) {
        // Sem tarja: nada é enviado de novo; o arquivo original passa a ser o documento público.
        const r = await publicarOriginal({ envioId, semTarjaConfirmado: true, substituirIds: [...substituirIds] });
        if (!r.sucesso) throw new Error(r.erro);
        definirPublicado(r.aviso ?? "Documento publicado.");
        return;
      }
      const f = final ?? (await montarFinal());
      definirTrabalhando("Enviando ao Drive…");
      const inicio = await iniciarPublicacao({ envioId, tamanho: f.bytes.length });
      if (!inicio.sucesso) throw new Error(inicio.erro);
      const driveFileId = await enviarParaGoogle(inicio.urlEnvio, new Blob([f.bytes as BlobPart], { type: "application/pdf" }), (pct) => definirTrabalhando(`Enviando ao Drive… ${pct}%`));
      const fim = await concluirPublicacao({ envioId, driveFileId, nome: inicio.nome, tarjas: ativas.length, semTarjaConfirmado: semDadosPessoais, substituirIds: [...substituirIds] });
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
      <section aria-label="Páginas do documento" className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <button type="button" className={BOTAO_2} disabled={pagina <= 1} onClick={() => definirPagina((p) => p - 1)}>
            ← Anterior
          </button>
          <span className="text-sm tabular-nums text-slate-700">
            Página {pagina} de {pdf.paginas}
          </span>
          <button type="button" className={BOTAO_2} disabled={pagina >= pdf.paginas} onClick={() => definirPagina((p) => p + 1)}>
            Próxima →
          </button>
          <span className={`ml-auto text-xs ${faltam.length === 0 ? "text-emerald-700" : "text-amber-700"}`}>{faltam.length === 0 ? "Todas as páginas conferidas" : `Falta ver: ${faltam.join(", ")}`}</span>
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
        <p className="mt-2 text-center text-xs text-slate-500">Arraste sobre a página para desenhar uma tarja. Caixa amarela com ✓ ✕ = sugestão para você decidir; preta = será aplicada; cinza tracejada = ignorada.</p>
      </section>

      <aside className="flex flex-col gap-3" aria-label="Tarjas e publicação">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <button type="button" className={`${BOTAO} relative w-full overflow-hidden ${ocrAndamento ? "disabled:opacity-100" : ""}`} disabled={Boolean(ocrAndamento) || Boolean(trabalhando)} onClick={procurarDados}>
            {ocrAndamento ? (
              <>
                <span className="absolute inset-y-0 left-0 bg-white/30 transition-[width] duration-300 ease-out" style={{ width: `${Math.max(0, Math.min(100, Math.round(ocrPct ?? 0)))}%` }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ocrPct ?? 0)} aria-label={ocrAndamento} />
                <span className="relative flex items-center justify-center gap-2">
                  <span className="truncate">{ocrAndamento}</span>
                  {ocrPct != null && <span className="tabular-nums">{Math.round(ocrPct)}%</span>}
                </span>
              </>
            ) : ocrFeito ? (
              "Procurar de novo"
            ) : (
              "Procurar dados pessoais"
            )}
          </button>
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
          <p className="mt-1.5 text-xs text-slate-500">{extrato ? "Extrato do jornal oficial normalmente não leva tarja. " : ""}Ao abrir, já procura em todas as páginas: CPF (inclusive parcial), RG, telefone, e-mail e nomes de pessoas. A leitura roda neste computador; o documento não sai dele até a publicação.</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-sm font-medium text-cataguases-marinho">
            Tarjas desta página ({naPagina.length}) · aplicadas no total: {ativas.length}
          </p>
          {semDecisao > 0 && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-900" role="status">
              <span className="font-medium">{semDecisao} sugestão(ões) sem decisão.</span>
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
                      <input type="checkbox" checked={t.ativa} onChange={(e) => alterarTarjas((l) => l.map((x) => (x.id === t.id ? { ...x, ativa: e.target.checked } : x)))} />
                      <span className="truncate" title={t.texto}>{t.tipo ? `${ROTULO_DADO[t.tipo]}${t.texto ? `: ${t.texto}` : ""}` : "Tarja manual"}</span>
                    </label>
                  )}
                  <button type="button" className="text-slate-500 hover:text-red-700 hover:underline" onClick={() => alterarTarjas((l) => l.filter((x) => x.id !== t.id))}>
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
            <p className="font-medium text-cataguases-marinho">Já publicado nesta emenda ({existentes.length})</p>
            <ul className="mt-1.5 flex flex-col gap-1">
              {existentes.map((d) => (
                <li key={d.id}>
                  {podeSubstituir ? (
                    <label className="flex items-start gap-1.5 text-slate-700">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={substituirIds.has(d.id)}
                        onChange={(e) => definirSubstituirIds((atual) => { const n = new Set(atual); if (e.target.checked) n.add(d.id); else n.delete(d.id); return n; })}
                      />
                      <span className="min-w-0 break-words">
                        <span className="text-slate-500">Substituir: </span>
                        {d.titulo}
                      </span>
                    </label>
                  ) : (
                    <span className="break-words text-slate-700">{d.titulo}</span>
                  )}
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
          {semDecisao > 0 && <p className="mt-1.5 text-xs text-amber-700">Decida as {semDecisao} sugestão(ões) pendente(s) (✓ ou ✕) antes de publicar.</p>}
          <button type="button" className={`${BOTAO_2} mt-3 w-full`} disabled={Boolean(trabalhando)} onClick={devolver}>
            Devolver a quem enviou
          </button>
        </div>
      </aside>
      {previaAberta && final && <PreviaPdf bytes={final.bytes} titulo={`Prévia do que será publicado · ${rotuloTipo} · emenda nº ${emendaNumero}`} urlOutraAba={final.url} ocupado={Boolean(trabalhando)} aoFechar={() => definirPrevia(false)} aoPublicar={() => void publicar()} />}
    </div>
  );
}
