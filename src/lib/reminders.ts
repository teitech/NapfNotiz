import "server-only";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db, getPool } from "@/db";
import { careEntries, pets, remindersSent, settings, user } from "@/db/schema";
import { daysBetween, hourIn, todayIn } from "./dates";
import { env } from "./env";
import { mailConfigured, sendMail } from "./mail";
import { mailT } from "./mail-text";
import { currentStage, OVERDUE } from "./reminder-logic";

type Item = { careId: string; pet: string; title: string; due: string; left: number; stage: number };
type Send = (to: string, subject: string, text: string) => Promise<void>;

/** Verschickt fällige Erinnerungen. Vermerkt wird erst, wenn der Mailserver angenommen hat. */
export async function sendDueReminders(today: string, send: Send = sendMail): Promise<number> {
  const rows = await db
    .select({ id: careEntries.id, title: careEntries.title, due: careEntries.nextDue, setOn: careEntries.dueSetOn, pet: pets.name })
    .from(careEntries)
    .innerJoin(pets, eq(pets.id, careEntries.petId))
    .where(and(isNotNull(careEntries.nextDue), isNull(careEntries.closedAt), isNull(pets.archivedAt)));
  const items: Item[] = [];
  for (const r of rows) {
    const stage = currentStage(r.due!, r.setOn, today, env.reminderDays());
    if (stage !== null) items.push({ careId: r.id, pet: r.pet, title: r.title, due: r.due!, left: daysBetween(today, r.due!), stage });
  }
  if (!items.length) return 0;
  items.sort((a, b) => a.left - b.left);

  const users = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .where(and(eq(user.active, true), eq(user.remindersEnabled, true), inArray(user.role, ["admin", "member"])));
  const sent = await db.select().from(remindersSent).where(inArray(remindersSent.careId, items.map((i) => i.careId)));
  const done = new Set(sent.map((s) => `${s.careId}|${s.userId}|${s.stage}|${s.dueDate}`));

  const t = mailT();
  const fmt = (iso: string) => iso.split("-").reverse().join(".");
  let count = 0;
  for (const u of users) {
    const mine = items.filter((i) => !done.has(`${i.careId}|${u.id}|${i.stage}|${i.due}`));
    if (!mine.length) continue;
    const lines = mine.map((i) =>
      t(i.stage === OVERDUE ? "reminderLineOverdue" : "reminderLine", { pet: i.pet, title: i.title, date: fmt(i.due), days: Math.abs(i.left) }),
    );
    try {
      await send(u.email, t("reminderSubject", { count: mine.length }), t("reminderBody", { name: u.name, lines: lines.join("\n"), url: env.baseUrl() }));
      await db
        .insert(remindersSent)
        .values(mine.map((i) => ({ careId: i.careId, userId: u.id, stage: i.stage, dueDate: i.due })))
        .onConflictDoNothing();
      count++;
    } catch (e) {
      console.error("Erinnerungsmail nicht versendet, nächster Versuch beim nächsten Lauf:", (e as Error).message);
    }
  }
  return count;
}

/** Alle 30 Minuten aufgerufen. Die Sperre verhindert Doppelmails bei zwei Prozessen. */
export async function reminderTick(now = new Date()) {
  if (!mailConfigured()) return;
  const tz = env.timezone();
  const [cfg] = await db.select().from(settings);
  if (!cfg?.remindersEnabled || hourIn(tz, now) < cfg.reminderHour) return;
  const client = await getPool().connect();
  try {
    const { rows } = await client.query("select pg_try_advisory_lock(7216003) as ok");
    if (!rows[0].ok) return;
    try {
      const n = await sendDueReminders(todayIn(tz, now));
      if (n) console.log(`Erinnerungsmails versendet: ${n}`);
    } finally {
      await client.query("select pg_advisory_unlock(7216003)");
    }
  } finally {
    client.release();
  }
}
