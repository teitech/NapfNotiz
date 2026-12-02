import "server-only";
import { randomUUID } from "node:crypto";
import { asc, eq, sql } from "drizzle-orm";
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from "fflate";
import { z } from "zod";
import { db, type Tx } from "@/db";
import { careEntries, foodBarcodes, foodRatings, foods, pets, photos } from "@/db/schema";
import { normalizeBarcode } from "./barcode";
import { isIsoDate, todayIn } from "./dates";
import { env } from "./env";
import { processPhoto } from "./photos";
import { FOOD_KINDS, RATINGS, SPECIES_KEYS } from "./species";

const VERSION = 1;
const MAX_UNPACKED = 1024 * 1024 * 1024;
const MAX_ENTRY = 50 * 1024 * 1024;
const MAX_ENTRIES = 20_000;

/* ---------- Export ---------- */

/** Excel & Co. führen Zellen aus, die mit diesen Zeichen beginnen. Ein Apostroph davor verhindert das. */
export function csvCell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const csv = (head: string[], rows: unknown[][]) => strToU8("﻿" + [head, ...rows].map((r) => r.map(csvCell).join(";")).join("\r\n") + "\r\n");

export async function buildExport(): Promise<Uint8Array> {
  // Ein einheitlicher Stand über alle Tabellen
  const d = await db.transaction(
    async (tx) => ({
      pets: await tx.select().from(pets).orderBy(asc(pets.createdAt)),
      foods: await tx.select().from(foods).orderBy(asc(foods.createdAt)),
      barcodes: await tx.select().from(foodBarcodes),
      ratings: await tx.select().from(foodRatings).orderBy(asc(foodRatings.ratedAt)),
      care: await tx.select().from(careEntries).orderBy(asc(careEntries.createdAt)),
      photos: await tx.select().from(photos),
    }),
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
  const { photos: pics, ...rest } = d;
  const pet = new Map(d.pets.map((p) => [p.id, p.name]));
  const food = new Map(d.foods.map((f) => [f.id, [f.brand, f.name].filter(Boolean).join(" – ")]));
  const files: Zippable = {
    "napfnotiz.json": strToU8(JSON.stringify({ format: "napfnotiz", version: VERSION, exportedAt: new Date().toISOString(), ...rest }, null, 1)),
    "tiere.csv": csv(["Name", "Tierart", "Geburtsdatum", "Notizen"], d.pets.map((p) => [p.name, p.speciesLabel ?? p.species, p.birthDate, p.notes])),
    "futter.csv": csv(["Marke", "Sorte", "Barcodes", "Notizen"], d.foods.map((f) => [f.brand, f.name, d.barcodes.filter((b) => b.foodId === f.id).map((b) => b.code).join(", "), f.notes])),
    "bewertungen.csv": csv(["Zeitpunkt", "Tier", "Futter", "Bewertung", "Notiz", "Von"], d.ratings.map((r) => [r.ratedAt.toISOString(), pet.get(r.petId), food.get(r.foodId), r.rating, r.note, r.ratedBy])),
    "vorsorge.csv": csv(["Tier", "Was", "Gemacht am", "Fällig am", "Notizen"], d.care.map((c) => [pet.get(c.petId), c.title, c.doneOn, c.nextDue, c.notes])),
  };
  for (const p of pics) files[`fotos/${p.id}.webp`] = [new Uint8Array(p.data), { level: 0 }];
  return zipSync(files);
}

/* ---------- Import ---------- */

export class ImportError extends Error {
  constructor(public code: "importBad" | "importVersion") { super(code); }
}

const id = z.uuid();
const text = (max: number) => z.string().max(max).nullable();
const day = z.string().refine(isIsoDate).nullable();
const time = z.iso.datetime().transform((s) => new Date(s));
const many = <T extends z.ZodType>(t: T) => z.array(t).max(200_000);

const Data = z
  .object({
    pets: many(z.object({ id, name: z.string().min(1).max(80), species: z.enum(SPECIES_KEYS as [string, ...string[]]), speciesLabel: text(80), birthDate: day, notes: text(2000), photoId: id.nullable(), archivedAt: time.nullable(), createdAt: time })),
    foods: many(z.object({ id, name: z.string().min(1).max(200), brand: text(100), kind: z.enum(FOOD_KINDS).nullable(), notes: text(2000), photoId: id.nullable(), source: z.enum(["manual", "opff"]), createdAt: time })),
    barcodes: many(z.object({ code: z.string().refine((c) => normalizeBarcode(c) === c), foodId: id })),
    ratings: many(z.object({ id, petId: id, foodId: id, rating: z.enum(RATINGS), note: text(500), ratedBy: text(80), ratedAt: time })),
    care: many(z.object({ id, petId: id, title: z.string().min(1).max(120), doneOn: day, nextDue: day, repeatEvery: z.number().int().min(1).max(999).nullable(), repeatUnit: z.enum(["days", "weeks", "months", "years"]).nullable(), notes: text(2000), closedAt: time.nullable(), createdAt: time }).refine((c) => c.doneOn || c.nextDue)),
  })
  .refine((d) => {
    const p = new Set(d.pets.map((x) => x.id));
    const f = new Set(d.foods.map((x) => x.id));
    return d.barcodes.every((b) => f.has(b.foodId)) && d.ratings.every((r) => p.has(r.petId) && f.has(r.foodId)) && d.care.every((c) => p.has(c.petId));
  });

function readZip(zip: Uint8Array) {
  let total = 0;
  let count = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(zip, {
      filter: (f) => {
        // Nur bekannte Namen: Pfade wie ../x werden nie ausgepackt. CSV-Dateien dienen nur zum Ansehen.
        if (f.name !== "napfnotiz.json" && !/^fotos\/[0-9a-f-]{36}\.webp$/.test(f.name)) return false;
        total += f.originalSize;
        if (++count > MAX_ENTRIES || f.originalSize > MAX_ENTRY || total > MAX_UNPACKED) throw new ImportError("importBad");
        return true;
      },
    });
  } catch { throw new ImportError("importBad"); }
  let raw: unknown;
  try { raw = JSON.parse(strFromU8(files["napfnotiz.json"] ?? new Uint8Array())); } catch { throw new ImportError("importBad"); }
  const head = z.object({ format: z.literal("napfnotiz"), version: z.number().int().min(1) }).safeParse(raw);
  if (!head.success) throw new ImportError("importBad");
  if (head.data.version > VERSION) throw new ImportError("importVersion");
  const data = Data.safeParse(raw);
  if (!data.success) throw new ImportError("importBad");
  return { data: data.data, files };
}

export type Counts = Record<"pets" | "foods" | "barcodes" | "ratings" | "care" | "photos", { added: number; skipped: number }>;
class Rollback extends Error {}

/** Ergänzt nur Fehlendes, ganz oder gar nicht. Die Vorschau führt dasselbe aus und rollt es zurück. */
export async function runImport(zip: Uint8Array, preview: boolean): Promise<Counts> {
  const { data, files } = readZip(zip);
  // Bilder vor der Transaktion prüfen und neu kodieren
  const pics = new Map<string, Buffer>();
  for (const x of [...data.pets, ...data.foods]) {
    const f = x.photoId && !pics.has(x.photoId) ? files[`fotos/${x.photoId}.webp`] : undefined;
    if (f) pics.set(x.photoId!, await processPhoto(f).catch(() => { throw new ImportError("importBad"); }));
  }
  const n = Object.fromEntries(["pets", "foods", "barcodes", "ratings", "care", "photos"].map((k) => [k, { added: 0, skipped: 0 }])) as Counts;
  const note = (k: keyof Counts, added: boolean) => { n[k][added ? "added" : "skipped"]++; return added; };
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(7216004)`);
      const addPhoto = async (tx2: Tx, photoId: string | null) => {
        const pic = photoId && pics.get(photoId);
        if (!pic) return null;
        const newId = randomUUID();
        await tx2.insert(photos).values({ id: newId, data: pic });
        note("photos", true);
        return newId;
      };
      for (const p of data.pets) {
        const exists = (await tx.select({ id: pets.id }).from(pets).where(eq(pets.id, p.id))).length > 0;
        if (note("pets", !exists)) await tx.insert(pets).values({ ...p, photoId: await addPhoto(tx, p.photoId) });
        else if (p.photoId && pics.has(p.photoId)) note("photos", false);
      }
      // Futter wird an der Kennung oder an einem schon vorhandenen Barcode erkannt.
      const target = new Map<string, string>();
      const codesOf = new Map<string, string[]>();
      for (const b of data.barcodes) codesOf.set(b.foodId, [...(codesOf.get(b.foodId) ?? []), b.code]);
      for (const f of data.foods) {
        let found = (await tx.select({ id: foods.id }).from(foods).where(eq(foods.id, f.id)))[0]?.id;
        for (const code of codesOf.get(f.id) ?? []) {
          found ??= (await tx.select({ id: foodBarcodes.foodId }).from(foodBarcodes).where(eq(foodBarcodes.code, code)))[0]?.id;
        }
        target.set(f.id, found ?? f.id);
        if (note("foods", !found)) await tx.insert(foods).values({ ...f, photoId: await addPhoto(tx, f.photoId) });
        else if (f.photoId && pics.has(f.photoId)) note("photos", false);
      }
      for (const b of data.barcodes) note("barcodes", (await tx.insert(foodBarcodes).values({ code: b.code, foodId: target.get(b.foodId)! }).onConflictDoNothing().returning()).length > 0);
      for (const r of data.ratings) note("ratings", (await tx.insert(foodRatings).values({ ...r, foodId: target.get(r.foodId)! }).onConflictDoNothing().returning({ id: foodRatings.id })).length > 0);
      // dueSetOn = heute: Schon vergangene Erinnerungsstufen lösen keine Mails aus.
      const today = todayIn(env.timezone());
      for (const c of data.care) note("care", (await tx.insert(careEntries).values({ ...c, dueSetOn: c.nextDue ? today : null }).onConflictDoNothing().returning({ id: careEntries.id })).length > 0);
      if (preview) throw new Rollback();
    });
  } catch (e) {
    if (!(e instanceof Rollback)) throw e;
  }
  return n;
}
