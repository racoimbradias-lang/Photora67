import { sendMail } from "./mailer";
import { createToken } from "./tokens";

const base = () => process.env.APP_URL ?? "http://localhost:3000";

export async function sendVerification(userId: string, email: string, name: string) {
  const token = await createToken(userId, "verify", 60 * 24);
  await sendMail(
    email,
    "Confirme seu e-mail no Photora",
    `Olá, ${name}.\n\nPara confirmar seu e-mail, abra o link abaixo (válido por 24 horas):\n${base()}/verify/${token}\n\nSe você não criou uma conta no Photora, ignore esta mensagem.`,
  );
}

export async function sendReset(userId: string, email: string, name: string) {
  const token = await createToken(userId, "reset", 30);
  await sendMail(
    email,
    "Redefinir sua senha do Photora",
    `Olá, ${name}.\n\nPara criar uma nova senha, abra o link abaixo (válido por 30 minutos):\n${base()}/reset/${token}\n\nSe você não pediu a troca, ignore esta mensagem. Sua senha continua a mesma.`,
  );
}
