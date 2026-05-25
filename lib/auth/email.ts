import nodemailer from "nodemailer";

const APP_NAME = "3D-Loading";

// Transporter Gmail via SMTP
// Requer: GMAIL_USER e GMAIL_APP_PASSWORD no .env
// Gere a senha em: myaccount.google.com → Segurança → Senhas de app
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

const IS_DEV = process.env.NODE_ENV !== "production";

export async function sendVerificationEmail(
  email: string,
  nomeFantasia: string,
  code: string
): Promise<void> {
  // Sempre loga no console — útil para debug
  console.log("\n========================================");
  console.log("📧  Código de verificação");
  console.log(`   Para:    ${email}`);
  console.log(`   Empresa: ${nomeFantasia}`);
  console.log(`   Código:  \x1b[33m${code}\x1b[0m  ← use este código`);
  console.log("========================================\n");

  // Se Gmail não estiver configurado, apenas loga (modo console)
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.warn("⚠️  GMAIL_USER ou GMAIL_APP_PASSWORD não configurados. E-mail não enviado.");
    return;
  }

  await transporter.sendMail({
    from: `${APP_NAME} <${process.env.GMAIL_USER}>`,
    to: email,
    subject: `${code} — Confirme seu e-mail no ${APP_NAME}`,
    html: `
      <!DOCTYPE html>
      <html lang="pt-BR">
        <head><meta charset="UTF-8" /></head>
        <body style="font-family: sans-serif; background: #f4f4f5; padding: 40px 0;">
          <div style="max-width: 480px; margin: 0 auto; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08);">
            <div style="background: linear-gradient(135deg, #ea580c, #c2410c); padding: 32px 40px;">
              <h1 style="color: #fff; margin: 0; font-size: 22px; font-weight: 700;">${APP_NAME}</h1>
              <p style="color: rgba(255,255,255,0.8); margin: 4px 0 0; font-size: 13px;">Gestão de Cubagem 3D</p>
            </div>
            <div style="padding: 40px;">
              <p style="color: #374151; font-size: 15px; margin: 0 0 8px;">Olá, <strong>${nomeFantasia}</strong>!</p>
              <p style="color: #6b7280; font-size: 14px; margin: 0 0 32px;">
                Use o código abaixo para confirmar o seu e-mail.<br/>
                Ele é válido por <strong>15 minutos</strong>.
              </p>
              <div style="background: #f9fafb; border: 2px solid #e5e7eb; border-radius: 10px; padding: 24px; text-align: center;">
                <span style="font-size: 40px; font-weight: 800; letter-spacing: 12px; color: #ea580c;">${code}</span>
              </div>
              <p style="color: #9ca3af; font-size: 12px; margin: 24px 0 0; text-align: center;">
                Se você não solicitou este código, ignore este e-mail.
              </p>
            </div>
            <div style="background: #f9fafb; padding: 16px 40px; text-align: center; border-top: 1px solid #f0f0f0;">
              <p style="color: #9ca3af; font-size: 11px; margin: 0;">© ${new Date().getFullYear()} ${APP_NAME}</p>
            </div>
          </div>
        </body>
      </html>
    `,
  });
}
