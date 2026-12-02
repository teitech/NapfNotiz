"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { normalizeBarcode } from "@/lib/barcode";

if (typeof window !== "undefined") {
  // Von der eigenen Instanz laden, nicht vom CDN
  prepareZXingModule({ overrides: { locateFile: (p: string, prefix: string) => (p.endsWith(".wasm") ? "/zxing/zxing_reader.wasm" : prefix + p) } });
}

export function Scanner({ onCode }: { onCode: (code: string) => void }) {
  const t = useTranslations();
  const video = useRef<HTMLVideoElement>(null);
  const cb = useRef(onCode);
  useEffect(() => { cb.current = onCode; });
  const [on, setOn] = useState(false);
  const [problem, setProblem] = useState<"denied" | "noCamera" | null>(null);
  const [bad, setBad] = useState(false);

  useEffect(() => {
    if (!on) return;
    let stop = false;
    let stream: MediaStream | undefined;
    const canvas = document.createElement("canvas");
    const g = canvas.getContext("2d", { willReadFrequently: true })!;
    let last = "";
    (async () => {
      try {
        if (!navigator.mediaDevices) { setProblem("noCamera"); setOn(false); return; }
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } } });
        const v = video.current;
        if (stop || !v) { stream.getTracks().forEach((x) => x.stop()); return; }
        v.srcObject = stream;
        await v.play();
      } catch (e) {
        if (!stop) { setProblem((e as Error).name === "NotAllowedError" ? "denied" : "noCamera"); setOn(false); }
        return;
      }
      while (!stop) {
        const v = video.current;
        if (v && v.videoWidth) {
          canvas.width = v.videoWidth;
          canvas.height = v.videoHeight;
          g.drawImage(v, 0, 0);
          const found = await readBarcodes(g.getImageData(0, 0, canvas.width, canvas.height), { formats: ["EAN13", "EAN8", "UPCA", "UPCE"], maxNumberOfSymbols: 1, tryHarder: true }).catch(() => []);
          const code = found[0]?.isValid ? normalizeBarcode(found[0].text) : null;
          // Erst nach zwei gleichen Lesungen übernehmen, das verhindert Fehllesungen.
          if (code && code === last && !stop) { navigator.vibrate?.(60); setOn(false); cb.current(code); return; }
          if (code) last = code;
        }
        await new Promise((r) => setTimeout(r, 120));
      }
    })();
    return () => { stop = true; stream?.getTracks().forEach((x) => x.stop()); };
  }, [on]);

  const manual = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = normalizeBarcode(String(new FormData(e.currentTarget).get("code") ?? ""));
    setBad(!code);
    if (code) { setOn(false); cb.current(code); }
  }, []);

  return (
    <div className="card space-y-4">
      {on ? (
        <div>
          <video ref={video} muted playsInline className="aspect-[4/3] w-full rounded-xl bg-black object-cover" />
          <p className="hint text-center">{t("scan.hint")}</p>
        </div>
      ) : (
        <button type="button" className="btn w-full text-lg" onClick={() => { setProblem(null); setOn(true); }}>📷 {t("scan.start")}</button>
      )}
      {problem && <p role="alert" className="font-semibold text-bad">{t(`scan.${problem}`)}</p>}
      <form onSubmit={manual}>
        <label className="label" htmlFor="code">{t("scan.manual")}</label>
        <div className="row"><input id="code" name="code" className="input" inputMode="numeric" autoComplete="off" required /><button className="btn btn-ghost">{t("scan.search")}</button></div>
        {bad && <p role="alert" className="font-semibold text-bad">{t("errors.barcode")}</p>}
      </form>
    </div>
  );
}
