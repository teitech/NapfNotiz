import { useTranslations } from "next-intl";
import { Field } from "./Field";
export function PasswordFields() {
  const t = useTranslations("auth");
  return (
    <>
      <Field label={t("password")} name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} hint={t("passwordHint")} required />
      <Field label={t("passwordRepeat")} name="password2" type="password" autoComplete="new-password" required />
    </>
  );
}
