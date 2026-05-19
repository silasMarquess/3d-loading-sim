import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";

const productData = [
  {
    sku: "COLCHAO-SOLTEIRO-D28",
    descricao: "Colchão Espuma D28 Solteiro",
    comprimentoUtil: "188",
    larguraUtil: "88",
    alturaUtil: "14",
    pesoKg: "10",
  },
  {
    sku: "COLCHAO-SOLTEIRO-D33",
    descricao: "Colchão Espuma D33 Solteiro",
    comprimentoUtil: "188",
    larguraUtil: "88",
    alturaUtil: "17",
    pesoKg: "12",
  },
  {
    sku: "COLCHAO-SOLTEIRO-D45",
    descricao: "Colchão Espuma D45 Solteiro",
    comprimentoUtil: "188",
    larguraUtil: "88",
    alturaUtil: "20",
    pesoKg: "15",
  },
  {
    sku: "COLCHAO-SOLTEIRO-MOLAS",
    descricao: "Colchão Molas Ensacadas Solteiro",
    comprimentoUtil: "188",
    larguraUtil: "88",
    alturaUtil: "25",
    pesoKg: "18",
  },
  {
    sku: "COLCHAO-CASAL-D28",
    descricao: "Colchão Espuma D28 Casal",
    comprimentoUtil: "188",
    larguraUtil: "138",
    alturaUtil: "14",
    pesoKg: "15",
  },
  {
    sku: "COLCHAO-CASAL-D33",
    descricao: "Colchão Espuma D33 Casal",
    comprimentoUtil: "188",
    larguraUtil: "138",
    alturaUtil: "17",
    pesoKg: "18",
  },
  {
    sku: "COLCHAO-CASAL-D45",
    descricao: "Colchão Espuma D45 Casal",
    comprimentoUtil: "188",
    larguraUtil: "138",
    alturaUtil: "20",
    pesoKg: "22",
  },
  {
    sku: "COLCHAO-CASAL-MOLAS",
    descricao: "Colchão Molas Ensacadas Casal",
    comprimentoUtil: "188",
    larguraUtil: "138",
    alturaUtil: "26",
    pesoKg: "25",
  },
  {
    sku: "COLCHAO-QUEEN-MOLAS",
    descricao: "Colchão Queen Molas Ensacadas",
    comprimentoUtil: "198",
    larguraUtil: "158",
    alturaUtil: "30",
    pesoKg: "30",
  },
  {
    sku: "COLCHAO-KING-MOLAS",
    descricao: "Colchão King Molas Ensacadas",
    comprimentoUtil: "203",
    larguraUtil: "193",
    alturaUtil: "32",
    pesoKg: "35",
  },
  {
    sku: "TRAVESSEIRO-NASA",
    descricao: "Travesseiro Nasa Viscoelástico",
    comprimentoUtil: "50",
    larguraUtil: "70",
    alturaUtil: "12",
    pesoKg: "1.5",
  },
  {
    sku: "TRAVESSEIRO-FIBRA",
    descricao: "Travesseiro Fibra Siliconada",
    comprimentoUtil: "50",
    larguraUtil: "70",
    alturaUtil: "15",
    pesoKg: "1",
  },
  {
    sku: "PROTETOR-SOLTEIRO",
    descricao: "Protetor de Colchão Solteiro",
    comprimentoUtil: "188",
    larguraUtil: "88",
    alturaUtil: "1",
    pesoKg: "0.5",
  },
  {
    sku: "PROTETOR-CASAL",
    descricao: "Protetor de Colchão Casal",
    comprimentoUtil: "188",
    larguraUtil: "138",
    alturaUtil: "1",
    pesoKg: "0.8",
  },
  {
    sku: "BASE-BOX-SOLTEIRO",
    descricao: "Base Box Solteiro",
    comprimentoUtil: "188",
    larguraUtil: "88",
    alturaUtil: "30",
    pesoKg: "20",
  },
  {
    sku: "BASE-BOX-CASAL",
    descricao: "Base Box Casal",
    comprimentoUtil: "188",
    larguraUtil: "138",
    alturaUtil: "30",
    pesoKg: "30",
  },
  {
    sku: "CABECEIRA-SOLTEIRO",
    descricao: "Cabeceira Solteiro",
    comprimentoUtil: "10",
    larguraUtil: "90",
    alturaUtil: "120",
    pesoKg: "8",
  },
  {
    sku: "CABECEIRA-CASAL",
    descricao: "Cabeceira Casal",
    comprimentoUtil: "10",
    larguraUtil: "140",
    alturaUtil: "120",
    pesoKg: "12",
  },
  {
    sku: "SAIA-BOX-SOLTEIRO",
    descricao: "Saia para Box Solteiro",
    comprimentoUtil: "188",
    larguraUtil: "88",
    alturaUtil: "30",
    pesoKg: "0.5",
  },
  {
    sku: "SAIA-BOX-CASAL",
    descricao: "Saia para Box Casal",
    comprimentoUtil: "188",
    larguraUtil: "138",
    alturaUtil: "30",
    pesoKg: "0.7",
  }
];

async function main() {
  console.log("Seeding products...");
  
  // Clear existing products to avoid SKU conflicts if needed
  // await db.delete(products);
  
  try {
    await db.insert(products).values(productData as any);
    console.log("Seed completed successfully!");
  } catch (error) {
    console.error("Error seeding products:", error);
  }
}

main().catch(console.error);
