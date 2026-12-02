"use client";
export function CopyLink({ link }: { link: string }) {
  return <input className="input" readOnly value={link} aria-label="Link" onFocus={(e) => e.currentTarget.select()} />;
}
