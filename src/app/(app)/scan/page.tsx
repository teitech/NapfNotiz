import { getTranslations } from "next-intl/server";
import { ScanPage } from "@/components/ScanPage";
import { requireUser } from "@/lib/guard";

export default async function Page() {
  await requireUser();
  const t = await getTranslations("scan");
  return <><h1>{t("title")}</h1><ScanPage /></>;
}
