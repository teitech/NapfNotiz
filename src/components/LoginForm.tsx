"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { systemError } from "@/lib/auth-error";
import { clearOffline } from "@/lib/offline-store";
import { Field } from "./Field";

export function LoginForm() {
  const t = useTranslations("auth");
  const tAll = useTranslations();
  const [step, setStep] = useState<"password" | "totp" | "backup">("password");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  // Wer hier landet, ist abgemeldet oder gesperrt: gespeicherte Offline-Daten entfernen.
  useEffect(() => { void clearOffline(); setBusy(false); }, []);

  const done = () => { window.location.href = "/"; };
  async function run(fn: () => Promise<{ error: { status: number } | null }>, wrong: string, ok: () => void) {
    setBusy(true);
    setError("");
    try {
      const { error: e } = await fn();
      if (e) { const key = systemError(e); setError(key ? tAll(key) : wrong); }
      else return ok();
    } catch { setError(tAll("errors.generic")); }
    setBusy(false);
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const s = (k: string) => String(f.get(k) ?? "");
    if (step === "password") {
      let second = false;
      return run(async () => {
        const r = await authClient.signIn.email({ email: s("email").trim(), password: s("password") });
        second = !!(r.data as { twoFactorRedirect?: boolean } | null)?.twoFactorRedirect;
        return r as { error: { status: number } | null };
      }, t("wrong"), () => { if (second) { setStep("totp"); setBusy(false); } else done(); });
    }
    const code = s("otp").replace(/\s/g, "");
    const trustDevice = f.has("trust");
    return run(() => (step === "totp" ? authClient.twoFactor.verifyTotp({ code, trustDevice }) : authClient.twoFactor.verifyBackupCode({ code, trustDevice })) as Promise<{ error: { status: number } | null }>, t("codeWrong"), done);
  }

  return (
    <form key={step} onSubmit={submit} className="space-y-4">
      {step === "password" ? (
        <>
          <Field label={t("email")} name="email" type="email" autoComplete="username webauthn" required />
          <Field label={t("password")} name="password" type="password" autoComplete="current-password" required />
        </>
      ) : (
        <>
          {step === "totp"
            ? <Field label={t("code")} name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus required />
            : <Field label={t("backupCode")} name="otp" autoComplete="off" autoFocus required />}
          <label className="check"><input type="checkbox" name="trust" />{t("trust")}</label>
        </>
      )}
      {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
      <button className="btn w-full" disabled={busy}>{step === "password" ? t("login") : t("confirm")}</button>
      {step === "password" ? (
        <>
          <p className="text-center text-muted">{t("or")}</p>
          <button type="button" className="btn btn-ghost w-full" disabled={busy}
            onClick={() => run(() => authClient.signIn.passkey() as Promise<{ error: { status: number } | null }>, t("passkeyFailed"), done)}>{t("passkeyLogin")}</button>
          <p className="text-center"><Link className="link" href="/passwort-vergessen">{t("forgot")}</Link></p>
        </>
      ) : (
        <button type="button" className="link min-h-11" onClick={() => { setError(""); setStep(step === "totp" ? "backup" : "totp"); }}>{step === "totp" ? t("useBackup") : t("useTotp")}</button>
      )}
    </form>
  );
}
