import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { CurrentUser } from "@/lib/guard";
import { env } from "@/lib/env";
import { OriginCheck } from "./OriginCheck";
import { OfflineSync } from "./OfflineSync";
import { ThemeToggle } from "./Client";

export async function Shell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  const t = await getTranslations();
  const items = [["/", "🏠", "home"], ["/futter", "🥣", "foods"], ["/scan", "📷", "scan"], ["/tiere", "🐾", "pets"]] as const;
  return (
    <div className="mx-auto max-w-2xl px-4 pt-4 pb-28">
      <OfflineSync stamp={Date.now()} />
      <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Link href="/" className="mr-auto text-lg font-bold">🥣 {t("common.appName")}</Link>
        {user.role === "admin" && <Link className="link py-2" href="/verwaltung">{t("nav.admin")}</Link>}
        <Link className="link py-2" href="/konto">{t("nav.account")}</Link>
        <ThemeToggle />
      </header>
      <main className="space-y-5">{children}</main>
      <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 border-t border-line bg-card pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-2xl">
          {items.map(([href, icon, key]) => (
            <li key={href} className="grow basis-0">
              <Link href={href} className="flex min-h-14 flex-col items-center justify-center text-sm font-semibold"><span aria-hidden className="text-xl">{icon}</span>{t(`nav.${key}`)}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export async function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  const t = await getTranslations("common");
  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <p className="text-center text-2xl font-bold">🥣 {t("appName")}</p>
      <p className="mb-6 text-center text-muted">{t("slogan")}</p>
      <div className="card space-y-4"><h1>{title}</h1><OriginCheck expected={env.baseUrl()} />{children}</div>
    </main>
  );
}
