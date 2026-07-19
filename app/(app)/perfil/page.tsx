import { getEmpresaPerfil } from "@/lib/actions/empresa";
import { PerfilClient } from "./PerfilClient";

export default async function PerfilPage() {
  const empresa = await getEmpresaPerfil();

  return (
    <PerfilClient 
      initialLat={empresa?.lat || ""} 
      initialLng={empresa?.lng || ""} 
      initialCorPrimaria={empresa?.corPrimaria || "#ea580c"}
      initialLogoUrl={empresa?.logoUrl || ""}
    />
  );
}
