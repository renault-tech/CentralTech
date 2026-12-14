import { VoltarAoTopo } from "@/components/modulo/voltar-ao-topo";
import { redirect } from "next/navigation";

import { obterUsuarioAtual } from "@/lib/auth/perfil";
import { CabecalhoHub } from "@/components/layout/cabecalho-hub";
import { CabecalhoPagina } from "@/components/layout/cabecalho-pagina";
import { GradeConfiguracoes, MenuConfiguracoes } from "@/components/layout/menu-configuracoes";
import { contarSolicitacoesPendentes } from "@/lib/dados/solicitacoes";

export const dynamic = "force-dynamic";

/** Configurações da Central (só admin): menu lateral agrupado + página da área. Mapa em `lib/configuracoes/mapa.ts`. */
export default async function LayoutConfiguracoes({
  children,
}: {
  children: React.ReactNode;
}) {
  const usuario = await obterUsuarioAtual();
  if (!usuario) redirect("/login");
  if (!usuario.admin_hub) redirect("/");
  const pendentes = await contarSolicitacoesPendentes();

  return (
    <div className="min-h-dvh bg-slate-50">
      <CabecalhoHub usuario={usuario} />

      <main id="conteudo" className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <CabecalhoPagina
          titulo="Configurações"
          subtitulo="Acesso, integrações e auditoria da plataforma."
        />

        <div className="mt-5">
          <GradeConfiguracoes menu={<MenuConfiguracoes area="central" contagens={{ "/configuracoes/solicitacoes": pendentes }} />}>{children}</GradeConfiguracoes>
        </div>
      </main>
      <VoltarAoTopo />
    </div>
  );
}
