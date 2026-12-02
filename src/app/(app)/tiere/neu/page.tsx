import { getTranslations } from "next-intl/server";
import { PetForm } from "@/components/PetForm";
import { requireEditor } from "@/lib/guard";

export default async function Page() {
  await requireEditor();
  const t = await getTranslations("pets");
  return <><h1>{t("new")}</h1><div className="card"><PetForm /></div></>;
}
