import { getTranslations } from "next-intl/server";
import { eq } from "drizzle-orm";
import { myRemindersAction } from "@/app/actions/admin";
import { ChangePassword, NewBackupCodes, Passkeys } from "@/components/AccountClient";
import { SignOut, ThemeToggle } from "@/components/Client";
import { Form } from "@/components/Form";
import { db } from "@/db";
import { passkey } from "@/db/schema";
import { requireUser } from "@/lib/guard";
import { canEdit } from "@/lib/roles";

export default async function Page() {
  const me = await requireUser();
  const t = await getTranslations();
  const keys = await db.select({ id: passkey.id, name: passkey.name }).from(passkey).where(eq(passkey.userId, me.id));
  return (
    <>
      <div className="row flex-wrap"><h1 className="mr-auto">{t("account.title")}</h1><ThemeToggle /><SignOut /></div>
      <section className="card space-y-3"><p><strong>{me.name}</strong><br />{me.email}<br />{t("account.role")}: {t(`roles.${me.role}`)}</p>
        {canEdit(me.role) && <Form action={myRemindersAction} submit={t("common.save")} buttonClass="btn btn-ghost"><label className="check"><input type="checkbox" name="reminders" defaultChecked={me.remindersEnabled} />{t("account.reminders")}</label></Form>}</section>
      <section className="card space-y-3"><h2>{t("account.passkeys")}</h2><p>{t("account.passkeysText")}</p><Passkeys list={keys} /></section>
      <section className="card space-y-3"><h2>{t("account.changePassword")}</h2><ChangePassword /></section>
      <section className="card space-y-3"><h2>{t("account.backup")}</h2><NewBackupCodes /></section>
    </>
  );
}
