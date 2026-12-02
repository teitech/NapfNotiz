import "server-only";
import path from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { getPool } from "@/db";
import { env } from "./env";
import { startReminderLoop } from "./reminder-loop";

/** Läuft einmal vor der ersten Anfrage: Konfiguration prüfen, Datenbank auf den neuen Stand bringen. */
export async function start() {
  try {
    env.secretKey();
    env.baseUrl();
    const client = await getPool().connect();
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
