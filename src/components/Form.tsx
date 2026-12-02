"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CopyLink } from "./CopyLink";

type State = { error?: string; ok?: string; link?: string } | undefined;

/**
 * Das Absenden läuft über JavaScript, damit React 19 die Felder nicht zurücksetzt, wenn eine Prüfung fehlschlägt.
 * Bis die Seite bereit ist, bleibt der Knopf gesperrt.
 */
export function Form({ action, children, submit, className = "space-y-4", buttonClass = "btn" }: {
  action: (s: State, f: FormData) => Promise<State>;
  children?: React.ReactNode;
  /** Ohne Text gibt es keinen eigenen Knopf (die Kinder bringen Knöpfe mit). */
  submit?: string;
  className?: string;
  buttonClass?: string;
}) {
  const t = useTranslations("common");
  const [state, formAction, pending] = useActionState(action, undefined);
  const [, startTransition] = useTransition();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(data));
      }}
    >
      <fieldset disabled={pending || !ready} className={`min-w-0 ${className}`}>
        {children}
        {submit && <button className={buttonClass}>{pending ? t("wait") : submit}</button>}
      </fieldset>
      {state?.error && <p role="alert" className="text-bad font-semibold">{state.error}</p>}
      {state?.ok && <p role="status" className="text-good font-semibold">{state.ok}</p>}
      {state?.link && <CopyLink link={state.link} />}
    </form>
  );
}
