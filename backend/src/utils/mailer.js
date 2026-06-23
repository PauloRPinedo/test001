const nodemailer = require('nodemailer');
const logger = require('./logger');

let transporter = null;
let mode = 'console';

if (process.env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host:   process.env.SMTP_HOST,
    port:   parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth:   process.env.SMTP_USER ? {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    } : undefined,
  });
  mode = 'smtp';
  logger.info('Mailer: SMTP configured', { host: process.env.SMTP_HOST, port: process.env.SMTP_PORT });
} else {
  logger.warn('Mailer: SMTP_HOST not set — emails will be logged to console only.');
}

const FROM = process.env.SMTP_FROM || 'CodeLab Explorer <no-reply@codelab.edu>';

async function sendMail({ to, subject, text, html }) {
  if (mode === 'console') {
    logger.info('Mailer (dev mode) would send email', { to, subject, text });
    return { delivered: false, mode };
  }
  await transporter.sendMail({ from: FROM, to, subject, text, html });
  return { delivered: true, mode };
}

async function sendPasswordResetEmail({ to, resetUrl }) {
  const subject = 'Redefinir sua senha — CodeLab Explorer';
  const text = `Você solicitou a redefinição de senha.\n\nAcesse o link abaixo para criar uma nova senha (válido por 1 hora):\n\n${resetUrl}\n\nSe não foi você, ignore este email.`;
  const html = `
    <div style="font-family: system-ui, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px;">
      <h2 style="color: #7c3aed;">Redefinir sua senha</h2>
      <p>Você solicitou a redefinição da senha da sua conta no <strong>CodeLab Explorer</strong>.</p>
      <p>Clique no botão abaixo para criar uma nova senha. O link expira em <strong>1 hora</strong>.</p>
      <p style="margin: 28px 0;">
        <a href="${resetUrl}" style="background: linear-gradient(135deg, #7c3aed, #2563eb); color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">Redefinir senha</a>
      </p>
      <p style="color: #666; font-size: 13px;">Se não foi você, ignore este email. Sua senha continua segura.</p>
      <p style="color: #999; font-size: 12px; word-break: break-all;">Link direto: ${resetUrl}</p>
    </div>`;
  return sendMail({ to, subject, text, html });
}

module.exports = { sendMail, sendPasswordResetEmail, mode };
