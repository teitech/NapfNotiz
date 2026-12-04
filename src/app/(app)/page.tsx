import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DueList } from "@/components/DueList";
import { Photo } from "@/components/PhotoField";
import { activePets, openCare } from "@/lib/data";
import { daysBetween, todayIn } from "@/lib/dates";
import { env } from "@/lib/env";
import { requireUser } from "@/lib/guard";
import { canEdit } from "@/lib/roles";
import { speciesIcon } from "@/lib/species";

export default async function Page() {
  const me = await requireUser();
  const t = await getTranslations();
  const [petList, care] = await Promise.all([activePets(), openCare()]);
  const today = todayIn(env.timezone());
  const due = care.filter((c) => daysBetween(today, c.care.nextDue!) <= 60);
  return (
    <>
      <h1>{t("home.hello", { name: me.name })}</h1>
      <Link href="/scan" className="btn btn-warm w-full py-4 text-lg">📷 {t("home.scan")}</Link>
      <section className="card">
        <h2>{t("home.due")}</h2>
        {due.length ? <DueList today={today} items={due.map((d) => ({ id: d.care.id, title: d.care.title, due: d.care.nextDue!, petId: d.pet.id, pet: d.pet.name }))} /> : <p className="text-muted">{t("home.dueNone")}</p>}
      </section>
      <section className="card space-y-3">
        <h2>{t("home.pets")}</h2>
        {!petList.length && <p className="text-muted">{t("home.noPets")}</p>}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {petList.map((p) => (
            <li key={p.id}><Link href={`/tiere/${p.id}`} className="row"><Photo id={p.photoId} alt="" fallback={speciesIcon(p.species)} /><span className="min-w-0 truncate font-semibold">{p.name}</span></Link></li>
          ))}
        </ul>
        {!petList.length && canEdit(me.role) && <Link className="btn" href="/tiere/neu">{t("home.addFirst")}</Link>}
      </section>
    </>
  );
}
