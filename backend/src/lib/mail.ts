import 'dotenv/config';
import nodemailer, { type Transporter } from 'nodemailer';

const host = process.env.SMTP_HOST?.trim();
const port = process.env.SMTP_PORT?.trim();
const user = process.env.SMTP_USER?.trim();
const password = process.env.SMTP_APP_PASSWORD?.trim();
const secureFlag = process.env.SMTP_SECURE?.trim().toLowerCase();

const transporter: Transporter | null =
  host && port && user && password
    ? nodemailer.createTransport({
        host,
        port: Number(port),
        secure: secureFlag === 'true' || secureFlag === '1',
        auth: { user, pass: password },
      })
    : null;

export function isMailConfigured(): boolean {
  return transporter !== null;
}

export async function sendResetCode(email: string, code: string): Promise<void> {
  if (!transporter) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[Armonía] Código de restablecimiento para ${email}: ${code}`);
    }
    return;
  }

  const fromName = process.env.MAIL_FROM_NAME?.trim() || 'Armonía';
  await transporter.sendMail({
    from: `"${fromName}" <${user ?? 'no-reply@localhost'}>`,
    to: email,
    subject: 'Tu código de restablecimiento de Armonía',
    text: `Tu código de restablecimiento es ${code}. Expira en 15 minutos. Si no lo solicitaste, ignora este correo.`,
    html: `<p>Tu código de restablecimiento de Armonía es <strong>${code}</strong>.</p><p>Expira en 15 minutos. Si no lo solicitaste, ignora este correo.</p>`,
  });
}
