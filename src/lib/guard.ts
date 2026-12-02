import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@/db/schema";
import { getAuth } from "./auth";
import { canEdit } from "./roles";

export type CurrentUser = { id: string; name: string; email: string; role: Role; remindersEnabled: boolean };

const load = cache(async () => {
  const h = await headers(); // zuerst: macht die Seite dynamisch, bevor die Konfiguration gelesen wird
  const s = await getAuth().api.getSession({ headers: h });
  if (!s || !s.user.active) return null;
  return s;
});

/** Angemeldet und 2FA eingerichtet, sonst null. Für API-Routen. */
export async function currentUser(): Promise<CurrentUser | null> {
  const s = await load();
  if (!s || !s.user.twoFactorEnabled) return null;
  const { id, name, email, role, remindersEnabled } = s.user;
  return { id, name, email, role: role as Role, remindersEnabled: !!remindersEnabled };
}

/** Nur für die 2FA-Einrichtung: Anmeldung genügt. */
export async function requireSession() {
  const s = await load();
  if (!s) redirect("/login");
  return s;
}

export async function requireUser(): Promise<CurrentUser> {
  const s = await requireSession();
  if (!s.user.twoFactorEnabled) redirect("/zwei-faktor");
  return (await currentUser())!;
}

/** Admin oder Mitglied. Nur-Lesen landet auf der Startseite. */
export async function requireEditor(): Promise<CurrentUser> {
  const u = await requireUser();
  if (!canEdit(u.role)) redirect("/");
  return u;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const u = await requireUser();
  if (u.role !== "admin") redirect("/");
  return u;
}
