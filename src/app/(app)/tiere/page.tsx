import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { asc } from "drizzle-orm";
import { Photo } from "@/components/PhotoField";
import { db } from "@/db";
import { pets } from "@/db/schema";
import { requireUser } from "@/lib/guard";
import { canEdit } from "@/lib/roles";
import { speciesIcon } from "@/lib/species";

export default async function Page() {
  const me = await requireUser();
  const t = await getTranslations();
  const list = await db.select().from(pets).orderBy(asc(pets.name));
  list.sort((a, b) => Number(!!a.archivedAt) - Number(!!b.archivedAt));
  return (
    <>
      <div className="row"><h1 className="mr-auto">{t("pets.title")}</h1>{canEdit(me.role) && <Link className="btn" href="/tiere/neu">{t("pets.new")}</Link>}</div>
      {!list.length && <p className="text-muted">{t("pets.none")}</p>}
      <ul className="space-y-3">{list.map((p) => (
        <li key={p.id}><Link className="card row" href={`/tiere/${p.id}`}><Photo id={p.photoId} alt="" fallback={speciesIcon(p.species)} /><span className="mr-auto min-w-0"><span className="block font-semibold break-words">{p.name}</span><span className="text-muted">{p.speciesLabel ?? t(`species.${p.species}` as "species.dog")}</span></span>{p.archivedAt && <span className="badge text-muted">{t("pets.archived")}</span>}</Link></li>
      ))}</ul>
    </>
  );
}
