/**
 * Conector Oracle — usa o pacote `oracledb`.
 * Compatível com Oracle 11g, 12c, 19c, 21c.
 *
 * ATENÇÃO: requer Oracle Instant Client instalado no sistema.
 * No Docker, adicionar ao Dockerfile:
 *   RUN apt-get install -y libaio1 wget && \
 *       wget -q https://download.oracle.com/otn_software/linux/instantclient/instantclient-basiclite-linux.zip && \
 *       unzip instantclient-basiclite-linux.zip -d /opt/oracle && \
 *       sh -c "echo /opt/oracle/instantclient* > /etc/ld.so.conf.d/oracle-instantclient.conf" && \
 *       ldconfig
 */

import type { DbConnector, ColumnInfo, ConexaoConfig } from "./index";

export class OracleConnector implements DbConnector {
  private connection: unknown = null;
  private config: ConexaoConfig;

  constructor(config: ConexaoConfig) {
    this.config = config;
  }

  async testConnection(): Promise<boolean> {
    const conn = await this._getConnection();
    await (conn as any).execute("SELECT 1 FROM DUAL");
    return true;
  }

  async listTables(): Promise<string[]> {
    const conn = await this._getConnection();
    const result = await (conn as any).execute(
      `SELECT TABLE_NAME FROM USER_TABLES ORDER BY TABLE_NAME`,
      [],
      { outFormat: (await import("oracledb")).default.OUT_FORMAT_OBJECT }
    );
    return (result.rows as Record<string, string>[]).map((r) => r.TABLE_NAME);
  }

  async listColumns(tableName: string): Promise<ColumnInfo[]> {
    const conn = await this._getConnection();
    const oracledb = (await import("oracledb")).default;
    const result = await (conn as any).execute(
      `SELECT COLUMN_NAME AS "name", DATA_TYPE AS "dataType", NULLABLE AS "nullable"
       FROM USER_TAB_COLUMNS
       WHERE TABLE_NAME = :tableName
       ORDER BY COLUMN_ID`,
      { tableName: tableName.toUpperCase() },
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    return (result.rows as Record<string, string>[]).map((r) => ({
      name: r["name"],
      dataType: r["dataType"],
      nullable: r["nullable"] === "Y",
    }));
  }

  async executeQuery(sql: string): Promise<Record<string, unknown>[]> {
    const conn = await this._getConnection();
    const oracledb = (await import("oracledb")).default;
    const result = await (conn as any).execute(
      sql,
      [],
      { outFormat: oracledb.OUT_FORMAT_OBJECT }
    );
    return result.rows as Record<string, unknown>[];
  }

  async close(): Promise<void> {
    if (this.connection) {
      await (this.connection as any).close();
      this.connection = null;
    }
  }

  private async _getConnection() {
    if (!this.connection) {
      const oracledb = (await import("oracledb")).default;
      oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
      this.connection = await oracledb.getConnection({
        user: this.config.usuario,
        password: this.config.senha,
        connectString: `${this.config.host}:${this.config.porta}/${this.config.database}`,
      });
    }
    return this.connection;
  }
}
