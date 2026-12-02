import { getTranslations } from "next-intl/server";
import { asc } from "drizzle-orm";
import { inviteAction, settingsAction, testMailAction, userAction } from "@/app/actions/admin";
import { ConfirmSubmit } from "@/components/ActionButton";
import { Field } from "@/components/Field";
import { Form } from "@/components/Form";
import { ImportForm } from "@/components/ImportForm";
import { db } from "@/db";
import { user } from "@/db/schema";
import { getSettings } from "@/lib/data";
import { env } from "@/lib/env";
import { requireAdmin } from "@/lib/guard";
import { mailConfigured } from "@/lib/mail";
import { ROLES } from "@/lib/roles";

export default async function Page() {
  const me = await requireAdmin();
  const t = await getTranslations();
  const [users, cfg] = await Promise.all([db.select().from(user).orderBy(asc(user.name)), getSettings()]);
  const roles = ROLES.map((r) => <option key={r} value={r}>{t(`roles.${r}`)}</option>);
  return (
    <>
      <h1>{t("admin.title")}</h1>
      <section className="card">
        <h2>{t("admin.users")}</h2>
        <ul className="divide-y divide-line">{users.map((u) => (
          <li key={u.id} className="space-y-2 py-3">
            <p><strong>{u.name}</strong>{u.id === me.id && ` (${t("admin.you")})`} {!u.active && <span className="badge text-bad">{t("admin.inactive")}</span>} {!u.twoFactorEnabled && <span className="badge text-mid">{t("admin.noTwoFactor")}</span>}<br /><span className="text-muted break-all">{u.email}</span></p>
            <Form key={`${u.role}${u.active}${u.twoFactorEnabled}`} action={userAction.bind(null, u.id)} className="space-y-2">
              <div className="row"><select name="role" className="input" aria-label={t("admin.changeRole", { name: u.name })} defaultValue={u.role}>{roles}</select><button className="btn btn-ghost" name="do" value="role">{t("common.save")}</button></div>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-ghost" name="do" value="resetLink">{t("admin.resetLink")}</button>
                {u.id !== me.id && <>
                  <ConfirmSubmit className="btn btn-ghost" name="do" value="reset2fa" confirmText={t("admin.reset2faConfirm")}>{t("admin.reset2fa")}</ConfirmSubmit>
                  <button className="btn btn-ghost" name="do" value={u.active ? "deactivate" : "activate"}>{t(u.active ? "admin.deactivate" : "admin.activate")}</button>
                  <ConfirmSubmit className="btn btn-danger" name="do" value="delete" confirmText={t("common.confirmDelete")}>{t("common.delete")}</ConfirmSubmit>
                </>}
              </div>
            </Form>
          </li>
        ))}</ul>
      </section>
      <section className="card space-y-3">
        <h2>{t("admin.invite")}</h2>
        <Form action={inviteAction} submit={t("admin.inviteButton")}>
          <Field label={t("auth.email")} name="email" type="email" autoComplete="off" required />
          <Field label={t("account.role")} name="role" as="select" defaultValue="member">{roles}</Field>
        </Form>
      </section>
      <section className="card space-y-3">
        <h2>{t("admin.settings")}</h2>
        {!mailConfigured() && <p className="text-mid">{t("admin.noMail")}</p>}
        <Form action={settingsAction} submit={t("common.save")}>
          <div><label className="check"><input type="checkbox" name="lookup" defaultChecked={cfg.lookupEnabled} />{t("admin.lookup")}</label><p className="hint">{t("admin.lookupHint")}</p></div>
          <label className="check"><input type="checkbox" name="reminders" defaultChecked={cfg.remindersEnabled} />{t("admin.remindersOn")}</label>
          <Field label={t("admin.hourLabel")} name="hour" type="number" min={0} max={23} defaultValue={cfg.reminderHour} required />
        </Form>
        {mailConfigured() && <Form action={testMailAction} submit={t("admin.testMail")} buttonClass="btn btn-ghost" />}
      </section>
      <section className="card space-y-4">
        <h2>{t("admin.data")}</h2>
        <div><a className="btn btn-ghost" href="/api/export">{t("admin.export")}</a><p className="hint">{t("admin.exportHint")}</p></div>
        <ImportForm />
      </section>
      <p className="hint text-center">{t("admin.version", { version: env.version() })} · <a className="link" href="https://github.com/teitech/NapfNotiz" target="_blank" rel="noreferrer">AGPL-3.0</a></p>
    </>
  );
}
