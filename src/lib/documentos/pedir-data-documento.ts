import { avisarDificuldadeLeitura } from "@/lib/documentos/dificuldade-leitura";
import { lerDataDoArquivo } from "@/lib/documentos/data-documento-cliente";

type Avisar = Parameters<typeof avisarDificuldadeLeitura>[0];
type PedirTexto = (o: { titulo: string; mensagem?: string; rotulo?: string; placeholder?: string; valorInicial?: string }) => Promise<string | null>;

const iso = (br: string) => {
  const m = /^(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})$/.exec(br.trim());
  if (!m) return null;
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(a, mes - 1, d));
  if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== mes - 1 || dt.getUTCDate() !== d || a < 1990) return null;
  const s = dt.toISOString().slice(0, 10);
  const hoje = new Date();
  const hojeIso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
  return s > hojeIso ? null : s;
};
const br = (i: string) => `${i.slice(8, 10)}/${i.slice(5, 7)}/${i.slice(0, 4)}`;

/**
 * Lê a data em que o documento foi feito (texto do PDF ou OCR) e pede para quem envia CONFIRMAR ou corrigir.
 * Devolve AAAA-MM-DD, ou null se a pessoa cancelou. A data do documento é a que vale para a plataforma, não a do envio.
 */
export async function confirmarDataDoDocumento(arquivo: File, pedirTexto: PedirTexto, avisar?: Avisar): Promise<string | null> {
  const lida = await lerDataDoArquivo(arquivo);
  if (!lida.data && avisar) await avisarDificuldadeLeitura(avisar, lida.dificuldade ?? "nao_achou", "a data do documento", arquivo.name);
  let sugestao = lida.data ? br(lida.data) : "";
  const dica = lida.data
    ? lida.confianca === "alta"
      ? `Lida do documento (${lida.origem === "ocr" ? "OCR" : "texto"}): confira.`
      : `Há mais de uma data no documento${lida.candidatas.length ? ` (${lida.candidatas.map(br).join(", ")})` : ""}. Escolhi a mais provável: confira.`
    : "Não encontrei a data no documento. Informe a data em que ele foi feito.";
  for (;;) {
    const r = await pedirTexto({ titulo: "Data do documento", mensagem: `${dica} Use a data em que o documento foi feito, não a de hoje.`, rotulo: "Data (dd/mm/aaaa)", placeholder: "dd/mm/aaaa", valorInicial: sugestao });
    if (r === null) return null;
    const v = iso(r);
    if (v) return v;
    sugestao = r;
  }
}
