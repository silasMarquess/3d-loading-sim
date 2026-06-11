import { db } from "./lib/db";
import { empresaConexoes } from "./lib/db/schema";
import { createConnector } from "./lib/connectors";
import { decryptCredentials } from "./lib/sync/crypto";

async function run() {
  const [conexao] = await db.select().from(empresaConexoes).limit(1);
  if (!conexao) return console.log("No conexao found");

  const rawConfig = conexao.config as Record<string, unknown>;
  const credenciais = decryptCredentials(rawConfig.senhaEncriptada as string);

  const connector = await createConnector({
    tipoBanco: conexao.tipoBanco as any,
    host: rawConfig.host as string,
    porta: rawConfig.porta as number,
    database: rawConfig.database as string,
    usuario: rawConfig.usuario as string,
    senha: credenciais,
    opcoes: rawConfig.opcoes as any,
  });

  try {
    const res = await connector.executeQuery(`
      SELECT pedido.pedido, pedido.data, pedido.Sit, pedidocarga.pedido as pedidocarga_pedido
      FROM Fat1 pedido WITH (NOLOCK)
      LEFT JOIN (
        SELECT itemcarga.pedido 
        FROM Carga1 carga WITH (NOLOCK)
        INNER JOIN Carga2 itemcarga WITH (NOLOCK) ON carga.carga = itemcarga.carga
      ) pedidocarga ON pedidocarga.pedido = pedido.pedido
      WHERE pedido.pedido = '17398' OR pedido.pedido = 17398
    `);
    console.log("ERP Order info:", res);
  } catch(e) {
    console.error(e);
  } finally {
    await connector.close();
  }
  process.exit(0);
}
run();
