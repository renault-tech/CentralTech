/**
 * Aviso padrão em modal quando a plataforma não consegue ler um PDF (sem texto, imagem ruim, OCR que falhou, nada achado).
 * Toda leitura automática de PDF (texto ou OCR) deve chamar isto quando tiver dificuldade, em vez de só pôr uma frase solta na tela.
 * Puro: recebe o `avisar` de `useDialogos()`.
 */
export type MotivoDificuldade = "sem_texto" | "ocr_falhou" | "nao_achou" | "erro";

type Avisar = (o: { titulo: string; mensagem: string; tom?: "erro" | "info" }) => Promise<void>;

const TEXTO: Record<MotivoDificuldade, string> = {
  sem_texto: "O PDF é digitalizado (uma imagem) e não tem texto para ler.",
  ocr_falhou: "Não consegui reconhecer o texto da imagem do PDF (qualidade baixa, página torta ou muito escura).",
  nao_achou: "Li o documento, mas não encontrei essa informação com segurança.",
  erro: "Não consegui abrir ou ler este PDF.",
};

export function mensagemDificuldade(motivo: MotivoDificuldade, oQue: string, arquivo?: string): string {
  return `${arquivo ? `Arquivo: ${arquivo}\n\n` : ""}${TEXTO[motivo]}\n\nPor isso ${oQue} não foi preenchido sozinho. Confira o documento e informe à mão.`;
}

export function avisarDificuldadeLeitura(avisar: Avisar, motivo: MotivoDificuldade, oQue: string, arquivo?: string): Promise<void> {
  return avisar({ titulo: "Dificuldade para ler o PDF", mensagem: mensagemDificuldade(motivo, oQue, arquivo), tom: "info" });
}
