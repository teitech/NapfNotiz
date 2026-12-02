import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "@/components/LoginForm";
import { AuthShell } from "@/components/Shell";
import { hasUsers } from "@/lib/accounts";
import { currentUser } from "@/lib/guard";

export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ neu?: string; passwort?: string }> }) {
  if (!(await hasUsers())) redirect("/einrichten");
  if (await currentUser()) redirect("/");
  const t = await getTranslations("auth");
  const q = await searchParams;
  return (
    <AuthShell title={t("login")}>
      {q.neu && <p role="status" className="font-semibold text-good">{t("created")}</p>}
      {q.passwort && <p role="status" className="font-semibold text-good">{t("newDone")}</p>}
      <LoginForm />
    </AuthShell>
  );
}
