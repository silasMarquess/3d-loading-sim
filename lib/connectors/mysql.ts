/**
 * Conector MySQL — usa o pacote `mysql2` com suporte a Promise.
 * Compatível com MySQL 5.6+, MySQL 8.x e MariaDB.
 */

import type { DbConnector, ColumnInfo, ConexaoConfig } from "./index";

export class MySqlConnector implements DbConnector {
  private connection: import("mysql2/promise").Connection | null = null;
  private config: ConexaoConfig;

  constructor(config: ConexaoConfig) {
    this.config = config;
  }

  async testConnection(): Promise<boolean> {
    const conn = await this._getConnection();
    await conn.query("SELECT 1 AS ok");
    return true;
  }

  async listTables(): Promise<string[]> {
    const conn = await this._getConnection();
    const [rows] = await conn.query<import("mysql2").RowDataPacket[]>(
      `SELECT TABLE_NAME
       FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_TYPE = 'BASE TABLE'
       ORDER BY TABLE_NAME`
    );
    return rows.map((r) => r.TABLE_NAME as string);
  }

  async listColumns(tableName: string): Promise<ColumnInfo[]> {
    const conn = await this._getConnection();
    const [rows] = await conn.query<import("mysql2").RowDataPacket[]>(
      `SELECT
         COLUMN_NAME  AS \`name\`,
         DATA_TYPE    AS dataType,
         IS_NULLABLE  AS nullable
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = ?
       ORDER BY ORDINAL_POSITION`,
      [tableName]
    );
    return rows.map((r) => ({
      name: r.name as string,
      dataType: r.dataType as string,
      nullable: r.nullable === "YES",
    }));
  }

  async executeQuery(sql: string): Promise<Record<string, unknown>[]> {
    const conn = await this._getConnection();
    const [rows] = await conn.query<import("mysql2").RowDataPacket[]>(sql);
    return rows as Record<string, unknown>[];
  }

  async close(): Promise<void> {
    if (this.connection) {
      await this.connection.end();
      this.connection = null;
    }
  }

  private async _getConnection() {
    if (!this.connection) {
      const mysql = await import("mysql2/promise");
      this.connection = await mysql.createConnection({
        host: this.config.host,
        port: this.config.porta,
        database: this.config.database,
        user: this.config.usuario,
        password: this.config.senha,
        connectTimeout: 15000,
        // Compatibilidade com versões antigas do MySQL
        multipleStatements: false,
      });
    }
    return this.connection;
  }
}
