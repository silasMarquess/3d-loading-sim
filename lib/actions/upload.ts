"use server";

import { r2Client, R2_BUCKET_NAME } from "@/lib/r2";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSession } from "@/lib/auth/session";

export async function uploadVehicleImage(formData: FormData): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Não autenticado" };
    }

    const file = formData.get("file") as File;
    if (!file) {
      return { success: false, error: "Nenhum arquivo enviado" };
    }

    if (!file.type.startsWith("image/")) {
      return { success: false, error: "Apenas imagens são permitidas" };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    
    // Create unique filename using timestamp and original name extension
    const extension = file.name.split('.').pop() || 'png';
    const filename = `veiculos/${session.empresaId}/${Date.now()}.${extension}`;

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: filename,
      Body: buffer,
      ContentType: file.type,
    });

    await r2Client.send(command);

    // Return the proxied URL
    const url = `/api/images/${filename}`;
    
    return { success: true, url };
  } catch (error) {
    console.error("Erro ao fazer upload da imagem:", error);
    return { success: false, error: "Erro ao fazer upload da imagem" };
  }
}

export async function uploadLogoImage(formData: FormData): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const session = await getSession();
    if (!session) {
      return { success: false, error: "Não autenticado" };
    }

    const file = formData.get("file") as File;
    if (!file) {
      return { success: false, error: "Nenhum arquivo enviado" };
    }

    if (!file.type.startsWith("image/")) {
      return { success: false, error: "Apenas imagens são permitidas" };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    
    const extension = file.name.split('.').pop() || 'png';
    const filename = `logos/${session.empresaId}/${Date.now()}.${extension}`;

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET_NAME,
      Key: filename,
      Body: buffer,
      ContentType: file.type,
    });

    await r2Client.send(command);

    const url = `/api/images/${filename}`;
    
    return { success: true, url };
  } catch (error) {
    console.error("Erro ao fazer upload do logo:", error);
    return { success: false, error: "Erro ao fazer upload do logo" };
  }
}
