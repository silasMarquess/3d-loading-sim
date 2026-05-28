/**
 * Conector PostgreSQL — reutiliza o driver `postgres` já instalado no projeto.
 * Suporta PostgreSQL 10+ e serviços compatíveis (Supabase, Neon, etc.)
 */

import type { DbConnector, ColumnInfo, ConexaoConfig } from "./index";

export class PostgresConnector implements DbConnector {
  private client: ReturnType<typeof import("postgres")> | null = null;
  private config: ConexaoConfig;

  constructor(config: ConexaoConfig) {
    this.config = config;
  }

  async testConnection(): Promise<boolean> {
    const sql = await this._getClient();
    await sql`SELECT 1 AS ok`;
    return true;
  }

  async listTables(): Promise<string[]> {
    const sql = await this._getClient();
    const rows = await sql<{ table_name: string }[]>`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `;
    return rows.map((r) => r.table_name);
  }

  async listColumns(tableName: string): Promise<ColumnInfo[]> {
    const sql = await this._getClient();
    const rows = await sql<{ name: string; data_type: string; is_nullable: string }[]>`
      SELECT
        column_name   AS name,
        data_type,
        is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name   = ${tableName}
      ORDER BY ordinal_position
    `;
    return rows.map((r) => ({
      name: r.name,
      dataType: r.data_type,
      nullable: r.is_nullable === "YES",
    }));
  }

  async executeQuery(query: string): Promise<Record<string, unknown>[]> {
    const sql = await this._getClient();
    return await sql.unsafe(query) as Record<string, unknown>[];
  }

  async close(): Promise<void> {
    if (this.client) {
      await this.client.end();
      this.client = null;
    }
  }

  private async _getClient() {
    if (!this.client) {
      const postgres = (await import("postgres")).default;
      this.client = postgres({
        host: this.config.host,
        port: this.config.porta,
        database: this.config.database,
        username: this.config.usuario,
        password: this.config.senha,
        max: 3,
        connect_timeout: 15,
      });
    }
    return this.client;
  }
}
