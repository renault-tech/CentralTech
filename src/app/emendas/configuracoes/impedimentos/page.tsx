import { EditorImpedimentos } from "@/components/emendas/config/editor-impedimentos";
import { lerConfigImpedimentos } from "@/lib/emendas/config-impedimentos";

export const dynamic = "force-dynamic";

export default async function PaginaImpedimentos() {
  return <EditorImpedimentos inicial={await lerConfigImpedimentos()} />;
}
