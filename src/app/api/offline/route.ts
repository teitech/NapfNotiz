import { db } from "@/db";
import { foodBarcodes } from "@/db/schema";
import { activePets, allFoods, currentRatings } from "@/lib/data";
import { currentUser } from "@/lib/guard";

/** Schmaler Stand zum Nachsehen ohne Netz: keine Notizen, Fotos oder Vorsorge. */
export async function GET() {
  if (!(await currentUser())) return Response.json({}, { status: 401 });
  const [pets, foods, ratings, codes] = await Promise.all([activePets(), allFoods(), currentRatings(), db.select().from(foodBarcodes)]);
  const ids = new Set(pets.map((p) => p.id));
  return Response.json(
    {
      at: new Date().toISOString(),
      pets: pets.map(({ id, name, species }) => ({ id, name, species })),
      foods: foods.map(({ id, name, brand }) => ({
        id, name, brand,
        codes: codes.filter((c) => c.foodId === id).map((c) => c.code),
        ratings: Object.fromEntries(ratings.filter((r) => r.foodId === id && ids.has(r.petId)).map((r) => [r.petId, r.rating])),
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
