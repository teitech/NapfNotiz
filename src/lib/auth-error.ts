type AuthError = { status: number; code?: string };

/** Übersetzungsschlüssel für Fehler, die nichts mit den eingegebenen Daten zu tun haben. Sonst null. */
export function systemError(e: AuthError): "errors.rateLimit" | "errors.origin" | "errors.generic" | null {
  if (e.status === 429) return "errors.rateLimit";
  if (e.code === "INVALID_ORIGIN" || e.code === "MISSING_OR_NULL_ORIGIN") return "errors.origin";
  return e.status >= 500 || e.status === 0 ? "errors.generic" : null;
}
