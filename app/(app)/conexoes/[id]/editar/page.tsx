import { ConnectionEditor } from "@/components/workspace/ConnectionEditor";

export default async function EditarConexaoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ConnectionEditor connectionId={id} />;
}
