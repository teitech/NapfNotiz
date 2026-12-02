"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { renderSVG } from "uqr";
import { authClient } from "@/lib/auth-client";
import { systemError } from "@/lib/auth-error";
import { Field } from "./Field";
import { Form } from "./Form";

export function BackupCodes({ codes }: { codes: string[] }) {
  const t = useTranslations("auth");
  return (
    <div>
      <h2>{t("twoBackup")}</h2>
      <p>{t("twoBackupText")}</p>
      <ul className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-bg p-3 font-mono select-all">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
    </div>
  );
}

export function TwoFactorSetup() {
  const t = useTranslations();
  const [data, setData] = useState<{ uri: string; codes: string[] } | null>(null);
  if (!data) {
    return (
      <Form submit={t("auth.twoStart")} action={async (_s, f) => {
        const { data: d, error } = await authClient.twoFactor.enable({ password: String(f.get("password")) });
        if (error) return { error: t(systemError(error) ?? "account.currentWrong") };
        const r = d as unknown as { totpURI: string; backupCodes: string[] };
        setData({ uri: r.totpURI, codes: r.backupCodes });
        return {};
      }}>
        <Field label={t("auth.password")} name="password" type="password" autoComplete="current-password" required />
      </Form>
    );
  }
  return (
    <div className="space-y-4">
      <p>{t("auth.twoScan")}</p>
      <div className="mx-auto w-56 rounded-xl bg-white p-2" role="img" aria-label="QR-Code" dangerouslySetInnerHTML={{ __html: renderSVG(data.uri) }} />
      <p className="break-all">{t("auth.twoSecret")}: <code className="select-all">{new URL(data.uri).searchParams.get("secret")}</code></p>
      <p><a className="link" href={data.uri}>{t("auth.twoOpen")}</a></p>
      <BackupCodes codes={data.codes} />
      <Form submit={t("auth.confirm")} action={async (_s, f) => {
        const { error } = await authClient.twoFactor.verifyTotp({ code: String(f.get("otp")).replace(/\s/g, "") });
        if (error) return { error: t(systemError(error) ?? "auth.codeWrong") };
        window.location.href = "/";
        return {};
      }}>
        <label className="check"><input type="checkbox" required />{t("auth.twoBackupSaved")}</label>
        <Field label={t("auth.code")} name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required />
      </Form>
    </div>
  );
}
