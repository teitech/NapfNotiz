import { getTranslations } from "next-intl/server";
import type { z } from "zod";
import { PhotoError } from "./photos";

export type State = { error?: string; ok?: string; link?: string } | undefined;

export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const orNull = (s: string) => s || null;

export async function err(key: string, values?: Record<string, string>): Promise<State> {
  const t = await getTranslations("errors");
  return { error: t(key as "invalid", values as never) };
}

export const photoErr = (e: unknown) => {
  if (e instanceof PhotoError) return err(e.message === "size" ? "photoSize" : "photoFormat");
  throw e;
};

export const parse = <T extends z.ZodType>(schema: T, value: unknown): z.infer<T> | null => {
  const r = schema.safeParse(value);
  return r.success ? r.data : null;
};
