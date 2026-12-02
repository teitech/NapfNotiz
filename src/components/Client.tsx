"use client";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { clearOffline } from "@/lib/offline-store";

export function ThemeToggle() {
  const t = useTranslations("common");
  return (
    <button type="button" className="min-h-11 min-w-11" aria-label={t("theme")} title={t("theme")}
      onClick={() => {
        const dark = document.documentElement.classList.toggle("dark");
        try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
      }}>◐</button>
  );
}

export function SignOut() {
  const t = useTranslations("common");
  return (
    <button type="button" className="btn btn-ghost"
      onClick={async () => {
        await clearOffline();
        await authClient.signOut().catch(() => {});
        window.location.href = "/login";
      }}>{t("signOut")}</button>
  );
}
