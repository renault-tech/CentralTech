/**
 * fetch usado pelos clientes do Supabase que levam a sessão da pessoa.
 *
 * Logo depois do login o token pode chegar ao banco "emitido no futuro" (PGRST303, "JWT issued at future"): o
 * relógio do banco está uns instantes atrás do servidor de login. Antes cada tela tratava (ou não) o caso; aqui toda
 * leitura e gravação tenta de novo, com espera crescente, só nesse erro. Qualquer outra resposta passa direto.
 */
const ESPERAS_MS = [700, 1400, 2100];

async function emitidoNoFuturo(resposta: Response): Promise<boolean> {
  if (resposta.status !== 401) return false;
  try {
    const texto = await resposta.clone().text();
    return texto.includes("issued at future");
  } catch {
    return false;
  }
}

export async function fetchTolerante(entrada: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  let resposta = await fetch(entrada, init);
  for (const espera of ESPERAS_MS) {
    if (!(await emitidoNoFuturo(resposta))) return resposta;
    await new Promise((r) => setTimeout(r, espera));
    resposta = await fetch(entrada, init);
  }
  return resposta;
}
