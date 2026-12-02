import { Shell } from "@/components/Shell";
import { requireUser } from "@/lib/guard";

export const dynamic = "force-dynamic";

// Zusätzlich prüft jede Seite selbst: Layouts werden beim Navigieren nicht immer neu ausgeführt.
export default async function Layout({ children }: { children: React.ReactNode }) {
  return <Shell user={await requireUser()}>{children}</Shell>;
}
