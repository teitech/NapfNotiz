import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { setupAction } from "@/app/actions/public";
import { Field } from "@/components/Field";
import { Form } from "@/components/Form";
import { PasswordFields } from "@/components/PasswordFields";
import { AuthShell } from "@/components/Shell";
import { hasUsers } from "@/lib/accounts";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";
export default async function Page() {
  if (await hasUsers()) redirect("/login");
  const t = await getTranslations();
  return (
    <AuthShell title={t("auth.setupTitle")}>
      <p>{t("auth.setupText")}</p>
      <Form action={setupAction} submit={t("auth.createAccount")}>
        {env.setupToken() && <Field label={t("auth.setupToken")} name="setupToken" hint={t("auth.setupTokenHint")} autoComplete="off" required />}
        <Field label={t("common.name")} name="name" maxLength={80} autoComplete="name" required />
        <Field label={t("auth.email")} name="email" type="email" autoComplete="username" required />
        <PasswordFields />
      </Form>
    </AuthShell>
  );
}
