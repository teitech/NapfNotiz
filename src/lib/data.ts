import "server-only";
import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { careEntries, foodBarcodes, foodRatings, foods, pets, settings, type Rating } from "@/db/schema";

export const isUuid = (s: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);

export const activePets = () => db.select().from(pets).where(isNull(pets.archivedAt)).orderBy(asc(pets.name));
export const getSettings = async () => (await db.select().from(settings))[0];

export type Current = { foodId: string; petId: string; rating: Rating; note: string | null; ratedAt: Date };

/** Neueste Bewertung je Tier und Futter, optional nur für ein Futter. */
export const currentRatings = (foodId?: string): Promise<Current[]> =>
  db
    .selectDistinctOn([foodRatings.foodId, foodRatings.petId], {
      foodId: foodRatings.foodId,
      petId: foodRatings.petId,
      rating: foodRatings.rating,
      note: foodRatings.note,
      ratedAt: foodRatings.ratedAt,
    })
    .from(foodRatings)
    .where(foodId ? eq(foodRatings.foodId, foodId) : undefined)
    .orderBy(foodRatings.foodId, foodRatings.petId, desc(foodRatings.ratedAt), desc(foodRatings.id));

export const allFoods = () => db.select().from(foods).orderBy(sql`lower(coalesce(${foods.brand}, ''))`, sql`lower(${foods.name})`);

export async function foodByBarcode(code: string) {
  const [row] = await db.select({ id: foodBarcodes.foodId }).from(foodBarcodes).where(eq(foodBarcodes.code, code));
  return row?.id ?? null;
}

export const openCare = () =>
  db
    .select({ care: careEntries, pet: pets })
    .from(careEntries)
    .innerJoin(pets, eq(pets.id, careEntries.petId))
    .where(and(isNotNull(careEntries.nextDue), isNull(careEntries.closedAt), isNull(pets.archivedAt)))
    .orderBy(asc(careEntries.nextDue));
