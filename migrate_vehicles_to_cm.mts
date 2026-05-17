import { db } from './lib/db/index.js';
import { vehicles } from './lib/db/schema.js';

async function main() {
  const allVehicles = await db.select().from(vehicles);
  
  console.log("=== Veículos ANTES ===");
  for (const v of allVehicles) {
    console.log(`  ${v.descricao}: C=${v.comprimentoUtil} L=${v.larguraUtil} A=${v.alturaUtil}`);
  }

  // Veículos com valores > 1000 estão em mm — converter para cm
  for (const v of allVehicles) {
    const c = Number(v.comprimentoUtil);
    const l = Number(v.larguraUtil);
    const a = Number(v.alturaUtil);
    
    if (c > 1000 || l > 1000 || a > 1000) {
      const newC = (c / 10).toString();
      const newL = (l / 10).toString();
      const newA = (a / 10).toString();
      
      console.log(`\n  Convertendo "${v.descricao}": ${c}mm→${newC}cm, ${l}mm→${newL}cm, ${a}mm→${newA}cm`);
      
      const { eq } = await import('drizzle-orm');
      await db.update(vehicles)
        .set({ comprimentoUtil: newC, larguraUtil: newL, alturaUtil: newA })
        .where(eq(vehicles.id, v.id));
    }
  }

  const after = await db.select().from(vehicles);
  console.log("\n=== Veículos DEPOIS ===");
  for (const v of after) {
    console.log(`  ${v.descricao}: C=${v.comprimentoUtil}cm L=${v.larguraUtil}cm A=${v.alturaUtil}cm`);
  }
  
  process.exit(0);
}

main().catch(console.error);
