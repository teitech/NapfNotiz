import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { and, eq } from "drizzle-orm";
import { addCare } from "@/app/actions/pets";
import { Field } from "@/components/Field";
import { Form } from "@/components/Form";
import { db } from "@/db";
import { careEntries, pets } from "@/db/schema";
import { isUuid } from "@/lib/data";
import { todayIn } from "@/lib/dates";
import { env } from "@/lib/env";
import { requireEditor } from "@/lib/guard";
import { SPECIES, type Species } from "@/lib/species";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erledigt?: string }> }) {
  await requireEditor();
  const { id } = await params;
  const prevId = (await searchParams).erledigt;
  const [pet] = isUuid(id) ? await db.select().from(pets).where(eq(pets.id, id)) : [];
  if (!pet) notFound();
  const [prev] = typeof prevId === "string" && isUuid(prevId) ? await db.select().from(careEntries).where(and(eq(careEntries.id, prevId), eq(careEntries.petId, id))) : [];
  const t = await getTranslations();
  const templates = (SPECIES[pet.species as Species] ?? SPECIES.other).care;
  return (
    <>
      <h1>{pet.name}: {prev ? t("care.doneTitle", { title: prev.title }) : t("care.new")}</h1>
      <div className="card">
        <Form action={addCare.bind(null, id, prev?.id ?? null)} submit={t("common.save")}>
          <Field label={`${t("care.what")} *`} name="title" list="vorlagen" maxLength={120} hint={t("care.whatHint")} defaultValue={prev?.title} autoComplete="off" required />
          <datalist id="vorlagen">{templates.map((k) => <option key={k} value={t(`careTemplates.${k}`)} />)}</datalist>
          <Field label={t("care.doneOn")} name="doneOn" type="date" defaultValue={prev ? todayIn(env.timezone()) : ""} />
          <Field label={t("care.nextDue")} name="nextDue" type="date" hint={t("care.nextDueHint")} />
          <div>
            <div className="flex items-end gap-3">
              <Field label={t("care.repeat")} name="repeatEvery" type="number" min={1} max={999} defaultValue={prev?.repeatEvery ?? ""} />
              <select name="repeatUnit" className="input" aria-label={t("care.repeat")} defaultValue={prev?.repeatUnit ?? "months"}>{(["days", "weeks", "months", "years"] as const).map((u) => <option key={u} value={u}>{t(`care.units.${u}`)}</option>)}</select>
            </div>
            <p className="hint">{t("care.repeatHint")}</p>
          </div>
          <Field label={t("common.notes")} name="notes" as="textarea" maxLength={2000} />
        </Form>
      </div>
      <p className="hint">{t("care.advice")}</p>
    </>
  );
}
