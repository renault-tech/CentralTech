/**
 * Envia um PDF direto do navegador para uma sessão de envio retomável do Google Drive (nunca passa pela Vercel).
 * Devolve o id do arquivo criado. Só roda no navegador (XMLHttpRequest, para ter progresso).
 */
export function enviarParaGoogle(url: string, arquivo: Blob, aoProgresso?: (pct: number) => void): Promise<string> {
  return new Promise((ok, erro) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("Content-Type", arquivo.type || "application/pdf");
    x.upload.onprogress = (e) => e.lengthComputable && aoProgresso?.(Math.round((e.loaded / e.total) * 100));
    x.onerror = () => erro(new Error("A conexão com o Drive falhou durante o envio."));
    x.onload = () => {
      if (x.status < 200 || x.status >= 300) return erro(new Error("O Drive não aceitou o arquivo."));
      try {
        const id = (JSON.parse(x.responseText) as { id?: string }).id;
        if (id) ok(id);
        else erro(new Error("O Drive não devolveu o arquivo enviado."));
      } catch {
        erro(new Error("Resposta inesperada do Drive."));
      }
    };
    x.send(arquivo);
  });
}
