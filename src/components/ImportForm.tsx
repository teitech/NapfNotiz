"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import type { Counts } from "@/lib/transfer";
import { Field } from "./Field";

export function ImportForm() {
  const t = useTranslations();
  const [file, setFile] = useState<File | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(preview: boolean) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/import${preview ? "?vorschau=1" : ""}`, { method: "POST", body: file, headers: { "Content-Type": "application/zip" } });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) setError(["importBad", "importVersion", "importSize"].includes(body.error) ? t(`admin.${body.error}` as "admin.importBad") : t("errors.generic"));
      else { setCounts(body); setDone(!preview); }
    } catch { setError(t("errors.generic")); }
    setBusy(false);
  }

  return (
    <div className="space-y-3">
      <Field label={t("admin.importFile")} name="zip" type="file" accept=".zip,application/zip" hint={t("admin.importHint")} onChange={(e) => { setFile(e.target.files?.[0] ?? null); setCounts(null); setDone(false); setError(""); }} />
      {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
      {counts && (
        <table className="w-full"><thead><tr className="text-left"><th /><th>{t("admin.importNew")}</th><th>{t("admin.importSkip")}</th></tr></thead>
          <tbody>{(Object.keys(counts) as (keyof Counts)[]).map((k) => <tr key={k}><th className="text-left font-normal">{t(`admin.rows.${k}`)}</th><td>{counts[k].added}</td><td>{counts[k].skipped}</td></tr>)}</tbody></table>
      )}
      {done ? <p role="status" className="font-semibold text-good">{t("admin.importDone")}</p>
        : <button type="button" className="btn btn-ghost" disabled={!file || busy} onClick={() => send(!counts)}>{busy ? t("common.wait") : t(counts ? "admin.importRun" : "admin.importPreview")}</button>}
    </div>
  );
}
