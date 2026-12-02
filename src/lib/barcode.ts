/** Reine Logik, läuft auch offline im Browser. */

function checkDigitOk(code: string): boolean {
  const digits = [...code].map(Number);
  const check = digits.pop()!;
  // Von rechts gewichtet: 3, 1, 3, 1 …
  const sum = digits.reverse().reduce((s, d, i) => s + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

function expandUpcE(c: string): string | null {
  if (!/^[01]\d{7}$/.test(c)) return null;
  const [n, d1, d2, d3, d4, d5, d6, chk] = c;
  let body: string;
  if ("012".includes(d6)) body = `${d1}${d2}${d6}0000${d3}${d4}${d5}`;
  else if (d6 === "3") body = `${d1}${d2}${d3}00000${d4}${d5}`;
  else if (d6 === "4") body = `${d1}${d2}${d3}${d4}00000${d5}`;
  else body = `${d1}${d2}${d3}${d4}${d5}0000${d6}`;
  return `${n}${body}${chk}`;
}

/**
 * Einheitliche Schreibweise: EAN-8 bleibt achtstellig, alles andere wird zur 13-stelligen EAN.
 * UPC-A bekommt eine führende Null. null bei falscher Länge oder Prüfziffer.
 */
export function normalizeBarcode(input: string): string | null {
  const c = input.replace(/[\s-]/g, "");
  if (!/^\d+$/.test(c)) return null;
  if (c.length === 13) return checkDigitOk(c) ? c : null;
  if (c.length === 12) return checkDigitOk(c) ? `0${c}` : null;
  if (c.length === 14 && c[0] === "0") return checkDigitOk(c) ? c.slice(1) : null;
  if (c.length === 8) {
    if (checkDigitOk(c)) return c;
    const upcA = expandUpcE(c);
    return upcA && checkDigitOk(upcA) ? `0${upcA}` : null;
  }
  return null;
}
