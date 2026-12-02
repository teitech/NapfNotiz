import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { eq } from "drizzle-orm";
import { addBarcode } from "@/app/actions/foods";
import { FoodForm } from "@/components/FoodForm";
import { FoodView } from "@/components/FoodView";
import { Form } from "@/components/Form";
import { db } from "@/db";
import { foods } from "@/db/schema";
import { normalizeBarcode } from "@/lib/barcode";
import { activePets, allFoods, currentRatings, foodByBarcode, getSettings } from "@/lib/data";
import { requireUser } from "@/lib/guard";
import { lookupPetFood, productPage } from "@/lib/petfood";
import { canEdit } from "@/lib/roles";

export default async function Page({ params }: { params: Promise<{ code: string }> }) {
  const me = await requireUser();
  const code = normalizeBarcode((await params).code);
  if (!code) notFound();
  const t = await getTranslations();
  const again = <Link href="/scan" className="btn btn-ghost w-full">📷 {t("scan.again")}</Link>;
  const foodId = await foodByBarcode(code);
  if (foodId) {
    const [[food], petList, ratings] = await Promise.all([db.select().from(foods).where(eq(foods.id, foodId)), activePets(), currentRatings(foodId)]);
    if (!food) notFound();
    return <><FoodView food={food} petList={petList} ratings={ratings} editable={canEdit(me.role)} />{again}</>;
  }
  if (!canEdit(me.role)) return <><h1>{t("scan.unknown")}</h1><p className="text-muted">{t("foods.barcode")}: {code}</p><p>{t("scan.unknownViewer")}</p>{again}</>;

  const [list, cfg] = await Promise.all([allFoods(), getSettings()]);
  const result = cfg?.lookupEnabled ? await lookupPetFood(code) : null;
  const found = result?.status === "found" ? result.suggestion : null;
  return (
    <>
      <h1>{t("scan.unknown")}</h1>
      <p className="text-muted">{t("foods.barcode")}: {code}</p>
      <section className="card space-y-4">
        <h2>{t("scan.create")}</h2>
        {found && <p>{t.rich("scan.suggested", { link: (c) => <a className="link" href={productPage(code)} target="_blank" rel="noreferrer">{c}</a> })}</p>}
        {result?.status === "error" && <p className="text-muted">{t("scan.lookupError")}</p>}
        <FoodForm preset={{ ...found, code, source: found ? "opff" : undefined }} />
      </section>
      {list.length > 0 && (
        <section className="card space-y-3">
          <h2>{t("scan.assign")}</h2>
          <p className="hint">{t("scan.assignHint")}</p>
          <Form action={addBarcode.bind(null, null)} submit={t("scan.assignButton")} buttonClass="btn btn-ghost">
            <input type="hidden" name="barcode" value={code} />
            <select name="foodId" className="input" aria-label={t("scan.choose")} required defaultValue="">
              <option value="" disabled>{t("scan.choose")}</option>
              {list.map((f) => <option key={f.id} value={f.id}>{[f.brand, f.name].filter(Boolean).join(" – ")}</option>)}
            </select>
          </Form>
        </section>
      )}
      {again}
    </>
  );
}
