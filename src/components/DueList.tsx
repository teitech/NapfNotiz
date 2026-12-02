import Link from "next/link";
import { useTranslations } from "next-intl";
import { daysBetween } from "@/lib/dates";

export const deDate = (iso: string) => iso.split("-").reverse().join(".");

export function DueText({ due, today }: { due: string; today: string }) {
  const t = useTranslations("care");
  const left = daysBetween(today, due);
  return (
    <span className={left < 0 ? "font-semibold text-bad" : left <= 7 ? "font-semibold text-mid" : "text-muted"}>
      {left < 0 ? `⚠️ ${t("overdue", { days: -left })}` : t("inDays", { days: left })} · {t("dueOn", { date: deDate(due) })}
    </span>
  );
}

export function DueList({ items, today }: { items: { id: string; title: string; due: string; petId: string; pet: string }[]; today: string }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((i) => (
        <li key={i.id}>
          <Link href={`/tiere/${i.petId}`} className="block py-2"><span className="font-semibold">{i.pet}: {i.title}</span><br /><DueText due={i.due} today={today} /></Link>
        </li>
      ))}
    </ul>
  );
}
