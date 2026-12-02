"use client";
import { useTranslations } from "next-intl";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations("common");
  return <main className="mx-auto max-w-md space-y-4 px-4 py-16 text-center"><h1>{t("error")}</h1><p>{t("errorText")}</p><button className="btn" onClick={reset}>{t("retry")}</button></main>;
}
