import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { desc, eq } from "drizzle-orm";
import { archivePet, deleteCare, deletePet, dismissCare } from "@/app/actions/pets";
import { ActionButton } from "@/components/ActionButton";
import { deDate, DueText } from "@/components/DueList";
import { Photo } from "@/components/PhotoField";
import { RatingBadge } from "@/components/RatingBadge";
import { db } from "@/db";
import { careEntries, pets } from "@/db/schema";
import { allFoods, currentRatings, isUuid } from "@/lib/data";
import { todayIn } from "@/lib/dates";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/guard";
import { canEdit } from "@/lib/roles";
import { RATINGS, speciesIcon } from "@/lib/species";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const [pet] = isUuid(id) ? await db.select().from(pets).where(eq(pets.id, id)) : [];
  if (!pet) notFound();
  const t = await getTranslations();
  const edit = canEdit(me.role);
  const today = todayIn(env.timezone());
  const [care, foodList, ratings] = await Promise.all([db.select().from(careEntries).where(eq(careEntries.petId, id)).orderBy(desc(careEntries.doneOn), desc(careEntries.createdAt)), allFoods(), currentRatings()]);
  const open = care.filter((c) => c.nextDue && !c.closedAt).sort((a, b) => a.nextDue!.localeCompare(b.nextDue!));
  const past = care.filter((c) => c.doneOn);
  const rated = ratings.filter((r) => r.petId === id).map((r) => ({ ...r, food: foodList.find((f) => f.id === r.foodId)! }))
    .sort((a, b) => RATINGS.indexOf(a.rating) - RATINGS.indexOf(b.rating) || a.food.name.localeCompare(b.food.name, "de"));
  return (
    <>
      <div className="row">
        <Photo id={pet.photoId} alt={t("common.showPhoto", { name: pet.name })} fallback={speciesIcon(pet.species)} size={88} />
        <div className="min-w-0"><h1 className="break-words">{pet.name}</h1><p className="text-muted">{pet.speciesLabel ?? t(`species.${pet.species}` as "species.dog")}{pet.birthDate && ` · ${t("pets.born", { date: deDate(pet.birthDate) })}`}</p>{pet.archivedAt && <span className="badge text-muted">{t("pets.archived")}</span>}</div>
      </div>
      {pet.notes && <p className="card whitespace-pre-wrap">{pet.notes}</p>}
      <section className="card space-y-3">
        <div className="row"><h2 className="mr-auto">{t("care.title")}</h2>{edit && <Link className="btn" href={`/tiere/${id}/vorsorge`}>{t("care.new")}</Link>}</div>
        {!care.length && <p className="text-muted">{t("care.none")}</p>}
        {open.length > 0 && <h3 className="font-semibold">{t("care.open")}</h3>}
        <ul className="divide-y divide-line">{open.map((c) => (
          <li key={c.id} className="space-y-2 py-2"><span className="font-semibold">{c.title}</span><br /><DueText due={c.nextDue!} today={today} />{!c.doneOn && c.notes && <p className="whitespace-pre-wrap">{c.notes}</p>}
            {edit && <div className="flex flex-wrap gap-2"><Link className="btn btn-ghost" href={`/tiere/${id}/vorsorge?erledigt=${c.id}`}>✓ {t("care.done")}</Link><ActionButton className="link min-h-11 px-2" action={dismissCare.bind(null, c.id)}>{t("care.dismiss")}</ActionButton></div>}</li>
        ))}</ul>
        {past.length > 0 && <h3 className="font-semibold">{t("care.past")}</h3>}
        <ul className="divide-y divide-line">{past.map((c) => (
          <li key={c.id} className="row py-2"><span className="mr-auto min-w-0"><span className="font-semibold">{c.title}</span><br /><span className="text-muted">{t("care.doneAt", { date: deDate(c.doneOn!) })}</span>{c.notes && <span className="block whitespace-pre-wrap">{c.notes}</span>}</span>
            {edit && <ActionButton className="min-h-11 min-w-11 text-bad" label={`${t("common.delete")}: ${c.title}`} confirmText={t("common.confirmDelete")} action={deleteCare.bind(null, c.id)}>✕</ActionButton>}</li>
        ))}</ul>
      </section>
      <section className="card">
        <h2>{t("pets.foods")}</h2>
        {!rated.length && <p className="text-muted">{t("pets.noFoods")}</p>}
        <ul className="divide-y divide-line">{rated.map((r) => <li key={r.foodId}><Link className="row flex-wrap py-2" href={`/futter/${r.foodId}`}><span className="mr-auto min-w-0 break-words">{[r.food.brand, r.food.name].filter(Boolean).join(" – ")}</span><RatingBadge rating={r.rating} /></Link></li>)}</ul>
      </section>
      {edit && (
        <section className="space-y-2">
          <div className="flex flex-wrap gap-3"><Link className="btn btn-ghost" href={`/tiere/${id}/bearbeiten`}>{t("common.edit")}</Link><ActionButton action={archivePet.bind(null, id, !pet.archivedAt)}>{t(pet.archivedAt ? "pets.unarchive" : "pets.archive")}</ActionButton><ActionButton className="btn btn-danger" confirmText={`${t("pets.deleteHint")} ${t("common.confirmDelete")}`} action={deletePet.bind(null, id)}>{t("common.delete")}</ActionButton></div>
          <p className="hint">{t("pets.archiveHint")}</p>
        </section>
      )}
    </>
  );
}
