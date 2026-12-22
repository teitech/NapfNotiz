import "server-only";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { db, type Tx } from "@/db";
import { photos } from "@/db/schema";

// Nur die drei erlaubten Formate überhaupt einlesen. Alle anderen Bildleser (SVG, TIFF, PDF …) bleiben aus,
// damit Fehler darin nicht über einen Upload erreichbar sind.
sharp.block({ operation: ["VipsForeignLoad"] });
sharp.unblock({ operation: ["VipsForeignLoadJpegBuffer", "VipsForeignLoadPngBuffer", "VipsForeignLoadWebpBuffer"] });

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export class PhotoError extends Error {}

/** Verkleinert, richtet nach EXIF aus und entfernt dabei alle Metadaten (auch GPS). */
export async function processPhoto(input: Uint8Array): Promise<Buffer> {
  if (input.byteLength > MAX_PHOTO_BYTES) throw new PhotoError("size");
  try {
    const img = sharp(input, { limitInputPixels: 60_000_000 });
    const meta = await img.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format ?? "")) throw new PhotoError("format");
    return await img.rotate().resize(1200, 1200, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  } catch (e) {
    throw e instanceof PhotoError ? e : new PhotoError("format");
  }
}

/** undefined = kein Foto im Formular */
export async function photoFromForm(form: FormData): Promise<Buffer | undefined> {
  const f = form.get("photo");
  if (!(f instanceof File) || f.size === 0) return undefined;
  if (f.size > MAX_PHOTO_BYTES) throw new PhotoError("size");
  return processPhoto(new Uint8Array(await f.arrayBuffer()));
}

/** Neues Foto speichern, altes löschen. Liefert die gültige Foto-ID. */
export async function replacePhoto(tx: Tx, oldId: string | null, next: Buffer | undefined, remove: boolean): Promise<string | null> {
  if (!next && !remove) return oldId;
  if (oldId) await tx.delete(photos).where(eq(photos.id, oldId));
  if (!next) return null;
  const [row] = await tx.insert(photos).values({ data: next }).returning({ id: photos.id });
  return row.id;
}

export async function getPhoto(id: string): Promise<Buffer | null> {
  const [row] = await db.select({ data: photos.data }).from(photos).where(eq(photos.id, id));
  return row?.data ?? null;
}
