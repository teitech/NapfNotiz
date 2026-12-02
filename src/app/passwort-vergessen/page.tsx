import { getTranslations } from "next-intl/server";
import { RequestReset } from "@/components/ResetForms";
import { AuthShell } from "@/components/Shell";
import { mailConfigured } from "@/lib/mail";

export const dynamic = "force-dynamic";
export default async function Page() {
  const t = await getTranslations("auth");
  return <AuthShell title={t("resetTitle")}>{mailConfigured() ? <><p>{t("resetText")}</p><RequestReset /></> : <p>{t("resetNoMail")}</p>}</AuthShell>;
}
