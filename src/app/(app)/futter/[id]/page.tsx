import Link from "next/link";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations } from "next-intl/server";
import { desc, eq } from "drizzle-orm";
import { addBarcode, deleteFood, removeBarcode } from "@/app/actions/foods";
import { ActionButton } from "@/components/ActionButton";
import { FoodView } from "@/components/FoodView";
import { Form } from "@/components/Form";
import { RatingBadge } from "@/components/RatingBadge";
import { db } from "@/db";
import { foodBarcodes, foodRatings, foods, pets } from "@/db/schema";
import { activePets, currentRatings, isUuid } from "@/lib/data";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/guard";
import { productPage } from "@/lib/petfood";
import { canEdit } from "@/lib/roles";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [food] = await db.select().from(foods).where(eq(foods.id, id));
  if (!food) notFound();
  const t = await getTranslations();
  const f = await getFormatter();
  const edit = canEdit(me.role);
  const [petList, ratings, codes, history] = await Promise.all([
    activePets(), currentRatings(id), db.select().from(foodBarcodes).where(eq(foodBarcodes.foodId, id)),
    db.select({ r: foodRatings, pet: pets.name }).from(foodRatings).innerJoin(pets, eq(pets.id, foodRatings.petId)).where(eq(foodRatings.foodId, id)).orderBy(desc(foodRatings.ratedAt)).limit(200),
  ]);
  return (
    <>
      <FoodView food={food} petList={petList} ratings={ratings} editable={edit} />
      {food.notes && <p className="card whitespace-pre-wrap">{food.notes}</p>}
      <section className="card space-y-3">
        <h2>{t("foods.barcodes")}</h2>
        <ul>{codes.map((c) => (
          <li key={c.code} className="row"><span className="mr-auto font-mono">{c.code}</span>
            {edit && <ActionButton className="min-h-11 min-w-11 text-bad" label={t("foods.removeBarcode", { code: c.code })} confirmText={t("common.confirmDelete")} action={removeBarcode.bind(null, c.code)}>✕</ActionButton>}</li>
        ))}</ul>
        {edit && <Form key={codes.length} action={addBarcode.bind(null, id)} submit={t("foods.addBarcode")} buttonClass="btn btn-ghost" className="space-y-2"><input className="input" name="barcode" inputMode="numeric" autoComplete="off" aria-label={t("foods.barcode")} required /></Form>}
        {food.source === "opff" && <p className="hint">{t.rich("foods.source", { link: (c) => <a className="link" target="_blank" rel="noreferrer" href={codes[0] ? productPage(codes[0].code) : "https://world.openpetfoodfacts.org"}>{c}</a> })}</p>}
      </section>
      <section className="card">
        <h2>{t("foods.history")}</h2>
        {!history.length && <p className="text-muted">{t("foods.noHistory")}</p>}
        <ul className="divide-y divide-line">{history.map(({ r, pet }) => (
          <li key={r.id} className="py-2"><RatingBadge name={pet} rating={r.rating} /> <span className="hint">{f.dateTime(r.ratedAt, { dateStyle: "medium", timeStyle: "short", timeZone: env.timezone() })} {r.ratedBy && t("foods.by", { name: r.ratedBy })}</span>{r.note && <p>{r.note}</p>}</li>
        ))}</ul>
      </section>
      {edit && <div className="flex flex-wrap gap-3"><Link className="btn btn-ghost" href={`/futter/${id}/bearbeiten`}>{t("common.edit")}</Link><ActionButton className="btn btn-danger" confirmText={`${t("foods.deleteHint")} ${t("common.confirmDelete")}`} action={deleteFood.bind(null, id)}>{t("common.delete")}</ActionButton></div>}
    </>
  );
}
