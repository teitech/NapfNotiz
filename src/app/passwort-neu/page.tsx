import { getTranslations } from "next-intl/server";
import { NewPassword } from "@/components/ResetForms";
import { AuthShell } from "@/components/Shell";

export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const t = await getTranslations("auth");
  return <AuthShell title={t("newTitle")}>{typeof token === "string" && token ? <NewPassword token={token} /> : <p role="alert">{t("newInvalid")}</p>}</AuthShell>;
}
