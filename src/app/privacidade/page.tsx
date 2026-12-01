import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacidade e uso de dados · Central Cataguases",
  description: "Como a Central Cataguases usa o Google Drive e protege os dados da Prefeitura.",
};

/**
 * Página pública (sem login) exigida pelo Google para publicar o app OAuth que conecta o Drive da instituição.
 * Também serve de página inicial do app. O texto descreve o que o código faz de fato (escopo `drive.file`, token cifrado).
 */
export default function PaginaPrivacidade() {
  return (
    <main id="conteudo" className="mx-auto max-w-3xl px-4 py-10 text-slate-800 sm:px-6">
      <h1 className="text-2xl font-semibold tracking-tight text-cataguases-marinho">Central Cataguases: privacidade e uso de dados</h1>
      <p className="mt-3 text-sm text-slate-600">Última atualização: 29/11/2026</p>

      <section className="mt-8 space-y-2">
        <h2 className="text-lg font-semibold text-cataguases-marinho">O que é a Central Cataguases</h2>
        <p>
          A Central Cataguases é a plataforma interna da Prefeitura Municipal de Cataguases (MG) que reúne sistemas de gestão pública, como o
          acompanhamento das emendas impositivas dos vereadores, compras e contratos, frotas e imóveis. O acesso é restrito a servidores e
          pessoas autorizadas pela Prefeitura.
        </p>
      </section>

      <section className="mt-8 space-y-2">
        <h2 className="text-lg font-semibold text-cataguases-marinho">Como usamos o Google Drive</h2>
        <p>
          Um administrador da Prefeitura conecta uma conta institucional do Google. A plataforma usa essa conexão apenas para guardar os
          documentos enviados pelos usuários (por exemplo, termos, planos de trabalho e notas fiscais) em pastas do Drive dessa conta e para
          abri-los de volta dentro da plataforma.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Pedimos só duas permissões: <b>drive.file</b>, que dá acesso apenas aos arquivos e pastas que a própria plataforma cria ou que o
            administrador escolhe, e <b>userinfo.email</b>, para mostrar qual conta está conectada.
          </li>
          <li>Não lemos, não listamos e não alteramos nenhum outro arquivo do Drive.</li>
          <li>Não vendemos, não compartilhamos e não usamos esses dados para publicidade nem para treinar sistemas de inteligência artificial.</li>
        </ul>
      </section>

      <section className="mt-8 space-y-2">
        <h2 className="text-lg font-semibold text-cataguases-marinho">Como protegemos os dados</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>A autorização do Google fica guardada cifrada no servidor e nunca é enviada ao navegador.</li>
          <li>Os arquivos são enviados do navegador do usuário direto para o Google e só são abertos por quem tem permissão na plataforma.</li>
          <li>Documentos que contêm dados pessoais (como CPF e RG) são mantidos em pasta privada, e a versão pública é publicada somente depois de conferida e com esses dados ocultados.</li>
          <li>As ações ficam registradas (quem enviou, quem aprovou e quando) para auditoria.</li>
        </ul>
      </section>

      <section className="mt-8 space-y-2">
        <h2 className="text-lg font-semibold text-cataguases-marinho">Como revogar o acesso</h2>
        <p>
          O administrador pode desconectar o Drive a qualquer momento em Configurações → Documentos, ou retirar o acesso do app em{" "}
          <a className="text-cataguases-azul underline" href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer">
            myaccount.google.com/permissions
          </a>
          . Os arquivos continuam no Drive da conta; apenas o vínculo com a plataforma é desfeito.
        </p>
      </section>

      <section className="mt-8 space-y-2">
        <h2 className="text-lg font-semibold text-cataguases-marinho">Contato</h2>
        <p>
          Dúvidas sobre o uso de dados: emendasimpositivascataguases@gmail.com. O tratamento de dados pessoais segue a Lei Geral de Proteção de
          Dados (Lei 13.709/2018) e a Lei de Acesso à Informação (Lei 12.527/2011).
        </p>
      </section>
    </main>
  );
}
