import mysql from 'mysql2/promise';

async function main() {
  const connection = await mysql.createConnection({
    host: '127.0.0.1',
    port: 3307,
    user: 'erp_user',
    password: 'erp_password',
    database: 'erp_vendas'
  });

  const clientes = [
    '88e9b983-d117-4517-b47f-0e78f30ad1c4',
    '90189bfc-6d47-4581-a058-641c5f541443',
    '9a0b11c1-5e32-4e09-99a8-ba6e884d5049'
  ];

  const produtos = [
    '8d679cd8-1c69-41d8-a82b-8242d67bb04f',
    'e921d624-2af6-4929-b101-316f02e0eeb4',
    'f4989129-6d88-4e07-bc0f-fd1890bd82a3'
  ];

  // Inserir 3 pedidos
  for (let i = 1; i <= 3; i++) {
    const [result] = await connection.query(
      `INSERT INTO tb_pedido (data_emissao, cod_cliente, status_pedido, observacoes) VALUES (NOW(), ?, 'faturado', ?)`
      , [clientes[i-1], `Pedido mock ${i}`]
    );
    const pedidoId = (result as any).insertId;

    // Inserir 2 itens por pedido
    for (let j = 1; j <= 2; j++) {
      const prodId = produtos[(i + j) % 3];
      const qtde = Math.floor(Math.random() * 50) + 10;
      await connection.query(
        `INSERT INTO tb_pedido_item (num_pedido, cod_produto, qtde) VALUES (?, ?, ?)`
        , [pedidoId, prodId, qtde]
      );
    }
    console.log(`Pedido ${pedidoId} inserido com sucesso!`);
  }

  await connection.end();
}

main().catch(console.error);
