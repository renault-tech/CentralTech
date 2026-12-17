/**
 * Lê no navegador o texto dos documentos dos passos 1 a 3 de um impedimento: primeiro a camada de texto do PDF; se o PDF for
 * digitalizado (sem texto), OCR página a página (até 8). O arquivo vem pela rota do gestor e não é guardado em lugar nenhum.
 */
import { abrirPdf, renderizarPagina } from "@/lib/documentos/pdf-cliente";

const MAX_PAGINAS = 8;

export type TextosImpedimento = { p1?: string; p2?: string; p3?: string };

export async function lerDocumentosDoImpedimento(emendaId: string, impedimentoId: string, aoProgresso: (frase: string) => void): Promise<TextosImpedimento> {
  const out: TextosImpedimento = {};
  let ocr: Awaited<ReturnType<typeof import("@/lib/documentos/ocr-cliente").criarOcr>> | null = null;
  try {
    for (const n of [1, 2, 3] as const) {
      aoProgresso(`Lendo o documento do passo ${n}…`);
      const r = await fetch(`/emendas/${emendaId}/impedimento-doc?i=${impedimentoId}&n=${n}`, { cache: "no-store" });
      if (!r.ok) continue;
      try {
        const { doc, paginas } = await abrirPdf(await r.arrayBuffer());
        const total = Math.min(paginas, MAX_PAGINAS);
        let texto = "";
        for (let p = 1; p <= total; p++) {
          const conteudo = await (await doc.getPage(p)).getTextContent();
          texto += `\n${conteudo.items.map((i) => ("str" in i ? i.str : "")).join(" ")}`;
        }
        if (texto.replace(/\s/g, "").length < 80) {
          // Digitalizado: OCR de cada página.
          aoProgresso(`Passo ${n}: documento digitalizado, lendo com OCR…`);
          ocr ??= await (await import("@/lib/documentos/ocr-cliente")).criarOcr();
          texto = "";
          for (let p = 1; p <= total; p++) {
            aoProgresso(`Passo ${n}: OCR da página ${p} de ${total}…`);
            const leitura = await ocr.lerPagina(await renderizarPagina(doc, p, 200));
            texto += `\n${leitura.linhas.map((l) => l.palavras.map((x) => x.texto).join(" ")).join("\n")}`;
          }
        }
        out[`p${n}` as "p1" | "p2" | "p3"] = texto.slice(0, 80000);
      } catch (e) {
        console.error("[ler-documentos-impedimento]", n, e);
      }
    }
  } finally {
    await ocr?.encerrar().catch(() => undefined);
  }
  return out;
}
