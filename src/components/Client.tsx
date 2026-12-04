"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { authClient } from "@/lib/auth-client";
import { clearOffline } from "@/lib/offline-store";

export function ThemeToggle() {
  const t = useTranslations("common");
  return (
    <button type="button" className="btn btn-ghost"
      onClick={() => {
        const dark = document.documentElement.classList.toggle("dark");
        try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch {}
      }}><span aria-hidden>◐</span>{t("theme")}</button>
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

/** Untere Leiste: aktueller Bereich in Petrol hervorgehoben, Scan als oranger Knopf. */
export function NavLinks({ items }: { items: { href: string; icon: string; label: string; warm: boolean }[] }) {
  const path = usePathname();
  return (
    <ul className="mx-auto flex max-w-2xl">
      {items.map(({ href, icon, label, warm }) => {
        const active = href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
        return (
          <li key={href} className="grow basis-0">
            <Link href={href} aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center text-sm font-semibold ${active ? "text-accent" : "text-muted"}`}>
              <span aria-hidden className={`grid h-8 w-12 place-items-center rounded-full text-xl ${warm ? "bg-warm" : active ? "bg-accent/15" : ""}`}>{icon}</span>
              <span className={active ? "underline decoration-warm decoration-2 underline-offset-4" : ""}>{label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
