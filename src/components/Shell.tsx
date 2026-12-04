import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { CurrentUser } from "@/lib/guard";
import { env } from "@/lib/env";
import { OriginCheck } from "./OriginCheck";
import { OfflineSync } from "./OfflineSync";
import { NavLinks } from "./Client";

export async function Shell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  const t = await getTranslations();
  const items = [["/", "🏠", "home"], ["/futter", "🥣", "foods"], ["/scan", "📷", "scan"], ["/tiere", "paw", "pets"]] as const;
  const labels = Object.fromEntries(items.map(([, , key]) => [key, t(`nav.${key}`)]));
  return (
    <div className="mx-auto max-w-2xl px-4 pt-4 pb-28">
      <OfflineSync stamp={Date.now()} />
      <header className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1">
        <Link href="/" className="mr-auto flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <img src="/logo-mark.svg" alt="" width={56} height={37} className="logo-plate h-10 w-auto px-1.5 py-1" />
          <span><span className="text-brand">Napf</span><span className="text-brand-warm">Notiz</span></span>
        </Link>
        {user.role === "admin" && <Link className="link py-2" href="/verwaltung">{t("nav.admin")}</Link>}
        <Link className="link py-2" href="/konto">{t("nav.account")}</Link>
      </header>
      <main className="space-y-5">{children}</main>
      <Footer />
      <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 border-t border-line bg-card pb-[env(safe-area-inset-bottom)]">
        <NavLinks items={items.map(([href, icon, key]) => ({ href, icon, label: labels[key], warm: key === "scan" }))} />
      </nav>
    </div>
  );
}

export async function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  const t = await getTranslations("common");
  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <img src="/logo.svg" alt={t("appName")} width={1205} height={977} className="logo-plate mx-auto h-auto w-64 p-4" />
      <p className="mt-3 mb-6 text-center text-muted">{t("slogan")}</p>
      <div className="card space-y-4"><h1>{title}</h1><OriginCheck expected={env.baseUrl()} />{children}</div>
      <Footer />
    </main>
  );
}

async function Footer() {
  const t = await getTranslations("footer");
  const sha = env.gitSha();
  const ext = { rel: "noopener noreferrer", className: "underline underline-offset-2" };
  return (
    <footer className="mt-10 space-y-0.5 text-center text-sm text-muted">
      <p>NapfNotiz • {t("version")} {env.version()}{sha && ` (${sha})`}</p>
      <p>{t("vibeCoder")} Björn Teichmann • Coppenbrügge • <a href="https://btapps.de" {...ext}>btapps.de</a></p>
      <p><a href="https://github.com/teitech/NapfNotiz#readme" {...ext}>{t("private")}</a> • <a href="https://github.com/teitech" {...ext}>github.com/teitech</a></p>
    </footer>
  );
}
