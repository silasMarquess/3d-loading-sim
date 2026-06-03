import mysql from 'mysql2/promise';

async function main() {
  const connection = await mysql.createConnection({
    host: '127.0.0.1',
    port: 3307,
    user: 'erp_user',
    password: 'erp_password',
    database: 'erp_vendas'
  });

  const [clientes] = await connection.query('SELECT * FROM tb_cliente LIMIT 5');
  console.log('Clientes:', clientes);

  const [produtos] = await connection.query('SELECT * FROM tb_produto LIMIT 5');
  console.log('Produtos:', produtos);

  await connection.end();
}

main().catch(console.error);
