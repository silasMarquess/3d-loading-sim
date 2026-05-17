import { db } from "./lib/db";
import { vehicles, products } from "./lib/db/schema";
async function run() {
  await db.insert(vehicles).values({
    descricao: "Caminhão Baú (Teste)",
    comprimentoUtil: "5000",
    larguraUtil: "2200",
    alturaUtil: "2200",
    capacidadeKg: "3500",
  });
  const prods = await db.select().from(products);
  if (prods.length === 0) {
    await db.insert(products).values({
      sku: "COLX-01",
      descricao: "Colchão Solteiro (Teste)",
      comprimentoUtil: "1880",
      larguraUtil: "880",
      alturaUtil: "200",
      pesoKg: "15",
    });
  }
  console.log("Mock data inserted!");
  process.exit(0);
}
run();
