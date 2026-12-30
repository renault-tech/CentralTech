/**
 * Cabeçalhos de segurança de toda resposta. A CSP é de propósito enxuta:
 * `script-src` fica de fora porque o Next injeta scripts inline sem nonce
 * (restringir quebraria a hidratação). Aqui entram só as diretivas que não
 * dependem disso: sem iframe (clickjacking nas telas de login, redefinir
 * senha e aprovar acesso), sem plugins, sem `<base>` trocado.
 * `Referrer-Policy` evita vazar por `Referer` os tokens que vão na URL
 * (`/auth/confirm?token_hash=`, `/primeiro-acesso?t=`).
 */
const CABECALHOS_DE_SEGURANCA = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/**
 * Rotas que entregam ou mostram PDF: o visualizador de PDF do navegador precisa de `object-src` (com 'none' o PDF abre em branco,
 * inclusive o que a tela de tratamento mostra em outra aba, que herda a política da página). Aqui a política segue sem `object-src`;
 * o resto do site mantém a regra restrita.
 */
const CABECALHOS_PDF = [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'" }];
const ROTAS_PDF = ["/api/documentos/:path*", "/transparencia/emendas/arquivo/:path*", "/emendas/aprovacoes/analisar/:path*"];

/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    // Depois da regra geral: para o mesmo cabeçalho vale o último (as rotas de PDF trocam só a política de conteúdo).
    return [{ source: "/:path*", headers: CABECALHOS_DE_SEGURANCA }, ...ROTAS_PDF.map((source) => ({ source, headers: CABECALHOS_PDF }))];
  },
  // O leitor de ZIP que vem com o ExcelJS cita o cliente S3 da Amazon, que é opcional e não usamos. Sem isto a compilação para.
  turbopack: { resolveAlias: { "@aws-sdk/client-s3": "./src/lib/vazio/pacote-ausente.js" } },
  experimental: {
    // Cache do roteador no navegador: voltar para uma tela já aberta (da emenda para a lista, de uma aba para outra)
    // aparece na hora em vez de refazer a consulta ao banco. Toda gravação (Server Action com revalidação) esvazia
    // esse cache; o prazo curto só limita quanto uma mudança feita por OUTRA pessoa demora a aparecer.
    staleTimes: { dynamic: 45, static: 300 },
    // Importação da planilha de emendas (Server Action com o .xlsx): o
    // limite padrão de 1 MB é apertado para uma planilha anual com
    // descrições longas.
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
