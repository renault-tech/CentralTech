/** Texto das primeiras páginas de um PDF, na ordem de leitura. Lei comprida: o que trata das emendas está nos artigos, não nos anexos. */
export async function textoDoPdf(bytes: Uint8Array, maxPaginas: number): Promise<string> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  const paginas: string[] = [];
  for (let i = 1; i <= Math.min(pdf.numPages, maxPaginas); i++) {
    const c = await (await pdf.getPage(i)).getTextContent();
    paginas.push(c.items.map((x) => ("str" in x ? x.str + (x.hasEOL ? "\n" : "") : "")).join(""));
  }
  return paginas.join("\n");
}
