import { getFormatter, getTranslations } from "next-intl/server";
import type { foods, pets } from "@/db/schema";
import { rateFood } from "@/app/actions/foods";
import { env } from "@/lib/env";
import type { Current } from "@/lib/data";
import { RATING_ICON, RATINGS, speciesIcon } from "@/lib/species";
import { Form } from "./Form";
import { Photo } from "./PhotoField";
import { RatingBadge } from "./RatingBadge";

/** Futter mit Ampel je Tier, darunter Bewerten per Tipp. */
export async function FoodView({ food, petList, ratings, editable }: {
  food: typeof foods.$inferSelect; petList: (typeof pets.$inferSelect)[]; ratings: Current[]; editable: boolean;
}) {
  const t = await getTranslations();
  const f = await getFormatter();
  return (
    <>
      <div className="row">
        <Photo id={food.photoId} alt={t("common.showPhoto", { name: food.name })} fallback="🥣" size={80} />
        <div className="min-w-0">
          {food.brand && <p className="text-muted">{food.brand}</p>}
          <h1 className="break-words">{food.name}</h1>
          {food.kind && <p className="text-muted">{t(`foodKinds.${food.kind}` as "foodKinds.wet")}</p>}
        </div>
      </div>
      {petList.map((p) => {
        const r = ratings.find((x) => x.petId === p.id);
        return (
          <section key={p.id} className="card space-y-3" aria-label={p.name}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="mr-auto">{speciesIcon(p.species)} {p.name}</h2>
              <RatingBadge rating={r?.rating} />
            </div>
            {r && <p className="hint">{f.dateTime(r.ratedAt, { dateStyle: "medium", timeZone: env.timezone() })}{r.note && `: ${r.note}`}</p>}
            {editable && (
              <Form key={r?.ratedAt.toISOString() ?? "neu"} action={rateFood.bind(null, food.id, p.id)} className="space-y-2">
                <div role="group" aria-label={t("ratings.group", { name: p.name })} className="grid grid-cols-3 gap-2">
                  {RATINGS.map((x) => (
                    <button key={x} name="rating" value={x} className="btn btn-ghost flex-col gap-0 px-1 text-sm">
                      <span aria-hidden className="text-2xl">{RATING_ICON[x]}</span>{t(`ratings.${x}`)}
                    </button>
                  ))}
                </div>
                <input className="input" name="note" maxLength={500} aria-label={t("ratings.note")} placeholder={t("ratings.notePlaceholder")} />
              </Form>
            )}
          </section>
        );
      })}
    </>
  );
}
