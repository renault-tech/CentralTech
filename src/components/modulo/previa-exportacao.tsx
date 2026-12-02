"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";

import { abrirPdf, renderizarPagina } from "@/lib/documentos/pdf-cliente";
import {
  LIMITE_COLUNAS_PREVIA,
  LIMITE_LINHAS_PREVIA,
  formatarTamanho,
  lerCsv,
  lerXlsx,
  listarZip,
  nomeDoCabecalho,
  tipoDoArquivo,
  type TabelaPrevia,
  type TipoArquivo,
} from "@/lib/modulo/previa-arquivo";

/** O que vai ser exportado: ou um endereço do servidor (gera o arquivo) ou um arquivo já pronto no navegador. */
export type OrigemExportacao = { url: string; titulo?: string } | { arquivo: { nome: string; blob: Blob }; titulo?: string };

type Pronto = { nome: string; blob: Blob; tipo: TipoArquivo; bytes: Uint8Array };

const LIMITE_PAGINAS_PREVIA = 12;
const BOTAO = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[color:var(--modulo-texto,#0C1D33)] px-4 py-1 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50";
const BOTAO_2 = "inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-1 text-sm text-cataguases-marinho hover:bg-slate-50";

/**
 * Prévia ANTES de baixar, igual em todas as exportações da plataforma: o arquivo é gerado uma vez, mostrado aqui (PDF páginas
 * desenhadas, planilha e CSV em tabela, ZIP com a lista de arquivos) e, se a pessoa confirmar, é esse mesmo arquivo que baixa.
 */
export function PreviaExportacao({ origem, aoFechar }: { origem: OrigemExportacao; aoFechar: () => void }) {
  const [pronto, definirPronto] = React.useState<Pronto | null>(null);
  const [erro, definirErro] = React.useState<string | null>(null);
  const [tabelas, definirTabelas] = React.useState<TabelaPrevia[] | null>(null);
  const [aba, definirAba] = React.useState(0);
  const [zip, definirZip] = React.useState<{ nome: string; tamanho: number }[] | null>(null);
  const [andamento, definirAndamento] = React.useState("Gerando o arquivo…");
  const paginas = React.useRef<HTMLDivElement>(null);
  const confirmar = React.useRef<HTMLAnchorElement>(null);
  const titulo = origem.titulo ?? "Exportar";

  // 1) obtém o arquivo
  React.useEffect(() => {
    let cancelado = false;
    (async () => {
      let nome: string;
      let blob: Blob;
      if ("arquivo" in origem) {
        nome = origem.arquivo.nome;
        blob = origem.arquivo.blob;
      } else {
        const r = await fetch(origem.url, { credentials: "same-origin" });
        if (!r.ok) {
          const texto = (await r.text().catch(() => "")).slice(0, 200);
          throw new Error(r.status === 401 || r.status === 403 ? "Você não tem permissão para exportar isto." : texto || `O servidor respondeu ${r.status}.`);
        }
        if (r.headers.get("Content-Type")?.includes("text/html")) throw new Error("O servidor não devolveu um arquivo (a sessão pode ter expirado).");
        nome = nomeDoCabecalho(r.headers.get("Content-Disposition"), "exportacao");
        blob = await r.blob();
      }
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const tipo = tipoDoArquivo(nome, blob.type);
      if (cancelado) return;
      definirPronto({ nome, blob, tipo, bytes });
      definirAndamento("Preparando a prévia…");
    })().catch((e) => !cancelado && definirErro(e instanceof Error ? e.message : "Não foi possível gerar o arquivo."));
    return () => {
      cancelado = true;
    };
  }, [origem]);

  // 2) monta a prévia conforme o tipo
  React.useEffect(() => {
    if (!pronto) return;
    let cancelado = false;
    const alvo = paginas.current;
    (async () => {
      if (pronto.tipo === "xlsx") {
        definirTabelas(lerXlsx(pronto.bytes));
      } else if (pronto.tipo === "csv") {
        const linhas = lerCsv(new TextDecoder("utf-8").decode(pronto.bytes));
        definirTabelas([{ nome: "Dados", linhas: linhas.slice(0, LIMITE_LINHAS_PREVIA + 1), totalLinhas: linhas.length }]);
      } else if (pronto.tipo === "zip") {
        definirZip(listarZip(pronto.bytes));
      } else if (pronto.tipo === "pdf") {
        const pdf = await abrirPdf(pronto.bytes);
        const ate = Math.min(pdf.paginas, LIMITE_PAGINAS_PREVIA);
        for (let n = 1; n <= ate; n++) {
          if (cancelado) return;
          definirAndamento(`Desenhando a página ${n} de ${pdf.paginas}…`);
          const canvas = await renderizarPagina(pdf.doc, n, 90);
          if (cancelado || !alvo) return;
          canvas.style.cssText = "width:100%;height:auto;display:block;border:1px solid #cbd5e1;background:#fff;margin:0 auto 12px;box-shadow:0 1px 3px rgba(0,0,0,.12)";
          canvas.setAttribute("aria-label", `Página ${n} de ${pdf.paginas}`);
          alvo.appendChild(canvas);
        }
        if (pdf.paginas > ate) definirAndamento(`${pdf.paginas} páginas no total; a prévia mostra as ${ate} primeiras. O arquivo baixado tem todas.`);
        else definirAndamento(`${pdf.paginas} página(s).`);
        return;
      }
      definirAndamento("");
    })().catch(() => !cancelado && definirAndamento("Não foi possível desenhar a prévia, mas o arquivo está pronto para baixar."));
    return () => {
      cancelado = true;
      alvo?.replaceChildren();
    };
  }, [pronto]);

  // link de download com o MESMO arquivo da prévia
  const urlBlob = React.useMemo(() => (pronto ? URL.createObjectURL(pronto.blob) : null), [pronto]);
  React.useEffect(() => () => void (urlBlob && URL.revokeObjectURL(urlBlob)), [urlBlob]);

  // foco, Esc e rolagem da página de trás
  React.useEffect(() => {
    const origemFoco = document.activeElement as HTMLElement | null;
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && aoFechar();
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("keydown", tecla);
      document.body.style.overflow = rolagem;
      origemFoco?.focus?.();
    };
  }, [aoFechar]);
  React.useEffect(() => {
    if (pronto) confirmar.current?.focus();
  }, [pronto]);

  const tabela = tabelas?.[aba];
  const colunas = tabela ? Math.min(Math.max(...tabela.linhas.map((l) => l.length), 1), LIMITE_COLUNAS_PREVIA) : 0;
  const total = tabela ? Math.max(tabela.totalLinhas - 1, 0) : 0;

  // Portal no body: um ancestral com backdrop-filter (vidro) prende o `fixed` e a prévia ficava atrás do texto da página.
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-900/60 p-3" role="dialog" aria-modal="true" aria-label={`Prévia: ${titulo}`} onMouseDown={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <header className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-semibold text-cataguases-marinho">Prévia · {titulo}</h2>
            <p className="truncate text-xs text-slate-500" role="status">
              {erro ? "Não foi possível gerar" : pronto ? `${pronto.nome} · ${formatarTamanho(pronto.blob.size)}` : andamento}
              {pronto && andamento ? ` · ${andamento}` : ""}
            </p>
          </div>
          <button type="button" className={BOTAO_2} onClick={aoFechar}>
            Cancelar
          </button>
          {pronto && urlBlob && (
            <a ref={confirmar} href={urlBlob} download={pronto.nome} onClick={() => setTimeout(aoFechar, 150)} className={BOTAO}>
              <Download className="h-4 w-4" aria-hidden /> Baixar
            </a>
          )}
          <button type="button" aria-label="Fechar a prévia" onClick={aoFechar} className="grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 sm:hidden">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-auto bg-slate-50 p-4">
          {erro && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              {erro}
            </p>
          )}
          {!erro && !pronto && <p className="text-sm text-slate-500">{andamento}</p>}
          {pronto?.tipo === "pdf" && <div ref={paginas} />}
          {tabelas && tabelas.length > 1 && (
            <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Abas da planilha">
              {tabelas.map((t, i) => (
                <button key={t.nome} type="button" role="tab" aria-selected={i === aba} onClick={() => definirAba(i)} className={`min-h-9 rounded-lg border px-3 text-xs font-medium ${i === aba ? "border-[color:var(--modulo-tinta,#0C1D33)] bg-white text-[color:var(--modulo-tinta,#0C1D33)]" : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"}`}>
                  {t.nome}
                </button>
              ))}
            </div>
          )}
          {tabela && (
            <>
              <div className="overflow-auto rounded-lg border border-slate-200 bg-white">
                <table className="min-w-full border-collapse text-xs">
                  <thead>
                    <tr>
                      {Array.from({ length: colunas }, (_, c) => (
                        <th key={c} className="sticky top-0 whitespace-nowrap border-b border-slate-200 bg-slate-100 px-2.5 py-1.5 text-left font-semibold text-slate-700">
                          {tabela.linhas[0]?.[c] ?? ""}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tabela.linhas.slice(1, LIMITE_LINHAS_PREVIA + 1).map((l, i) => (
                      <tr key={i} className="border-b border-slate-100 last:border-0">
                        {Array.from({ length: colunas }, (_, c) => (
                          <td key={c} className="max-w-[22rem] truncate px-2.5 py-1 text-slate-700" title={l[c] ?? ""}>
                            {l[c] ?? ""}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {total === 0 ? "Sem linhas de dados." : total > LIMITE_LINHAS_PREVIA ? `Mostrando as primeiras ${LIMITE_LINHAS_PREVIA} de ${total} linhas; o arquivo baixado tem todas.` : `${total} linha(s).`}
                {pronto?.tipo === "xlsx" && " A prévia mostra os valores; o Excel aplica a formatação de moeda e data ao abrir."}
              </p>
            </>
          )}
          {zip && (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200 bg-white text-sm">
              {zip.map((z) => (
                <li key={z.nome} className="flex items-center justify-between gap-3 px-3 py-1.5">
                  <span className="min-w-0 truncate text-slate-700">{z.nome}</span>
                  <span className="shrink-0 text-xs text-slate-500">{formatarTamanho(z.tamanho)}</span>
                </li>
              ))}
            </ul>
          )}
          {pronto?.tipo === "outro" && <p className="text-sm text-slate-600">Este tipo de arquivo não tem prévia. Baixe para abrir.</p>}
        </div>
      </div>
    </div>,
    document.body
  );
}

/** Link/botão que abre a prévia antes de baixar: use onde antes havia um `<a href="…/exportar">` solto. */
export function BotaoExportarPrevia({ url, titulo, className, children }: { url: string; titulo: string; className?: string; children: React.ReactNode }) {
  const [aberto, definirAberto] = React.useState(false);
  const origem = React.useMemo(() => ({ url, titulo }), [url, titulo]);
  const fechar = React.useCallback(() => definirAberto(false), []);
  return (
    <>
      <button type="button" className={className} onClick={() => definirAberto(true)}>
        {children}
      </button>
      {aberto && <PreviaExportacao origem={origem} aoFechar={fechar} />}
    </>
  );
}
