"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, type Tx } from "@/db";
import { foodBarcodes, foodRatings, foods, pets, photos } from "@/db/schema";
import { normalizeBarcode } from "@/lib/barcode";
import { isUuid } from "@/lib/data";
import { err, orNull, parse, photoErr, str, type State } from "@/lib/form";
import { requireEditor } from "@/lib/guard";
import { photoFromForm, replacePhoto } from "@/lib/photos";
import { FOOD_KINDS, RATINGS } from "@/lib/species";

const Food = z.object({
  name: z.string().min(1).max(200),
  brand: z.string().max(100),
  kind: z.union([z.literal(""), z.enum(FOOD_KINDS)]),
  notes: z.string().max(2000),
});

class Taken extends Error {}

/** Wirft Taken mit dem Namen des anderen Futters, wenn der Barcode schon vergeben ist. */
async function attach(tx: Tx, code: string, foodId: string) {
  const added = await tx.insert(foodBarcodes).values({ code, foodId }).onConflictDoNothing().returning();
  if (added.length) return;
  const [other] = await tx
    .select({ id: foods.id, name: foods.name })
    .from(foodBarcodes)
    .innerJoin(foods, eq(foods.id, foodBarcodes.foodId))
    .where(eq(foodBarcodes.code, code));
  if (other?.id !== foodId) throw new Taken(other?.name ?? "?");
}

export async function saveFood(id: string | null, _s: State, f: FormData): Promise<State> {
  await requireEditor();
  if (id !== null && !isUuid(id)) return err("gone");
  const v = parse(Food, { name: str(f, "name"), brand: str(f, "brand"), kind: str(f, "kind"), notes: str(f, "notes") });
  if (!v) return err("required");
  const rawCode = str(f, "barcode");
  const code = rawCode ? normalizeBarcode(rawCode) : null;
  if (rawCode && !code) return err("barcode");
  let photo: Buffer | undefined;
  try { photo = await photoFromForm(f); } catch (e) { return photoErr(e); }
  const values = { name: v.name, brand: orNull(v.brand), kind: orNull(v.kind), notes: orNull(v.notes) };
  let savedId: string | null;
  try {
    savedId = await db.transaction(async (tx) => {
      const old = id ? (await tx.select().from(foods).where(eq(foods.id, id)).for("update"))[0] : null;
      if (id && !old) return null;
      const photoId = await replacePhoto(tx, old?.photoId ?? null, photo, f.has("removePhoto"));
      const foodId = id
        ? (await tx.update(foods).set({ ...values, photoId }).where(eq(foods.id, id)), id)
        : (await tx.insert(foods).values({ ...values, photoId, source: str(f, "source") === "opff" ? "opff" : "manual" }).returning({ id: foods.id }))[0].id;
      if (code) await attach(tx, code, foodId);
      return foodId;
    });
  } catch (e) {
    if (e instanceof Taken) return err("barcodeTaken", { food: e.message });
    throw e;
  }
  if (!savedId) return err("gone");
  revalidatePath("/", "layout");
  redirect(`/futter/${savedId}`);
}

export async function addBarcode(foodId: string | null, _s: State, f: FormData): Promise<State> {
  await requireEditor();
  const target = foodId ?? str(f, "foodId");
  if (!isUuid(target)) return err("required");
  const code = normalizeBarcode(str(f, "barcode"));
  if (!code) return err("barcode");
  if (!(await db.select({ id: foods.id }).from(foods).where(eq(foods.id, target))).length) return err("gone");
  try {
    await db.transaction((tx) => attach(tx, code, target));
  } catch (e) {
    if (e instanceof Taken) return err("barcodeTaken", { food: e.message });
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`/futter/${target}`);
}

export async function removeBarcode(code: string): Promise<void> {
  await requireEditor();
  await db.delete(foodBarcodes).where(eq(foodBarcodes.code, String(code)));
  revalidatePath("/", "layout");
}

export async function deleteFood(id: string): Promise<void> {
  await requireEditor();
  if (!isUuid(id)) return;
  await db.transaction(async (tx) => {
    const [x] = await tx.delete(foods).where(eq(foods.id, id)).returning({ photoId: foods.photoId });
    if (x?.photoId) await tx.delete(photos).where(eq(photos.id, x.photoId));
  });
  revalidatePath("/", "layout");
  redirect("/futter");
}

export async function rateFood(foodId: string, petId: string, _s: State, f: FormData): Promise<State> {
  const me = await requireEditor();
  if (!isUuid(foodId) || !isUuid(petId)) return err("gone");
  const rating = parse(z.enum(RATINGS), str(f, "rating"));
  const note = parse(z.string().max(500), str(f, "note"));
  if (!rating || note === null) return err("invalid");
  const [p] = await db.select({ id: pets.id }).from(pets).where(eq(pets.id, petId));
  const [x] = await db.select({ id: foods.id }).from(foods).where(eq(foods.id, foodId));
  if (!p || !x) return err("gone");
  await db.insert(foodRatings).values({ foodId, petId, rating, note: orNull(note), ratedBy: me.name });
  revalidatePath("/", "layout");
  return {};
}
