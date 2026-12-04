import "server-only";
import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { getPool } from "@/db";
import { env } from "./env";
import { startReminderLoop } from "./reminder-loop";

// Postgres startet beim ersten Mal zweimal (Initialisierung, dann richtig); so lange warten statt abbrechen.
const TRANSIENT = new Set(["57P03", "ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "EAI_AGAIN", "ETIMEDOUT"]);
async function connectWithRetry(tries = 30) {
  for (let i = 1; ; i++) {
    try {
      return await getPool().connect();
    } catch (e) {
      const err = e as { code?: string; message?: string };
      const transient = TRANSIENT.has(err.code ?? "") || /Connection terminated/i.test(err.message ?? "");
      if (i >= tries || !transient) throw e;
      if (i === 1) console.log("Warte auf die Datenbank …");
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

/** Läuft einmal vor der ersten Anfrage: Konfiguration prüfen, Datenbank auf den neuen Stand bringen. */
export async function start() {
  try {
    env.secretKey();
    env.baseUrl();
    const client = await connectWithRetry();
    try {
      // Sperre, falls versehentlich zwei Container gleichzeitig starten
      await client.query("select pg_advisory_lock(7216002)");
      await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), "drizzle") });
      await client.query("insert into settings (id) values (1) on conflict do nothing");
    } finally {
      await client.query("select pg_advisory_unlock(7216002)").catch(() => {});
      client.release();
    }
  } catch (e) {
    console.error("Start abgebrochen:", (e as Error).message);
    process.exit(1);
  }
  startReminderLoop();
}
