import { OfflineView } from "@/components/OfflineView";

/** Statisch und ohne Nutzerdaten: wird vom Service Worker gespeichert. Die Daten kommen aus dem Gerät. */
export const dynamic = "force-static";
export default function Page() {
  return <OfflineView />;
}
