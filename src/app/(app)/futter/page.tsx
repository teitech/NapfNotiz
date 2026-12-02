import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Photo } from "@/components/PhotoField";
import { RatingBadge } from "@/components/RatingBadge";
import { db } from "@/db";
import { foodBarcodes } from "@/db/schema";
import { activePets, allFoods, currentRatings } from "@/lib/data";
import { requireUser } from "@/lib/guard";
import { canEdit } from "@/lib/roles";
import { RATINGS } from "@/lib/species";

const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser();
  const t = await getTranslations();
  const p = await searchParams;
  const [q, pet, rating] = [one(p.q).trim().toLowerCase(), one(p.tier), one(p.bewertung)];
  const [list, petList, ratings, codes] = await Promise.all([allFoods(), activePets(), currentRatings(), db.select().from(foodBarcodes)]);
  const shown = list.filter((f) => {
    if (q && !`${f.brand ?? ""} ${f.name}`.toLowerCase().includes(q) && !codes.some((c) => c.foodId === f.id && c.code.includes(q))) return false;
    const mine = ratings.filter((r) => r.foodId === f.id && petList.some((x) => x.id === r.petId) && (!pet || r.petId === pet));
    return rating ? mine.some((r) => r.rating === rating) : !pet || mine.length > 0;
  });
  return (
    <>
      <div className="row"><h1 className="mr-auto">{t("foods.title")}</h1>{canEdit(me.role) && <Link className="btn" href="/futter/neu">{t("foods.new")}</Link>}</div>
      <form className="card grid grid-cols-2 gap-3">
        <input className="input col-span-2" type="search" name="q" defaultValue={one(p.q)} aria-label={t("foods.search")} placeholder={t("foods.search")} />
        <select className="input" name="tier" defaultValue={pet} aria-label={t("foods.filterPet")}><option value="">{t("foods.filterPet")}: {t("foods.all")}</option>{petList.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
        <select className="input" name="bewertung" defaultValue={rating} aria-label={t("foods.filterRating")}><option value="">{t("foods.filterRating")}: {t("foods.all")}</option>{RATINGS.map((x) => <option key={x} value={x}>{t(`ratings.${x}`)}</option>)}</select>
        <button className="btn btn-ghost col-span-2">{t("foods.filter")}</button>
      </form>
      {!shown.length && <p className="text-muted">{t("foods.none")}</p>}
      <ul className="space-y-3">
        {shown.map((f) => (
          <li key={f.id} className="card">
            <Link href={`/futter/${f.id}`} className="row">
              <Photo id={f.photoId} alt="" fallback="🥣" />
              <span className="min-w-0"><span className="block text-sm text-muted">{f.brand}</span><span className="block font-semibold break-words">{f.name}</span></span>
            </Link>
            <div className="mt-2 flex flex-wrap gap-2">{petList.map((x) => { const r = ratings.find((y) => y.foodId === f.id && y.petId === x.id); return r && <RatingBadge key={x.id} name={x.name} rating={r.rating} />; })}</div>
          </li>
        ))}
      </ul>
    </>
  );
}
