import { Client } from 'pg';
const client = new Client({ connectionString: 'postgresql://dev:182520@localhost:5432/db-3dsim' });
await client.connect();
await client.query('ALTER TABLE "vehicles" ADD COLUMN "consumo_medio" numeric;');
console.log('Column added');
await client.end();
