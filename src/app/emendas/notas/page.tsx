import { PaginaNotas } from "@/components/emendas/notas/pagina-notas";
import { lerNotasDaAba } from "@/lib/emendas/anotacoes-dados";
import { obterContextoEmendas } from "@/lib/emendas/dados";
import { ehGestor } from "@/lib/emendas/regras";

export const dynamic = "force-dynamic";

export default async function PaginaNotasEAvisos() {
  const ctx = await obterContextoEmendas();
  if (ctx.situacao !== "ok") return null;
  const [abertas, concluidas] = await Promise.all([lerNotasDaAba("abertas"), lerNotasDaAba("concluidas")]);
  return <PaginaNotas abertasIniciais={abertas} concluidasIniciais={concluidas} gestor={ehGestor(ctx.perfil)} />;
}
