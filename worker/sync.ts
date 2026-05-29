import cron from "node-cron";
import { db } from "../lib/db";
import { empresaConexoes, clientes } from "../lib/db/schema";
import { eq, and } from "drizzle-orm";
import { syncPedidos } from "../lib/sync/orderSync";

// Utilitário simples para geocodificação futura via Google Maps se necessário.
// Atualmente, não faz nada mas fica como "placeholder" para a Fase 3/4.
async function geocodeMissingClients(empresaId: string) {
  // Poderiamos buscar clientes da empresaId com lat/lng null e consultar API do Gmaps.
  // Será implementado a fundo na feature de Roteirização Inteligente.
}

async function runWorker() {
  console.log("[Worker] Inicializando rotina de sincronização ERP...");

  // Roda a cada minuto
  cron.schedule("* * * * *", async () => {
    console.log(`[Worker] Verificando conexões ativas... (${new Date().toISOString()})`);
    try {
      const conexoesAtivas = await db
        .select({
          id: empresaConexoes.id,
          nome: empresaConexoes.nome,
          empresaId: empresaConexoes.empresaId,
          syncIntervalMinutos: empresaConexoes.syncIntervalMinutos,
          ultimaSincronizacao: empresaConexoes.ultimaSincronizacao,
        })
        .from(empresaConexoes)
        .where(
          and(
            eq(empresaConexoes.ativo, true),
            eq(empresaConexoes.tipo, "database")
          )
        );

      const agora = new Date();

      for (const conexao of conexoesAtivas) {
        const ultima = conexao.ultimaSincronizacao;
        const intervalo = conexao.syncIntervalMinutos || 15; // default 15 min

        // Se nunca sincronizou ou já passou do intervalo
        const deveSincronizar =
          !ultima ||
          agora.getTime() - ultima.getTime() >= intervalo * 60 * 1000;

        if (deveSincronizar) {
          console.log(`[Worker] Sincronizando conexão: ${conexao.nome}`);
          try {
            const result = await syncPedidos(conexao.id);
            console.log(
              `[Worker] ${conexao.nome} concluída. Novos: ${result.pedidosNovos}, Ignorados: ${result.pedidosIgnorados}, Erros: ${result.erros.length}`
            );
            
            // Depois do sync, poderíamos geocodificar os clientes recém-inseridos.
            await geocodeMissingClients(conexao.empresaId);
          } catch (err) {
            console.error(`[Worker] Erro na conexão ${conexao.nome}:`, err instanceof Error ? err.message : err);
          }
        }
      }
    } catch (err) {
      console.error("[Worker] Erro ao buscar conexões:", err);
    }
  });
}

// Mantém o processo vivo
runWorker().catch(console.error);
