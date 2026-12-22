import { beforeAll, afterAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import sharp from "sharp";

// Braucht eine leere Test-Datenbank: TEST_DATABASE_URL (wird bei jedem Test geleert!)
const url = process.env.TEST_DATABASE_URL;
process.env.DATABASE_URL = url;
process.env.SECRET_KEY = "test-".repeat(10);
process.env.BASE_URL = "http://localhost:3999";

describe.skipIf(!url)("gegen Postgres", async () => {
  if (!url) return;
  const { db, getPool } = await import("@/db");
  const s = await import("@/db/schema");
  const acc = await import("@/lib/accounts");
  const { getAuth } = await import("@/lib/auth");
  const { sendDueReminders } = await import("@/lib/reminders");
  const { buildExport, runImport, ImportError } = await import("@/lib/transfer");
  const { currentRatings } = await import("@/lib/data");
  const PW = "ein-langes-testpasswort";

  beforeAll(async () => { await migrate(db, { migrationsFolder: "drizzle" }); });
  const wipe = () => getPool().query('truncate "user", invitations, pets, foods, photos, verification, rate_limit cascade');
  beforeEach(async () => { await wipe(); });
  afterAll(async () => { await getPool().end(); });

  const admin = async () => {
    await acc.createFirstAdmin({ name: "Admin", email: "Admin@example.org", password: PW });
    return (await db.select().from(s.user))[0];
  };
  const post = (path: string, body: unknown, cookie = "") =>
    getAuth().handler(new Request(`http://localhost:3999/api/auth${path}`, { method: "POST", headers: { "content-type": "application/json", origin: "http://localhost:3999", cookie }, body: JSON.stringify(body) }));

  it("nur ein erstes Admin-Konto, auch gleichzeitig", async () => {
    const r = await Promise.all([1, 2, 3].map((i) => acc.createFirstAdmin({ name: "A", email: `a${i}@example.org`, password: PW })));
    expect(r.filter(Boolean)).toHaveLength(1);
  });

  it("Einladung gilt genau einmal und mit richtiger Rolle", async () => {
    const link = (await acc.createInvitation("neu@example.org", "viewer"))!;
    const token = link.split("/").pop()!;
    const r = await Promise.all([1, 2].map(() => acc.acceptInvitation(token, { name: "Neu", password: PW })));
    expect(r.filter(Boolean)).toHaveLength(1);
    expect((await db.select().from(s.user))[0].role).toBe("viewer");
    const old = (await acc.createInvitation("alt@example.org", "member"))!.split("/").pop()!;
    expect(await acc.findInvitation(old)).toEqual({ email: "alt@example.org" });
    await db.update(s.invitations).set({ expiresAt: new Date(0) });
    expect(await acc.findInvitation(old)).toBeNull();
    expect(await acc.acceptInvitation(old, { name: "Alt", password: PW })).toBe(false);
  });

  it("der letzte aktive Admin bleibt erhalten", async () => {
    const a = await admin();
    expect(await acc.changeUser(a.id, { role: "member" })).toBe(false);
    expect(await acc.changeUser(a.id, { active: false })).toBe(false);
    expect(await acc.changeUser(a.id, "delete")).toBe(false);
    expect((await db.select().from(s.user))[0].role).toBe("admin");
  });

  it("gesperrte Wege: Registrierung, 2FA abschalten, Profil ändern", async () => {
    for (const p of ["/sign-up/email", "/two-factor/disable", "/update-user", "/delete-user", "/change-email", "/verify-password", "/refresh-token"]) expect((await post(p, {})).status, p).toBe(404);
  });

  it("Anmeldung, Passkey erst nach 2FA, Sperre wirkt", async () => {
    const a = await admin();
    const res = await post("/sign-in/email", { email: "admin@example.org", password: PW });
    expect(res.status).toBe(200);
    const cookie = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    const pk = await getAuth().handler(new Request("http://localhost:3999/api/auth/passkey/generate-register-options", { headers: { cookie } }));
    expect(pk.status).toBe(403);
    await db.update(s.user).set({ active: false }).where(eq(s.user.id, a.id));
    expect((await post("/sign-in/email", { email: "admin@example.org", password: PW })).status).toBe(401);
  });

  it("mit aktiver 2FA reicht das Passwort nicht", async () => {
    const a = await admin();
    await db.update(s.user).set({ twoFactorEnabled: true }).where(eq(s.user.id, a.id));
    const res = await post("/sign-in/email", { email: "admin@example.org", password: PW });
    expect((await res.json()).twoFactorRedirect).toBe(true);
    expect(await db.select().from(s.session)).toHaveLength(0);
    await acc.resetTwoFactor(a.id);
    expect((await db.select().from(s.user))[0].twoFactorEnabled).toBe(false);
  });

  it("Reset-Link setzt das Passwort genau einmal", async () => {
    const a = await admin();
    const token = new URL(await acc.createResetLink(a.id)).searchParams.get("token");
    expect((await post("/reset-password", { token, newPassword: "noch-ein-langes-passwort" })).status).toBe(200);
    expect((await post("/reset-password", { token, newPassword: "noch-ein-langes-passwort" })).status).toBe(400);
    expect((await post("/sign-in/email", { email: "admin@example.org", password: "noch-ein-langes-passwort" })).status).toBe(200);
  });

  it("neues Passwort und Sperre vergessen gemerkte Geräte", async () => {
    const a = await admin();
    const trust = () =>
      db.insert(s.verification).values({ id: crypto.randomUUID(), identifier: `trust-device-${crypto.randomUUID()}`, value: a.id, expiresAt: new Date(Date.now() + 86400_000) });
    const trusted = async () => (await db.select().from(s.verification)).filter((v) => v.identifier.startsWith("trust-device-")).length;
    const login = await post("/sign-in/email", { email: "admin@example.org", password: PW });
    const cookie = login.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

    await trust();
    expect((await post("/change-password", { currentPassword: "falsch-falsch-falsch", newPassword: "noch-ein-langes-passwort" }, cookie)).status).toBe(400);
    expect(await trusted()).toBe(1);
    expect((await post("/change-password", { currentPassword: PW, newPassword: "noch-ein-langes-passwort" }, cookie)).status).toBe(200);
    expect(await trusted()).toBe(0);

    await trust();
    const token = new URL(await acc.createResetLink(a.id)).searchParams.get("token");
    expect((await post("/reset-password", { token, newPassword: "ein-drittes-langes-passwort" })).status).toBe(200);
    expect(await trusted()).toBe(0);

    await acc.createInvitation("zwei@example.org", "admin").then((l) => acc.acceptInvitation(l!.split("/").pop()!, { name: "Zwei", password: PW }));
    await trust();
    await acc.changeUser(a.id, { active: false });
    expect(await trusted()).toBe(0);
  });

  async function seed() {
    const jpg = await sharp({ create: { width: 40, height: 40, channels: 3, background: "red" } }).webp().toBuffer();
    const [ph] = await db.insert(s.photos).values({ data: jpg }).returning();
    const [pet] = await db.insert(s.pets).values({ name: "Mia", species: "cat", photoId: ph.id }).returning();
    const [food] = await db.insert(s.foods).values({ name: "Huhn", brand: "Test" }).returning();
    await db.insert(s.foodBarcodes).values([{ code: "4017721838764", foodId: food.id }, { code: "96385074", foodId: food.id }]);
    await db.insert(s.foodRatings).values([
      { petId: pet.id, foodId: food.id, rating: "likes", ratedAt: new Date("2026-01-01") },
      { petId: pet.id, foodId: food.id, rating: "dislikes", ratedAt: new Date("2026-02-01") },
    ]);
    const [care] = await db.insert(s.careEntries).values({ petId: pet.id, title: "Tollwut", nextDue: "2026-06-30", dueSetOn: "2026-01-01" }).returning();
    return { pet, food, care };
  }

  it("die neueste Bewertung gilt, ein Barcode gehört zu einem Futter", async () => {
    const { food } = await seed();
    expect((await currentRatings(food.id)).map((r) => r.rating)).toEqual(["dislikes"]);
    const [other] = await db.insert(s.foods).values({ name: "B" }).returning();
    await expect(db.insert(s.foodBarcodes).values({ code: "96385074", foodId: other.id })).rejects.toThrow();
  });

  it("Erinnerungen: keine Doppelmails, Fehler wird nachgeholt, Nur-Lesen bekommt keine", async () => {
    await admin();
    const token = (await acc.createInvitation("v@example.org", "viewer"))!.split("/").pop()!;
    await acc.acceptInvitation(token, { name: "V", password: PW });
    await seed();
    const out: string[] = [];
    const send = async (to: string, _s: string, text: string) => { out.push(`${to} ${text}`); };
    await sendDueReminders("2026-06-01", async () => { throw new Error("SMTP weg"); });
    expect(await sendDueReminders("2026-06-01", send)).toBe(1);
    expect(await sendDueReminders("2026-06-02", send)).toBe(0);
    expect(await sendDueReminders("2026-06-24", send)).toBe(1);
    expect(await sendDueReminders("2026-07-03", send)).toBe(1);
    expect(await sendDueReminders("2026-08-03", send)).toBe(0);
    expect(out).toHaveLength(3);
    expect(out.every((x) => x.startsWith("admin@example.org") && x.includes("Mia: Tollwut"))).toBe(true);
    expect(out[2]).toContain("überfällig seit 30.06.2026");
  });

  it("Export und Import: Rundlauf, zweiter Lauf ändert nichts, Vorschau schreibt nichts", async () => {
    await admin();
    await seed();
    const zip = await buildExport();
    const json = strFromU8(unzipSync(zip)["napfnotiz.json"]);
    expect(json).not.toContain("example.org");
    await getPool().query("truncate pets, foods, photos cascade");
    const p = await runImport(zip, true);
    expect(p.ratings.added).toBe(2);
    expect(await db.select().from(s.pets)).toHaveLength(0);
    const first = await runImport(zip, false);
    expect(first).toEqual(p);
    expect(first.photos.added).toBe(1);
    const again = await runImport(zip, false);
    expect(Object.values(again).every((c) => c.added === 0)).toBe(true);
    expect((await db.select().from(s.pets))[0].photoId).toBeTruthy();
    expect(await sendDueReminders("2026-12-24", async () => {})).toBe(0);
  });

  it("Import erkennt Futter am Barcode", async () => {
    await seed();
    const zip = await buildExport();
    await getPool().query("truncate pets, foods, photos cascade");
    const [mine] = await db.insert(s.foods).values({ name: "Mein Huhn" }).returning();
    await db.insert(s.foodBarcodes).values({ code: "96385074", foodId: mine.id });
    const r = await runImport(zip, false);
    expect([r.foods.added, r.barcodes.added]).toEqual([0, 1]);
    const all = await db.select().from(s.foods);
    expect(all.map((f) => f.name)).toEqual(["Mein Huhn"]);
    expect((await currentRatings(mine.id))[0].rating).toBe("dislikes");
  });

  it("lehnt kaputte und manipulierte Dateien ab, ohne etwas zu schreiben", async () => {
    await seed();
    const good = unzipSync(await buildExport());
    const data = JSON.parse(strFromU8(good["napfnotiz.json"]));
    await getPool().query("truncate pets, foods, photos cascade");
    const variant = (d: unknown, extra = {}) => zipSync({ ...good, "napfnotiz.json": strToU8(JSON.stringify(d)), ...extra });
    const photo = Object.keys(good).find((k) => k.startsWith("fotos/"))!;
    for (const bad of [
      strToU8("kein zip"),
      zipSync({ "x.txt": strToU8("x") }),
      variant({ ...data, version: 99 }),
      variant({ ...data, ratings: [{ ...data.ratings[0], petId: "00000000-0000-4000-8000-000000000000" }] }),
      variant({ ...data, barcodes: [{ code: "123", foodId: data.foods[0].id }] }),
      variant(data, { [photo]: strToU8("<svg onload=alert(1)>") }),
    ]) await expect(runImport(bad, false)).rejects.toBeInstanceOf(ImportError);
    expect(await db.select().from(s.pets)).toHaveLength(0);
    expect(await db.select().from(s.foods)).toHaveLength(0);
  });
});
