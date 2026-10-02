import nodemailer from "nodemailer";

// Outgoing email through any SMTP account (e.g. Gmail with an app password: SMTP_HOST=smtp.gmail.com, SMTP_PORT=587).
// Not configured = email options are hidden. Credentials stay in .env.
export const mailConfigured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

export async function sendMail(opts: { to: string; subject: string; text: string; attachments?: { filename: string; content: Buffer }[] }) {
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transport.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, ...opts });
}
