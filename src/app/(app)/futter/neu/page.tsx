import { getTranslations } from "next-intl/server";
import { FoodForm } from "@/components/FoodForm";
import { requireEditor } from "@/lib/guard";

export default async function Page() {
  await requireEditor();
  const t = await getTranslations("foods");
  return <><h1>{t("new")}</h1><div className="card"><FoodForm /></div></>;
}
