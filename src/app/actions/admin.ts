"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { db } from "@/db";
import { settings, user, type Role } from "@/db/schema";
import { changeUser, createInvitation, createResetLink, resetTwoFactor } from "@/lib/accounts";
import { err, parse, str, type State } from "@/lib/form";
import { requireAdmin, requireUser } from "@/lib/guard";
import { mailConfigured, sendMail } from "@/lib/mail";
import { mailT } from "@/lib/mail-text";
import { ROLES } from "@/lib/roles";

const RoleSchema = z.enum(ROLES as [Role, ...Role[]]);

export async function inviteAction(_s: State, f: FormData): Promise<State> {
  await requireAdmin();
  const t = await getTranslations("admin");
  const email = parse(z.email().max(200), str(f, "email").toLowerCase());
  if (!email) return err("email");
  const role = parse(RoleSchema, str(f, "role"));
  if (!role) return err("invalid");
  const link = await createInvitation(email, role);
  if (!link) return { error: t("inviteExists") };
  const text = t("linkText", { validity: t("week") });
  if (!mailConfigured()) return { ok: text, link };
  try {
    const m = mailT();
    await sendMail(email, m("inviteSubject"), m("inviteBody", { url: link }));
    return { ok: t("inviteSent") };
  } catch (e) {
    console.error("Einladung nicht versendet:", (e as Error).message);
    return { ok: `${t("inviteMailFailed")} ${text}`, link };
  }
}

export async function userAction(id: string, _s: State, f: FormData): Promise<State> {
  await requireAdmin();
  const t = await getTranslations("admin");
  const [target] = await db.select({ id: user.id }).from(user).where(eq(user.id, String(id)));
  if (!target) return err("gone");
  let ok = true;
  switch (str(f, "do")) {
    case "role": {
      const role = parse(RoleSchema, str(f, "role"));
      if (!role) return err("invalid");
      ok = await changeUser(target.id, { role });
      break;
    }
    case "deactivate": ok = await changeUser(target.id, { active: false }); break;
    case "activate": ok = await changeUser(target.id, { active: true }); break;
    case "delete": ok = await changeUser(target.id, "delete"); break;
    case "reset2fa": await resetTwoFactor(target.id); break;
    case "resetLink": return { ok: t("linkText", { validity: t("hour") }), link: await createResetLink(target.id) };
    default: return err("invalid");
  }
  if (!ok) return { error: t("lastAdmin") };
  revalidatePath("/verwaltung");
  return { ok: (await getTranslations("common"))("saved") };
}

export async function settingsAction(_s: State, f: FormData): Promise<State> {
  await requireAdmin();
  const hour = parse(z.coerce.number().int().min(0).max(23), f.get("hour"));
  if (hour === null) return err("invalid");
  await db.update(settings).set({ lookupEnabled: f.has("lookup"), remindersEnabled: f.has("reminders"), reminderHour: hour });
  revalidatePath("/verwaltung");
  return { ok: (await getTranslations("common"))("saved") };
}

export async function testMailAction(): Promise<State> {
  const me = await requireAdmin();
  const t = await getTranslations("admin");
  try {
    const m = mailT();
    await sendMail(me.email, m("testSubject"), m("testBody"));
    return { ok: t("testOk") };
  } catch (e) {
    console.error("Testmail nicht versendet:", (e as Error).message);
    return { error: t("testFailed") };
  }
}

export async function myRemindersAction(_s: State, f: FormData): Promise<State> {
  const me = await requireUser();
  await db.update(user).set({ remindersEnabled: f.has("reminders") }).where(eq(user.id, me.id));
  revalidatePath("/konto");
  return { ok: (await getTranslations("common"))("saved") };
}
