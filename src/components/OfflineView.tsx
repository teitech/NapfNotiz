"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { readOffline, syncOffline, type Snapshot } from "@/lib/offline-store";
import { RATINGS, speciesIcon } from "@/lib/species";
import { RatingBadge } from "./RatingBadge";
import { Scanner } from "./Scanner";

export function OfflineView() {
  const t = useTranslations();
  const [data, setData] = useState<Snapshot | null | undefined>(null);
  const [q, setQ] = useState("");
  const [code, setCode] = useState("");
  useEffect(() => {
    (async () => {
      // Ist das Gerät doch online, gilt der Serverstand. Abgemeldete und gesperrte Konten verlieren ihre Daten.
      if (navigator.onLine) await syncOffline();
      setData(await readOffline());
    })();
  }, []);
  if (data === null) return <main className="p-8 text-center">{t("common.wait")}</main>;
  const needle = q.trim().toLowerCase();
  const hits = (data?.foods ?? []).filter((f) => (code ? f.codes.includes(code) : !needle || `${f.brand ?? ""} ${f.name}`.toLowerCase().includes(needle)));
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
      <h1>{t("offline.title")}</h1>
      {!data ? <p>{t("offline.empty")}</p> : (
        <>
          <p role="status" className="card text-mid">{t("offline.banner", { date: new Date(data.at).toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" }) })}</p>
          <Scanner onCode={(c) => { setQ(""); setCode(c); }} />
          <input className="input" type="search" value={q} onChange={(e) => { setCode(""); setQ(e.target.value); }} aria-label={t("foods.search")} placeholder={t("foods.search")} />
          {code && <p className="font-mono">{t("foods.barcode")}: {code}</p>}
          {!hits.length && <p>{t(code ? "offline.unknown" : "foods.none")}</p>}
          <ul className="space-y-3">{hits.map((f) => (
            <li key={f.id} className="card"><span className="text-sm text-muted">{f.brand}</span><p className="font-semibold">{f.name}</p>
              <div className="mt-2 flex flex-wrap gap-2">{data.pets.map((p) => <RatingBadge key={p.id} name={`${speciesIcon(p.species)} ${p.name}`} rating={RATINGS.find((r) => r === f.ratings[p.id])} />)}</div></li>
          ))}</ul>
        </>
      )}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="btn w-full" href="/">{t("offline.online")}</a>
    </main>
  );
}
