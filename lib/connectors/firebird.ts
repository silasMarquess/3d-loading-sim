/**
 * Conector Firebird — usa o pacote `node-firebird`.
 * Compatível com Firebird 2.5, 3.0 e 4.0.
 * Muito comum em ERPs legados brasileiros dos anos 2000-2010.
 *
 * Suporta conexão por host:porta/banco OU arquivo .fdb local.
 */

import type { DbConnector, ColumnInfo, ConexaoConfig } from "./index";

export class FirebirdConnector implements DbConnector {
  private config: ConexaoConfig;

  constructor(config: ConexaoConfig) {
    this.config = config;
  }

  async testConnection(): Promise<boolean> {
    const db = await this._connect();
    await this._query(db, "SELECT 1 FROM RDB$DATABASE");
    await this._detach(db);
    return true;
  }

  async listTables(): Promise<string[]> {
    const db = await this._connect();
    // RDB$RELATIONS = catálogo de tabelas do Firebird (funciona em todas as versões)
    const rows = await this._query<{ RDB$RELATION_NAME: string }>(db, `
      SELECT TRIM(RDB$RELATION_NAME) AS "RDB$RELATION_NAME"
      FROM RDB$RELATIONS
      WHERE RDB$SYSTEM_FLAG = 0
        AND RDB$VIEW_BLR IS NULL
      ORDER BY RDB$RELATION_NAME
    `);
    await this._detach(db);
    return rows.map((r) => r["RDB$RELATION_NAME"].trim());
  }

  async listColumns(tableName: string): Promise<ColumnInfo[]> {
    const db = await this._connect();
    const rows = await this._query<Record<string, unknown>>(db, `
      SELECT
        TRIM(r.RDB$FIELD_NAME)            AS "name",
        TRIM(t.RDB$TYPE_NAME)             AS "dataType",
        r.RDB$NULL_FLAG                   AS "notNull"
      FROM RDB$RELATION_FIELDS r
      LEFT JOIN RDB$TYPES t
        ON t.RDB$FIELD_NAME = 'RDB$FIELD_TYPE'
       AND t.RDB$TYPE = (
         SELECT f.RDB$FIELD_TYPE
         FROM RDB$FIELDS f
         WHERE f.RDB$FIELD_NAME = r.RDB$FIELD_SOURCE
       )
      WHERE TRIM(r.RDB$RELATION_NAME) = '${tableName.toUpperCase()}'
      ORDER BY r.RDB$FIELD_POSITION
    `);
    await this._detach(db);
    return rows.map((r) => ({
      name: String(r["name"] ?? "").trim(),
      dataType: String(r["dataType"] ?? "UNKNOWN").trim(),
      nullable: !r["notNull"],
    }));
  }

  async executeQuery(sql: string): Promise<Record<string, unknown>[]> {
    const db = await this._connect();
    const rows = await this._query<Record<string, unknown>>(db, sql);
    await this._detach(db);
    return rows;
  }

  async close(): Promise<void> {
    // Firebird usa conexões por transação — fechamento é feito em cada operação
  }

  private _connect(): Promise<unknown> {
    return new Promise((resolve, reject) => {
      import("node-firebird").then((firebird) => {
        const options = {
          host: this.config.host,
          port: this.config.porta || 3050,
          database: this.config.database,
          user: this.config.usuario,
          password: this.config.senha,
          lowercase_keys: false,
          role: null,
          pageSize: 4096,
        };
        (firebird as any).default.attach(options, (err: Error, db: unknown) => {
          if (err) reject(err);
          else resolve(db);
        });
      });
    });
  }

  private _query<T>(db: unknown, sql: string): Promise<T[]> {
    return new Promise((resolve, reject) => {
      (db as any).query(sql, [], (err: Error, result: T[]) => {
        if (err) reject(err);
        else resolve(result || []);
      });
    });
  }

  private _detach(db: unknown): Promise<void> {
    return new Promise((resolve) => {
      (db as any).detach(() => resolve());
    });
  }
}
