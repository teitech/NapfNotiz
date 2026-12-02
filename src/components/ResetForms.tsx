"use client";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { systemError } from "@/lib/auth-error";
import { Field } from "./Field";
import { Form } from "./Form";
import { PasswordFields } from "./PasswordFields";

export function RequestReset() {
  const t = useTranslations();
  return (
    <Form submit={t("auth.resetSend")} action={async (_s, f) => {
      const { error } = await authClient.requestPasswordReset({ email: String(f.get("email")).trim() });
      return error ? { error: t(systemError(error) ?? "errors.generic") } : { ok: t("auth.resetSent") };
    }}>
      <Field label={t("auth.email")} name="email" type="email" autoComplete="username" required />
    </Form>
  );
}

export function NewPassword({ token }: { token: string }) {
  const t = useTranslations();
  return (
    <Form submit={t("auth.newSave")} action={async (_s, f) => {
      const newPassword = String(f.get("password"));
      if (newPassword.length < 12 || newPassword.length > 128) return { error: t("errors.password") };
      if (newPassword !== f.get("password2")) return { error: t("errors.passwordMatch") };
      const { error } = await authClient.resetPassword({ newPassword, token });
      if (error) return { error: t(systemError(error) ?? "auth.newInvalid") };
      window.location.href = "/login?passwort=1";
      return {};
    }}>
      <PasswordFields />
    </Form>
  );
}
