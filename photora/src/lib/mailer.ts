import nodemailer from "nodemailer";

let transport: nodemailer.Transporter | null = null;

// Em produção, SMTP_URL é obrigatório. Em desenvolvimento, sem SMTP_URL, o e-mail aparece no terminal.
export async function sendMail(to: string, subject: string, text: string) {
  if (!process.env.SMTP_URL) {
    if (process.env.NODE_ENV === "production") throw new Error("SMTP_URL não configurado.");
    console.log(`\n[e-mail de desenvolvimento]\nPara: ${to}\nAssunto: ${subject}\n\n${text}\n`);
    return;
  }
  transport ??= nodemailer.createTransport(process.env.SMTP_URL);
  await transport.sendMail({ from: process.env.MAIL_FROM ?? "Photora <no-reply@localhost>", to, subject, text });
}
