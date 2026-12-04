import { readFileSync } from "node:fs";

/** Liest NAME oder den Inhalt der Datei aus NAME_FILE (Docker Secrets). */
function read(name: string): string {
  const file = process.env[`${name}_FILE`];
  return (file ? readFileSync(file, "utf8") : process.env[name] ?? "").trim();
}

function required(name: string): string {
  const v = read(name);
  if (!v) throw new Error(`${name} fehlt. Bitte in der .env eintragen (siehe .env.example).`);
  return v;
}

export const env = {
  databaseUrl: () => {
    const url = read("DATABASE_URL");
    if (url) return url;
    const pw = encodeURIComponent(required("POSTGRES_PASSWORD"));
    return `postgres://napfnotiz:${pw}@${process.env.POSTGRES_HOST || "db"}:5432/napfnotiz`;
  },
  secretKey: () => {
    const k = required("SECRET_KEY");
    if (k.length < 32) throw new Error("SECRET_KEY ist zu kurz (mindestens 32 Zeichen, siehe .env.example).");
    return k;
  },
  /** Immer nur Protokoll, Host und Port, so wie der Browser sie meldet (klein geschrieben, ohne Pfad und Standardport). */
  baseUrl: () => {
    const raw = required("BASE_URL");
    const url = URL.canParse(raw) ? new URL(raw) : null;
    if (!url || !/^https?:$/.test(url.protocol)) throw new Error("BASE_URL muss mit https:// beginnen, z. B. https://napfnotiz.example.de");
    return url.origin;
  },
  trustedProxies: () => (process.env.TRUSTED_PROXIES ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  timezone: () => process.env.TIMEZONE || "Europe/Berlin",
  setupToken: () => read("SETUP_TOKEN"),
  smtp: () => ({
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    security: process.env.SMTP_SECURITY || "starttls",
    user: process.env.SMTP_USER || "",
    password: read("SMTP_PASSWORD"),
    from: process.env.SMTP_FROM || "",
  }),
  reminderDays: () => {
    const days = (process.env.REMINDER_DAYS || "30,7,1").split(",").map((d) => Number(d.trim()));
    return days.every((d) => Number.isInteger(d) && d >= 0 && d <= 365) ? days : [30, 7, 1];
  },
  opffContact: () => process.env.OPFF_CONTACT || "",
  version: () => process.env.APP_VERSION || "dev",
  gitSha: () => (process.env.GIT_SHA || "").slice(0, 7),
};
