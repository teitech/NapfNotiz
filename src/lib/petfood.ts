import "server-only";
import { z } from "zod";
import { env } from "./env";

export type Suggestion = { name: string; brand: string };
export type LookupResult = { status: "found"; suggestion: Suggestion } | { status: "none" } | { status: "error" };

const HOST = "https://world.openpetfoodfacts.org";
const MAX_BYTES = 200_000;

const Answer = z.object({
  product: z
    .object({
      product_name_de: z.string().optional(),
      product_name: z.string().optional(),
      brands: z.string().optional(),
    })
    .optional(),
});

// Steuerzeichen entfernen und kürzen: Die Antwort ist fremder Inhalt.
const clean = (s: string | undefined, max: number) => (s ?? "").replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);

/** code muss bereits normalisiert sein (nur Ziffern). Es wird ausschließlich der Barcode übertragen. */
export async function lookupPetFood(code: string, fetchFn: typeof fetch = fetch): Promise<LookupResult> {
  if (!/^\d{8,13}$/.test(code)) return { status: "none" };
  const contact = env.opffContact();
  try {
    const res = await fetchFn(`${HOST}/api/v2/product/${code}.json?fields=product_name,product_name_de,brands`, {
      headers: { "User-Agent": `NapfNotiz/${env.version()}${contact ? ` (${contact})` : ""}`, Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
      redirect: "error",
      cache: "no-store",
    });
    if (res.status === 404) return { status: "none" };
    if (!res.ok) return { status: "error" };
    const body = await res.text();
    if (body.length > MAX_BYTES) return { status: "error" };
    const parsed = Answer.safeParse(JSON.parse(body));
    if (!parsed.success) return { status: "error" };
    const p = parsed.data.product;
    const suggestion = { name: clean(p?.product_name_de || p?.product_name, 200), brand: clean(p?.brands, 100) };
    return suggestion.name || suggestion.brand ? { status: "found", suggestion } : { status: "none" };
  } catch {
    return { status: "error" };
  }
}

export const productPage = (code: string) => `${HOST}/product/${code}`;
