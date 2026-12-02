"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

/** Warnt, wenn die Seite unter einer anderen Adresse als BASE_URL geöffnet ist: Dort scheitert jede Anmeldung. */
export function OriginCheck({ expected }: { expected: string }) {
  const t = useTranslations("errors");
  const [actual, setActual] = useState(expected);
  useEffect(() => setActual(window.location.origin), []);
  if (actual === expected) return null;
  return (
    <p role="alert" className="rounded-xl border border-bad p-3 text-bad">
      {t("originWarning", { actual, expected })} <a className="link" href={expected}>{expected}</a>
    </p>
  );
}
