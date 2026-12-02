import "server-only";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { account, invitations, passkey, session, twoFactor, user, verification, type Role } from "@/db/schema";
import { getAuth } from "./auth";
import { env } from "./env";

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

async function insertUser(tx: Tx, v: { name: string; email: string; role: Role; passwordHash: string }) {
  const id = randomUUID();
  await tx.insert(user).values({ id, name: v.name, email: v.email.toLowerCase(), emailVerified: true, role: v.role });
  await tx.insert(account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: v.passwordHash });
  return id;
}

const hashPassword = async (pw: string) => (await getAuth().$context).password.hash(pw);

export async function hasUsers(): Promise<boolean> {
  const rows = await db.select({ id: user.id }).from(user).limit(1);
  return rows.length > 0;
}

export function setupTokenOk(given: string): boolean {
  const want = env.setupToken();
  if (!want) return true;
  return timingSafeEqual(Buffer.from(hash(given)), Buffer.from(hash(want)));
}

/** false, wenn inzwischen schon ein Konto existiert. */
export async function createFirstAdmin(v: { name: string; email: string; password: string }): Promise<boolean> {
  const passwordHash = await hashPassword(v.password);
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(7216001)`);
    if ((await tx.select({ id: user.id }).from(user).limit(1)).length) return false;
    await insertUser(tx, { ...v, role: "admin", passwordHash });
    return true;
  });
}

export async function createInvitation(email: string, role: Role): Promise<string | null> {
  email = email.toLowerCase();
  if ((await db.select({ id: user.id }).from(user).where(eq(user.email, email))).length) return null;
  const token = randomBytes(32).toString("base64url");
  await db.transaction(async (tx) => {
    await tx.delete(invitations).where(and(eq(invitations.email, email), isNull(invitations.acceptedAt)));
    await tx.insert(invitations).values({ email, role, tokenHash: hash(token), expiresAt: new Date(Date.now() + 7 * 86400_000) });
  });
  return `${env.baseUrl()}/einladung/${token}`;
}

const openInvite = (token: string) =>
  and(eq(invitations.tokenHash, hash(token)), isNull(invitations.acceptedAt), gt(invitations.expiresAt, new Date()));

export async function findInvitation(token: string) {
  const [inv] = await db.select({ email: invitations.email }).from(invitations).where(openInvite(token));
  return inv ?? null;
}

/** Nur einmal nutzbar: Die Zeile wird in derselben Transaktion als angenommen markiert. */
export async function acceptInvitation(token: string, v: { name: string; password: string }): Promise<boolean> {
  if (!(await findInvitation(token))) return false;
  const passwordHash = await hashPassword(v.password);
  return db.transaction(async (tx) => {
    const [inv] = await tx.update(invitations).set({ acceptedAt: new Date() }).where(openInvite(token)).returning();
    if (!inv) return false;
    if ((await tx.select({ id: user.id }).from(user).where(eq(user.email, inv.email))).length) return false;
    await insertUser(tx, { name: v.name, email: inv.email, role: inv.role, passwordHash });
    return true;
  });
}

/** Link zum Setzen eines neuen Passworts, falls kein Mailversand eingerichtet ist. */
export async function createResetLink(userId: string): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await (await getAuth().$context).internalAdapter.createVerificationValue({
    identifier: `reset-password:${token}`,
    value: userId,
    expiresAt: new Date(Date.now() + 3600_000),
  });
  return `${env.baseUrl()}/passwort-neu?token=${token}`;
}

/** Handy verloren: TOTP, Passkeys, gemerkte Geräte und Sitzungen weg. Beim nächsten Login wird neu eingerichtet. */
export async function resetTwoFactor(userId: string) {
  await db.transaction(async (tx) => {
    await tx.delete(twoFactor).where(eq(twoFactor.userId, userId));
    await tx.delete(passkey).where(eq(passkey.userId, userId));
    await tx.delete(verification).where(and(eq(verification.value, userId), sql`${verification.identifier} like 'trust-device-%'`));
    await tx.delete(session).where(eq(session.userId, userId));
    await tx.update(user).set({ twoFactorEnabled: false }).where(eq(user.id, userId));
  });
}

/**
 * Rolle oder Status ändern oder Konto löschen. Es muss immer ein aktiver Admin bleiben,
 * daher laufen diese Änderungen nacheinander (Sperre) und werden sonst zurückgerollt.
 */
export async function changeUser(id: string, change: { role?: Role; active?: boolean } | "delete"): Promise<boolean> {
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(7216001)`);
      if (change === "delete") await tx.delete(user).where(eq(user.id, id));
      else {
        await tx.update(user).set(change).where(eq(user.id, id));
        if (change.active === false) await tx.delete(session).where(eq(session.userId, id));
      }
      const admins = await tx.select({ id: user.id }).from(user).where(and(eq(user.role, "admin"), eq(user.active, true)));
      if (!admins.length) throw new LastAdminError();
    });
    return true;
  } catch (e) {
    if (e instanceof LastAdminError) return false;
    throw e;
  }
}
class LastAdminError extends Error {}
