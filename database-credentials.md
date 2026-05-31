# 🔑 Credenciais dos Bancos de Dados de Teste

Este documento centraliza as credenciais de acesso aos bancos de dados locais e de teste utilizados no desenvolvimento e validação do sistema de cubagem 3D.

---

## 🐘 1. Banco de Dados Principal da Aplicação (PostgreSQL)

Este é o banco de dados principal onde residem as tabelas da aplicação, como `empresas`, `produtos`, `clientes`, `veículos`, `pedidos`, etc.

| Parâmetro | Valor |
| :--- | :--- |
| **SGBD** | PostgreSQL |
| **Host** | `localhost` (ou `127.0.0.1`) |
| **Porta** | `5432` |
| **Usuário** | `dev` |
| **Senha** | `182520` |
| **Banco de Dados** | `db-3dsim` |
| **URL de Conexão** | `postgresql://dev:182520@localhost:5432/db-3dsim` |

### 🛠️ Comando para conectar via CLI (psql)
```bash
psql postgresql://dev:182520@localhost:5432/db-3dsim
```

---

## 🐳 2. Bancos de Teste de Integração ERP (Docker)

Esses bancos de dados rodam via Docker Compose dentro do diretório `docker/erp-tests/` e são utilizados para validar o fluxo de importação e sincronização automática de pedidos a partir de diferentes ERPs.

### 🐬 MySQL
Simula um ERP legado cujo banco é relacional MySQL.

| Parâmetro | Valor |
| :--- | :--- |
| **SGBD** | MySQL 8.0 |
| **Host** | `localhost` |
| **Porta Externa** | `3307` |
| **Porta Interna** | `3306` |
| **Banco de Dados** | `erp_vendas` |
| **Usuário** | `erp_user` |
| **Senha** | `erp_password` |
| **Usuário Administrativo** | `root` |
| **Senha Root** | `rootpassword` |

#### 🛠️ Comando para conectar via CLI (mysql)
```bash
mysql -h 127.0.0.1 -P 3307 -u erp_user -perp_password erp_vendas
```

---

### 🔌 Microsoft SQL Server
Simula um ERP cujo banco de dados é Microsoft SQL Server.

| Parâmetro | Valor |
| :--- | :--- |
| **SGBD** | SQL Server 2022 |
| **Host** | `localhost` |
| **Porta Externa** | `1434` |
| **Porta Interna** | `1433` |
| **Banco de Dados** | `erp_vendas_db` |
| **Usuário (Admin)** | `sa` |
| **Senha** | `ErpPassword123!` |

#### 🛠️ Comando para conectar via CLI (sqlcmd)
```bash
sqlcmd -S localhost,1434 -U sa -P 'ErpPassword123!'
```

---

## 🚀 Como subir os bancos de dados de teste (Docker)

Para iniciar os containers dos bancos de dados MySQL e SQL Server para os testes de integração, execute o seguinte comando na raiz do projeto:

```bash
docker compose -f docker/erp-tests/docker-compose.yml up -d
```

Para parar os containers mantendo os volumes de dados:

```bash
docker compose -f docker/erp-tests/docker-compose.yml down
```
