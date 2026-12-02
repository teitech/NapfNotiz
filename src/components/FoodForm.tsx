import { useTranslations } from "next-intl";
import { saveFood } from "@/app/actions/foods";
import type { foods } from "@/db/schema";
import { FOOD_KINDS } from "@/lib/species";
import { Field } from "./Field";
import { Form } from "./Form";
import { PhotoField } from "./PhotoField";

export function FoodForm({ food, preset }: { food?: typeof foods.$inferSelect; preset?: { name?: string; brand?: string; code?: string; source?: string } }) {
  const t = useTranslations();
  return (
    <Form action={saveFood.bind(null, food?.id ?? null)} submit={t("common.save")}>
      <Field label={t("foods.brand")} name="brand" maxLength={100} defaultValue={food?.brand ?? preset?.brand} />
      <Field label={`${t("foods.name")} *`} name="name" maxLength={200} hint={t("foods.nameHint")} defaultValue={food?.name ?? preset?.name} required />
      <Field label={t("foods.kind")} name="kind" as="select" defaultValue={food?.kind ?? ""}>
        <option value="">–</option>
        {FOOD_KINDS.map((k) => <option key={k} value={k}>{t(`foodKinds.${k}`)}</option>)}
      </Field>
      {!food && <Field label={t("foods.barcode")} name="barcode" inputMode="numeric" autoComplete="off" defaultValue={preset?.code} />}
      {preset?.source && <input type="hidden" name="source" value={preset.source} />}
      <Field label={t("common.notes")} name="notes" as="textarea" maxLength={2000} defaultValue={food?.notes ?? ""} />
      <PhotoField has={!!food?.photoId} />
    </Form>
  );
}
