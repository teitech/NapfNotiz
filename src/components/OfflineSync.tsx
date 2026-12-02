"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { syncOffline } from "@/lib/offline-store";

/** stamp ändert sich bei jeder Antwort des Servers, also auch nach einer Bewertung. */
export function OfflineSync({ stamp }: { stamp: number }) {
  const path = usePathname();
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  useEffect(() => { void syncOffline(); }, [stamp, path]);
  return null;
}
