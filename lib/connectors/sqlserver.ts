/**
 * Conector SQL Server — usa o pacote `mssql` via protocolo TDS nativo.
 * Compatível com SQL Server 2008, 2012, 2016, 2019, 2022.
 *
 * Para bancos legados sem SSL:
 *   trustServerCertificate: true
 *   encrypt: false
 */

import type { DbConnector, ColumnInfo, ConexaoConfig } from "./index";

export class SqlServerConnector implements DbConnector {
  private pool: import("mssql").ConnectionPool | null = null;
  private config: ConexaoConfig;

  constructor(config: ConexaoConfig) {
    this.config = config;
  }

  async testConnection(): Promise<boolean> {
    await this._connect();
    await this.pool!.request().query("SELECT 1 AS ok");
    await this.close();
    return true;
  }

  async listTables(): Promise<string[]> {
    await this._connect();
    // INFORMATION_SCHEMA.TABLES funciona em SQL Server 2000+
    const result = await this.pool!.request().query(`
      SELECT TABLE_NAME
      FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_TYPE = 'BASE TABLE'
        AND TABLE_SCHEMA = 'dbo'
      ORDER BY TABLE_NAME
    `);
    return result.recordset.map((r: Record<string, string>) => r.TABLE_NAME);
  }

  async listColumns(tableName: string): Promise<ColumnInfo[]> {
    await this._connect();
    const result = await this.pool!.request()
      .input("tableName", tableName)
      .query(`
        SELECT
          COLUMN_NAME   AS name,
          DATA_TYPE     AS dataType,
          IS_NULLABLE   AS nullable
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = @tableName
          AND TABLE_SCHEMA = 'dbo'
        ORDER BY ORDINAL_POSITION
      `);
    return result.recordset.map((r: Record<string, string>) => ({
      name: r.name,
      dataType: r.dataType,
      nullable: r.nullable === "YES",
    }));
  }

  async executeQuery(sql: string): Promise<Record<string, unknown>[]> {
    await this._connect();
    const result = await this.pool!.request().query(sql);
    return result.recordset as Record<string, unknown>[];
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.close();
      this.pool = null;
    }
  }

  private async _connect(): Promise<void> {
    if (this.pool?.connected) return;
    const mssql = (await import("mssql")).default;
    this.pool = await mssql.connect({
      server: this.config.host,
      port: this.config.porta,
      database: this.config.database,
      user: this.config.usuario,
      password: this.config.senha,
      options: {
        // Essencial para SQL Server legado sem certificado válido
        trustServerCertificate: true,
        // SQL Server 2008/2012 sem TLS obrigatório
        encrypt: (this.config.opcoes?.encrypt as boolean) ?? false,
        enableArithAbort: true,
        // Compatibilidade com instâncias nomeadas (ex: SERVIDOR\SQLEXPRESS)
        instanceName: this.config.opcoes?.instanceName as string | undefined,
      },
      connectionTimeout: 15000,
      requestTimeout: 30000,
      pool: {
        max: 5,
        min: 0,
        idleTimeoutMillis: 30000,
      },
    });
  }
}
