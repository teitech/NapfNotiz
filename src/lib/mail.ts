import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "./env";

const g = globalThis as unknown as { __nnMail?: Transporter };

export function mailConfigured(): boolean {
  const s = env.smtp();
  return !!(s.host && s.from);
}

/** Wirft einen Fehler, wenn der Mailserver die Nachricht nicht annimmt. */
export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const s = env.smtp();
  if (!s.host || !s.from) throw new Error("SMTP ist nicht eingerichtet");
  g.__nnMail ??= nodemailer.createTransport({
    host: s.host,
    port: s.port,
    secure: s.security === "ssl",
    requireTLS: s.security === "starttls",
    ignoreTLS: s.security === "none",
    auth: s.user ? { user: s.user, pass: s.password } : undefined,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  });
  // Zieladresse als Objekt: wird nie als Adressliste interpretiert.
  await g.__nnMail.sendMail({ from: s.from, to: { name: "", address: to }, subject: subject.replace(/[\r\n]+/g, " "), text });
}
