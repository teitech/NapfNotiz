import { getTranslations } from "next-intl/server";
import { acceptInviteAction } from "@/app/actions/public";
import { Field } from "@/components/Field";
import { Form } from "@/components/Form";
import { PasswordFields } from "@/components/PasswordFields";
import { AuthShell } from "@/components/Shell";
import { findInvitation } from "@/lib/accounts";

export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await getTranslations();
  const inv = await findInvitation(token);
  return (
    <AuthShell title={t("auth.inviteTitle")}>
      {!inv ? <p role="alert">{t("auth.inviteInvalid")}</p> : (
        <>
          <p>{t("auth.inviteText", { email: inv.email })}</p>
          <Form action={acceptInviteAction.bind(null, token)} submit={t("auth.createAccount")}>
            <Field label={t("common.name")} name="name" maxLength={80} autoComplete="name" required />
            <PasswordFields />
          </Form>
        </>
      )}
    </AuthShell>
  );
}
