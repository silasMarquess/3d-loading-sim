import { r2Client, R2_BUCKET_NAME } from "../lib/r2";
import { ListObjectsV2Command, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

async function testR2() {
  console.log("Iniciando teste de conexão com R2...");
  console.log("Bucket:", R2_BUCKET_NAME);
  
  try {
    // 1. List Objects
    console.log("1. Tentando listar objetos...");
    const listCommand = new ListObjectsV2Command({ Bucket: R2_BUCKET_NAME, MaxKeys: 5 });
    const listResponse = await r2Client.send(listCommand);
    console.log("✅ Conexão estabelecida! Arquivos encontrados:", listResponse.Contents?.length || 0);
    
    // 2. Put Object (Test Upload)
    const testKey = "test-connection-" + Date.now() + ".txt";
    console.log("2. Tentando fazer upload de um arquivo de teste:", testKey);
    const putCommand = new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: testKey,
      Body: "Teste de conexao R2 - " + new Date().toISOString(),
      ContentType: "text/plain",
    });
    await r2Client.send(putCommand);
    console.log("✅ Upload concluído com sucesso!");

    // 3. Delete Object (Cleanup)
    console.log("3. Tentando apagar o arquivo de teste...");
    const deleteCommand = new DeleteObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: testKey,
    });
    await r2Client.send(deleteCommand);
    console.log("✅ Arquivo apagado com sucesso!");

    console.log("🎉 TODOS OS TESTES PASSARAM! A INTEGRAÇÃO COM O CLOUDFLARE R2 ESTÁ PERFEITA.");

  } catch (err) {
    console.error("❌ Erro durante o teste:");
    console.error(err);
  }
}

testR2();
