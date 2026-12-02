"use client";
import type { Rating } from "@/db/schema";

/** Bewusst schmal: keine Notizen, Fotos, Vorsorge oder Nutzerdaten auf dem Gerät. */
export type Snapshot = {
  at: string;
  pets: { id: string; name: string; species: string }[];
  foods: { id: string; name: string; brand: string | null; codes: string[]; ratings: Record<string, Rating> }[];
};

function open(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const r = indexedDB.open("napfnotiz", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("data");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const d = await open();
    try {
      return await new Promise<T>((ok, fail) => {
        const tx = d.transaction("data", mode);
        const r = fn(tx.objectStore("data"));
        tx.oncomplete = () => ok(r.result);
        tx.onerror = tx.onabort = () => fail(tx.error);
      });
    } finally { d.close(); }
  } catch { return undefined; } // z. B. privater Modus
}

export const readOffline = () => run<Snapshot | undefined>("readonly", (s) => s.get("snapshot"));
let latest = 0;
export const clearOffline = () => {
  latest++; // noch laufende Abfragen verwerfen
  return run("readwrite", (s) => s.clear());
};

/** Holt den aktuellen Stand. Ohne gültige Anmeldung (abgemeldet, gesperrt) wird der gespeicherte gelöscht. */
export async function syncOffline(): Promise<"ok" | "cleared" | "offline"> {
  const mine = ++latest;
  try {
    const res = await fetch("/api/offline", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (res.status === 401) { await clearOffline(); return "cleared"; }
    if (!res.ok) return "offline";
    const data = (await res.json()) as Snapshot;
    // Eine ältere Antwort darf eine neuere nicht überschreiben.
    if (mine === latest) await run("readwrite", (s) => s.put(data, "snapshot"));
    return "ok";
  } catch { return "offline"; }
}
