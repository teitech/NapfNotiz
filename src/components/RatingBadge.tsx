import { useTranslations } from "next-intl";
import { RATING_ICON } from "@/lib/species";

const COLOR: Record<string, string> = { likes: "text-good", ok: "text-mid", dislikes: "text-bad" };

/** Nie nur Farbe: immer Symbol und Text. */
export function RatingBadge({ rating, name }: { rating?: string; name?: string }) {
  const t = useTranslations("ratings");
  return (
    <span className={`badge ${rating ? COLOR[rating] : "text-muted"}`}>
      <span aria-hidden>{rating ? RATING_ICON[rating] : "–"}</span>{name ? `${name}: ` : ""}{t((rating ?? "none") as "none")}
    </span>
  );
}
