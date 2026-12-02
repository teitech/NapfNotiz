"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { db } from "@/db";
import { careEntries, pets, photos } from "@/db/schema";
import { isUuid } from "@/lib/data";
import { addInterval, isIsoDate, todayIn } from "@/lib/dates";
import { env } from "@/lib/env";
import { err, orNull, parse, photoErr, str, type State } from "@/lib/form";
import { requireEditor } from "@/lib/guard";
import { photoFromForm, replacePhoto } from "@/lib/photos";
import { SPECIES_KEYS } from "@/lib/species";

const OptDate = z.string().refine((s) => !s || isIsoDate(s));
const Pet = z.object({
  name: z.string().min(1).max(80),
  species: z.enum(SPECIES_KEYS as [string, ...string[]]),
  speciesLabel: z.string().max(80),
  birthDate: OptDate,
  notes: z.string().max(2000),
});

/** id = null legt ein neues Tier an. */
export async function savePet(id: string | null, _s: State, f: FormData): Promise<State> {
  await requireEditor();
  if (id !== null && !isUuid(id)) return err("gone");
  const v = parse(Pet, { name: str(f, "name"), species: str(f, "species"), speciesLabel: str(f, "speciesLabel"), birthDate: str(f, "birthDate"), notes: str(f, "notes") });
  if (!v) return err("invalid");
  let photo: Buffer | undefined;
  try { photo = await photoFromForm(f); } catch (e) { return photoErr(e); }
  const values = { name: v.name, species: v.species, speciesLabel: v.species === "other" ? orNull(v.speciesLabel) : null, birthDate: orNull(v.birthDate), notes: orNull(v.notes) };
  const savedId = await db.transaction(async (tx) => {
    const old = id ? (await tx.select().from(pets).where(eq(pets.id, id)).for("update"))[0] : null;
    if (id && !old) return null;
    const photoId = await replacePhoto(tx, old?.photoId ?? null, photo, f.has("removePhoto"));
    if (id) { await tx.update(pets).set({ ...values, photoId }).where(eq(pets.id, id)); return id; }
    return (await tx.insert(pets).values({ ...values, photoId }).returning({ id: pets.id }))[0].id;
  });
  if (!savedId) return err("gone");
  revalidatePath("/", "layout");
  redirect(`/tiere/${savedId}`);
}

export async function archivePet(id: string, archive: boolean): Promise<void> {
  await requireEditor();
  if (!isUuid(id)) return;
  await db.update(pets).set({ archivedAt: archive === true ? new Date() : null }).where(eq(pets.id, id));
  revalidatePath("/", "layout");
}

export async function deletePet(id: string): Promise<void> {
  await requireEditor();
  if (!isUuid(id)) return;
  await db.transaction(async (tx) => {
    const [p] = await tx.delete(pets).where(eq(pets.id, id)).returning({ photoId: pets.photoId });
    if (p?.photoId) await tx.delete(photos).where(eq(photos.id, p.photoId));
  });
  revalidatePath("/", "layout");
  redirect("/tiere");
}

const Care = z.object({
  title: z.string().min(1).max(120),
  doneOn: OptDate,
  nextDue: OptDate,
  repeatEvery: z.union([z.literal(""), z.coerce.number().int().min(1).max(999)]),
  repeatUnit: z.enum(["days", "weeks", "months", "years"]),
  notes: z.string().max(2000),
});

/** closes: bisheriger Eintrag, dessen Fälligkeit damit erledigt ist. */
export async function addCare(petId: string, closes: string | null, _s: State, f: FormData): Promise<State> {
  await requireEditor();
  if (!isUuid(petId) || (closes !== null && !isUuid(closes))) return err("gone");
  const v = parse(Care, Object.fromEntries(["title", "doneOn", "nextDue", "repeatEvery", "repeatUnit", "notes"].map((k) => [k, str(f, k)])));
  if (!v) return err("invalid");
  const every = v.repeatEvery === "" ? null : v.repeatEvery;
  const nextDue = v.nextDue || (v.doneOn && every ? addInterval(v.doneOn, every, v.repeatUnit) : null);
  if (!v.doneOn && !nextDue) return { error: (await getTranslations("care"))("dateRequired") };
  const ok = await db.transaction(async (tx) => {
    if (!(await tx.select({ id: pets.id }).from(pets).where(eq(pets.id, petId))).length) return false;
    if (closes) await tx.update(careEntries).set({ closedAt: new Date() }).where(eq(careEntries.id, closes));
    await tx.insert(careEntries).values({
      petId, title: v.title, doneOn: orNull(v.doneOn), nextDue, dueSetOn: nextDue ? todayIn(env.timezone()) : null,
      repeatEvery: every, repeatUnit: every ? v.repeatUnit : null, notes: orNull(v.notes),
    });
    return true;
  });
  if (!ok) return err("gone");
  revalidatePath("/", "layout");
  redirect(`/tiere/${petId}`);
}

export async function dismissCare(id: string): Promise<void> {
  await requireEditor();
  if (!isUuid(id)) return;
  await db.update(careEntries).set({ closedAt: new Date() }).where(eq(careEntries.id, id));
  revalidatePath("/", "layout");
}

export async function deleteCare(id: string): Promise<void> {
  await requireEditor();
  if (!isUuid(id)) return;
  await db.delete(careEntries).where(eq(careEntries.id, id));
  revalidatePath("/", "layout");
}
