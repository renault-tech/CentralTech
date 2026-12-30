import type { AreaApontamento } from "@/lib/emendas/ciclo/pre-avaliacao";
import type { RemessaRow } from "@/types/emendas";

/**
 * Qual planilha vale. A devolutiva e as avaliações pertencem à planilha da Câmara com que foram feitas: quando a Câmara manda outra,
 * as da anterior deixam de valer (ficam no histórico) e precisam ser refeitas. Regra num lugar só: tela, planilha para baixar e criação
 * das emendas passam por aqui.
 */
type Remessa = Pick<RemessaRow, "id" | "origem" | "situacao" | "camara_id">;

export type EmUso<R> = {
  camara: R | null;
  /** A devolutiva comparada com a planilha atual da Câmara. */
  devolutiva: R | null;
  /** Devolutiva feita sobre uma planilha que já foi trocada: não vale mais e ainda não foi refeita. */
  devolutivaAnterior: R | null;
  /** A Câmara já mandou outra planilha antes desta. */
  trocada: boolean;
};

export function planilhasEmUso<R extends Remessa>(remessas: R[]): EmUso<R> {
  const camara = remessas.find((r) => r.origem === "camara" && r.situacao === "vigente") ?? null;
  const ultima = remessas.find((r) => r.origem === "devolutiva" && r.situacao === "vigente") ?? null;
  const vale = !!camara && !!ultima && ultima.camara_id === camara.id;
  return { camara, devolutiva: vale ? ultima : null, devolutivaAnterior: vale ? null : ultima, trocada: !!camara && remessas.some((r) => r.origem === "camara" && r.id !== camara.id) };
}

/** Das avaliações de planilhas trocadas, a mais recente de cada emenda e área que ainda não foi refeita na planilha atual. */
export function avaliacoesARefazer<A extends { numero: number; area: AreaApontamento; avaliado_em: string }>(atuais: Pick<A, "numero" | "area">[], anteriores: A[], numeros: Set<number>): A[] {
  const feitas = new Set(atuais.map((a) => `${a.numero}|${a.area}`));
  const ultima = new Map<string, A>();
  for (const a of anteriores) {
    const k = `${a.numero}|${a.area}`;
    if (feitas.has(k) || !numeros.has(a.numero)) continue;
    const u = ultima.get(k);
    if (!u || u.avaliado_em < a.avaliado_em) ultima.set(k, a);
  }
  return [...ultima.values()];
}

/** Marca que vai dentro da planilha baixada para a devolutiva: diz de qual planilha da Câmara ela saiu. */
const PREFIXO = "central-planilha-camara:";
export const marcaDaPlanilha = (camaraId: string) => `${PREFIXO}${camaraId}`;
/** Sem marca (arquivo feito fora da plataforma, ou salvo por um programa que a apaga) = nulo: não dá para saber, e o envio segue. */
export const planilhaDaMarca = (marca: string | null | undefined): string | null => {
  const m = (marca ?? "").match(/central-planilha-camara:([0-9a-f-]{36})/i);
  return m ? m[1].toLowerCase() : null;
};
