const nodemailer = require('nodemailer');

// Mailer abstraction: with SMTP_* env vars set it sends real email; without them
// (local dev / assessment demo) it logs the link to the server console so the
// verification and password-reset flows are still fully testable end to end.
let transporter = null;
if (process.env.SMTP_HOST) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
}

const sendMail = async ({ to, subject, text }) => {
  const from = process.env.MAIL_FROM || 'SkillSwap <no-reply@skillswap.dev>';
  if (!transporter) {
    console.log(`[mailer:dev] To: ${to}\n[mailer:dev] Subject: ${subject}\n[mailer:dev] ${text}`);
    return { devLogged: true };
  }
  return transporter.sendMail({ from, to, subject, text });
};

const clientUrl = () => (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0].trim();

const sendVerificationEmail = (user, rawToken) =>
  sendMail({
    to: user.email,
    subject: 'Verify your SkillSwap email',
    text: `Hi ${user.name}, verify your email: ${clientUrl()}/verify-email?token=${rawToken} (link expires in 24 hours)`,
  });

const sendPasswordResetEmail = (user, rawToken) =>
  sendMail({
    to: user.email,
    subject: 'Reset your SkillSwap password',
    text: `Hi ${user.name}, reset your password: ${clientUrl()}/reset-password?token=${rawToken} (link expires in 1 hour). If you did not request this, ignore this email.`,
  });

module.exports = { sendMail, sendVerificationEmail, sendPasswordResetEmail };
