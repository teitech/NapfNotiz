"use client";
import { useTransition } from "react";

/** Knopf für eine Server Action ohne Formular, optional mit Rückfrage. */
export function ActionButton({ action, confirmText, className = "btn btn-ghost", children, label }: {
  action: () => Promise<void>; confirmText?: string; className?: string; children: React.ReactNode; label?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className={className} disabled={pending} aria-label={label}
      onClick={() => { if (!confirmText || window.confirm(confirmText)) start(() => action()); }}>
      {children}
    </button>
  );
}

export function ConfirmSubmit({ confirmText, ...rest }: { confirmText: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...rest} onClick={(e) => { if (!window.confirm(confirmText)) e.preventDefault(); }} />;
}
