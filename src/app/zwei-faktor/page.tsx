import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthShell } from "@/components/Shell";
import { TwoFactorSetup } from "@/components/TwoFactorSetup";
import { requireSession } from "@/lib/guard";

export default async function Page() {
  const s = await requireSession();
  if (s.user.twoFactorEnabled) redirect("/");
  const t = await getTranslations("auth");
  return <AuthShell title={t("twoTitle")}><p>{t("twoText")}</p><TwoFactorSetup /></AuthShell>;
}
