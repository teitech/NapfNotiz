"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { systemError } from "@/lib/auth-error";
import { Field } from "./Field";
import { Form } from "./Form";
import { BackupCodes } from "./TwoFactorSetup";

export function Passkeys({ list }: { list: { id: string; name: string | null }[] }) {
  const t = useTranslations();
  const router = useRouter();
  return (
    <div className="space-y-3">
      {!list.length && <p className="text-muted">{t("account.passkeyNone")}</p>}
      <ul>{list.map((p) => (
        <li key={p.id} className="row"><span className="mr-auto">{p.name || t("account.passkeyUnnamed")}</span>
          <button type="button" className="min-h-11 min-w-11 text-bad" aria-label={`${t("common.delete")}: ${p.name || t("account.passkeyUnnamed")}`}
            onClick={async () => { if (window.confirm(t("common.confirmDelete"))) { await authClient.passkey.deletePasskey({ id: p.id }); router.refresh(); } }}>✕</button></li>
      ))}</ul>
      <Form submit={t("account.passkeyAdd")} buttonClass="btn btn-ghost" action={async (_s, f) => {
        const r = await authClient.passkey.addPasskey({ name: String(f.get("pkname")).trim() });
        if (r?.error) return { error: t("account.passkeyError") };
        router.refresh();
        return { ok: t("account.passkeyAdded") };
      }}><Field label={t("common.name")} name="pkname" maxLength={60} placeholder="iPhone" required /></Form>
    </div>
  );
}

export function ChangePassword() {
  const t = useTranslations();
  return (
    <Form submit={t("account.changePassword")} buttonClass="btn btn-ghost" action={async (_s, f) => {
      const newPassword = String(f.get("new"));
      if (newPassword.length < 12 || newPassword.length > 128) return { error: t("errors.password") };
      const { error } = await authClient.changePassword({ currentPassword: String(f.get("current")), newPassword, revokeOtherSessions: true });
      return error ? { error: t(systemError(error) ?? "account.currentWrong") } : { ok: t("account.changed") };
    }}>
      <Field label={t("account.current")} name="current" type="password" autoComplete="current-password" required />
      <Field label={t("account.new")} name="new" type="password" autoComplete="new-password" minLength={12} maxLength={128} hint={t("auth.passwordHint")} required />
    </Form>
  );
}

export function NewBackupCodes() {
  const t = useTranslations();
  const [codes, setCodes] = useState<string[] | null>(null);
  if (codes) return <BackupCodes codes={codes} />;
  return (
    <Form submit={t("account.backupCreate")} buttonClass="btn btn-ghost" action={async (_s, f) => {
      const { data, error } = await authClient.twoFactor.generateBackupCodes({ password: String(f.get("pw")) });
      if (error) return { error: t(systemError(error) ?? "account.currentWrong") };
      setCodes(data.backupCodes);
      return {};
    }}><Field label={t("account.current")} name="pw" type="password" autoComplete="current-password" hint={t("account.backupText")} required /></Form>
  );
}
