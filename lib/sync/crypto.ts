/**
 * Criptografia AES-256-GCM para credenciais de banco de dados externo.
 *
 * As senhas são criptografadas antes de salvar no nosso banco (campo config JSONB)
 * e descriptografadas em memória somente quando necessário para a conexão.
 *
 * Requer variável de ambiente: ENCRYPTION_KEY (string de 32+ caracteres)
 */

import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

function getKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  if (!key || key.length < 32) {
    throw new Error("ENCRYPTION_KEY deve ter pelo menos 32 caracteres no .env");
  }
  return Buffer.from(key.slice(0, 32), "utf-8");
}

/**
 * Criptografa um texto simples.
 * Retorna string no formato: "iv:tag:ciphertext" (tudo em hex).
 */
export function encrypt(plaintext: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf-8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Descriptografa uma string no formato "iv:tag:ciphertext".
 */
export function decrypt(encryptedStr: string): string {
  if (!encryptedStr.includes(":")) {
    // Fallback para senha não criptografada (migração gradual)
    return encryptedStr;
  }
  const [ivHex, tagHex, cipherHex] = encryptedStr.split(":");
  const iv = Buffer.from(ivHex, "hex");
  const tag = Buffer.from(tagHex, "hex");
  const ciphertext = Buffer.from(cipherHex, "hex");

  const decipher = crypto.createDecipheriv(ALGORITHM, getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf-8");
}

/** Alias para uso no orderSync */
export function decryptCredentials(encryptedSenha: string): string {
  return decrypt(encryptedSenha);
}
