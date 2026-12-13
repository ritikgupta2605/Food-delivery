import mail from "nodemailer";
import { env } from "./config.js";

export async function sendMail(message) {
  const brevo = env.BREVO_API_KEY;
  if (!brevo && !env.RESEND_API_KEY) {
    if (!env.SMTP_URL) throw Error("Missing mail transport");
    return mail.createTransport(env.SMTP_URL, { connectionTimeout: 10000, socketTimeout: 15000 }).sendMail(message);
  }
  const result = await fetch(brevo ? "https://api.brevo.com/v3/smtp/email" : "https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: {
      "Content-Type": "application/json",
      ...(brevo ? { "api-key": brevo } : { Authorization: "Bearer " + env.RESEND_API_KEY }),
    },
    body: JSON.stringify(brevo ? {
      sender: { name: "Tasty Burger", email: message.from },
      to: [{ email: message.to }],
      subject: message.subject,
      textContent: message.text,
    } : message),
  });
  if (!result.ok) throw Error("Email rejected");
}
