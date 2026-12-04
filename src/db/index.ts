import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

type Db = NodePgDatabase<typeof schema>;
const g = globalThis as unknown as { __nnPool?: Pool; __nnDb?: Db };

export function getPool(): Pool {
  if (!g.__nnPool) {
    g.__nnPool = new Pool({ connectionString: env.databaseUrl(), max: 10 });
    // Ohne Handler würde ein Verbindungsabbruch im Leerlauf (z. B. Neustart von Postgres) den Prozess beenden.
    // Der Pool verwirft die tote Verbindung und baut bei Bedarf eine neue auf; das ist kein Fehler.
    g.__nnPool.on("error", (e) => console.warn("Datenbankverbindung im Leerlauf getrennt, wird neu aufgebaut:", e.message));
  }
  return g.__nnPool;
}

function real(): Db {
  return (g.__nnDb ??= drizzle(getPool(), { schema, casing: "snake_case" }));
}

/** Erst beim ersten Zugriff verbinden, damit "next build" ohne Datenbank läuft. */
export const db = new Proxy({} as Db, {
  get(_t, prop) {
    const target = real();
    const value = Reflect.get(target, prop, target);
    return typeof value === "function" ? value.bind(target) : value;
  },
});

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
