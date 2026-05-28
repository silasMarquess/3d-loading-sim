/**
 * Interface comum para todos os conectores de banco externo.
 * Cada driver (SQL Server, MySQL, PostgreSQL, Oracle, Firebird)
 * implementa esta interface para que o motor de sync seja agnóstico ao banco.
 */

export interface ColumnInfo {
  name: string;
  dataType: string;
  nullable: boolean;
}

export interface DbConnector {
  /** Testa se a conexão está funcionando. Retorna true ou lança exceção. */
  testConnection(): Promise<boolean>;
  /** Lista todas as tabelas disponíveis no banco. */
  listTables(): Promise<string[]>;
  /** Lista colunas de uma tabela específica. */
  listColumns(tableName: string): Promise<ColumnInfo[]>;
  /** Executa uma query SQL e retorna as linhas resultantes. */
  executeQuery(sql: string): Promise<Record<string, unknown>[]>;
  /** Fecha a conexão / libera o pool. */
  close(): Promise<void>;
}

// ─── Config de conexão tipada ─────────────────────────────────────────────────

export type TipoBanco = "sqlserver" | "postgresql" | "mysql" | "oracle" | "firebird";

export interface ConexaoConfig {
  tipoBanco: TipoBanco;
  host: string;
  porta: number;
  database: string;
  usuario: string;
  /** Senha em plaintext — descriptografada antes de passar aqui */
  senha: string;
  /** Opções extras por banco */
  opcoes?: Record<string, unknown>;
}

// ─── Factory ──────────────────────────────────────────────────────────────────

export async function createConnector(config: ConexaoConfig): Promise<DbConnector> {
  switch (config.tipoBanco) {
    case "sqlserver": {
      const { SqlServerConnector } = await import("./sqlserver");
      return new SqlServerConnector(config);
    }
    case "postgresql": {
      const { PostgresConnector } = await import("./postgres");
      return new PostgresConnector(config);
    }
    case "mysql": {
      const { MySqlConnector } = await import("./mysql");
      return new MySqlConnector(config);
    }
    case "firebird": {
      const { FirebirdConnector } = await import("./firebird");
      return new FirebirdConnector(config);
    }
    case "oracle": {
      const { OracleConnector } = await import("./oracle");
      return new OracleConnector(config);
    }
    default:
      throw new Error(`Tipo de banco não suportado: ${(config as ConexaoConfig).tipoBanco}`);
  }
}
