import { chaveDoTexto, type Tarja } from "@/lib/documentos/tarja";

/**
 * Memória de decisões de tarja: cada vez que o gestor decide (tarjar ou ignorar) um achado, a plataforma anota. Quando o MESMO
 * texto já foi decidido mais de uma vez no mesmo sentido, nos próximos documentos ele entra decidido, sem precisar apontar de novo.
 * A memória fica no navegador de quem trata (não vai a servidor nenhum e não guarda o documento, só o texto achado).
 */
export type Memoria = Record<string, { t: number; i: number }>;

const CHAVE_ARMAZENAMENTO = "tarja-aprendizado-v1";
const LIMITE_ENTRADAS = 600;
/** Decisões mínimas, no mesmo sentido, para a plataforma passar a decidir sozinha. */
export const MINIMO_DECISOES = 2;
/** Fração mínima a favor de um lado quando houve decisões nos dois sentidos. */
const FRACAO_MINIMA = 0.75;

export function chaveDeAprendizado(t: Pick<Tarja, "tipo" | "texto">): string | null {
  const k = chaveDoTexto(t.texto);
  return k && t.tipo ? `${t.tipo}:${k}` : null;
}

/** Soma uma decisão do gestor à memória (devolve cópia). */
export function registrarDecisao(m: Memoria, chave: string, tarjou: boolean): Memoria {
  const atual = m[chave] ?? { t: 0, i: 0 };
  const proxima = { ...m, [chave]: tarjou ? { t: atual.t + 1, i: atual.i } : { t: atual.t, i: atual.i + 1 } };
  const chaves = Object.keys(proxima);
  if (chaves.length <= LIMITE_ENTRADAS) return proxima;
  // Passou do limite: descarta as com menos decisões.
  const ordenadas = chaves.sort((a, b) => proxima[b].t + proxima[b].i - (proxima[a].t + proxima[a].i)).slice(0, LIMITE_ENTRADAS);
  return Object.fromEntries(ordenadas.map((c) => [c, proxima[c]]));
}

/** "tarjar" ou "ignorar" quando a memória é clara o bastante; null quando ainda é preciso perguntar. */
export function decisaoAprendida(m: Memoria, chave: string | null): "tarjar" | "ignorar" | null {
  if (!chave) return null;
  const e = m[chave];
  if (!e) return null;
  const n = e.t + e.i;
  if (n < MINIMO_DECISOES) return null;
  if (e.t / n >= FRACAO_MINIMA) return "tarjar";
  if (e.i / n >= FRACAO_MINIMA) return "ignorar";
  return null;
}

/** Aplica a memória às sugestões novas: as que já têm resposta aprendida entram decididas (e marcadas como aprendidas). */
export function aplicarAprendizado(m: Memoria, sugestoes: Tarja[]): Tarja[] {
  return sugestoes.map((t) => {
    const d = decisaoAprendida(m, chaveDeAprendizado(t));
    if (!d) return t;
    return { ...t, ativa: d === "tarjar", revisar: false, aprendida: d };
  });
}

export function lerMemoria(): Memoria {
  try {
    const bruto = typeof window === "undefined" ? null : window.localStorage.getItem(CHAVE_ARMAZENAMENTO);
    const dado = bruto ? (JSON.parse(bruto) as unknown) : null;
    if (!dado || typeof dado !== "object") return {};
    const saida: Memoria = {};
    for (const [k, v] of Object.entries(dado as Record<string, unknown>)) {
      const e = v as { t?: unknown; i?: unknown };
      if (typeof e?.t === "number" && typeof e?.i === "number") saida[k] = { t: e.t, i: e.i };
    }
    return saida;
  } catch {
    return {};
  }
}

export function gravarMemoria(m: Memoria): void {
  try {
    window.localStorage.setItem(CHAVE_ARMAZENAMENTO, JSON.stringify(m));
  } catch {
    // Sem armazenamento (navegação privada, cota cheia): segue sem aprender.
  }
}
