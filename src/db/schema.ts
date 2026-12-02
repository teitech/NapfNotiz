import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });
const ts = () => timestamp({ withTimezone: true });

/* ---------- Better Auth ---------- */

export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  createdAt: ts().notNull().defaultNow(),
  updatedAt: ts().notNull().defaultNow(),
  twoFactorEnabled: boolean().default(false),
  role: text().$type<Role>().notNull().default("viewer"),
  active: boolean().notNull().default(true),
  remindersEnabled: boolean().notNull().default(true),
}, (t) => [check("user_role_check", sql`${t.role} in ('admin','member','viewer')`)]);

export const session = pgTable("session", {
  id: text().primaryKey(),
  expiresAt: ts().notNull(),
  token: text().notNull().unique(),
  createdAt: ts().notNull().defaultNow(),
  updatedAt: ts().notNull().defaultNow(),
  ipAddress: text(),
  userAgent: text(),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
}, (t) => [index().on(t.userId)]);

export const account = pgTable("account", {
  id: text().primaryKey(),
  accountId: text().notNull(),
  providerId: text().notNull(),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text(),
  refreshToken: text(),
  idToken: text(),
  accessTokenExpiresAt: ts(),
  refreshTokenExpiresAt: ts(),
  scope: text(),
  password: text(),
  createdAt: ts().notNull().defaultNow(),
  updatedAt: ts().notNull().defaultNow(),
}, (t) => [index().on(t.userId)]);

export const verification = pgTable("verification", {
  id: text().primaryKey(),
  identifier: text().notNull(),
  value: text().notNull(),
  expiresAt: ts().notNull(),
  createdAt: ts().notNull().defaultNow(),
  updatedAt: ts().notNull().defaultNow(),
}, (t) => [index().on(t.identifier)]);

export const twoFactor = pgTable("two_factor", {
  id: text().primaryKey(),
  secret: text().notNull(),
  backupCodes: text().notNull(),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
  verified: boolean().default(true),
  failedVerificationCount: integer().default(0),
  lockedUntil: ts(),
}, (t) => [index().on(t.userId)]);

export const passkey = pgTable("passkey", {
  id: text().primaryKey(),
  name: text(),
  publicKey: text().notNull(),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
  credentialID: text("credential_id").notNull(),
  counter: integer().notNull(),
  deviceType: text().notNull(),
  backedUp: boolean().notNull(),
  transports: text(),
  createdAt: ts(),
  aaguid: text(),
}, (t) => [index().on(t.userId), index().on(t.credentialID)]);

export const rateLimit = pgTable("rate_limit", {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: "number" }).notNull(),
});

/* ---------- NapfNotiz ---------- */

export type Role = "admin" | "member" | "viewer";
export type Rating = "likes" | "ok" | "dislikes";

export const invitations = pgTable("invitations", {
  id: uuid().primaryKey().defaultRandom(),
  email: text().notNull(),
  role: text().$type<Role>().notNull(),
  tokenHash: text().notNull().unique(),
  expiresAt: ts().notNull(),
  acceptedAt: ts(),
  createdAt: ts().notNull().defaultNow(),
});

/** Genau eine Zeile (id = 1). */
export const settings = pgTable("settings", {
  id: integer().primaryKey().default(1),
  lookupEnabled: boolean().notNull().default(true),
  remindersEnabled: boolean().notNull().default(true),
  reminderHour: integer().notNull().default(8),
}, (t) => [check("settings_single_row", sql`${t.id} = 1`), check("settings_hour", sql`${t.reminderHour} between 0 and 23`)]);

/** Fotos liegen in der Datenbank: Ein pg_dump enthält damit alles. */
export const photos = pgTable("photos", {
  id: uuid().primaryKey().defaultRandom(),
  data: bytea().notNull(),
});

export const pets = pgTable("pets", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  species: text().notNull(),
  speciesLabel: text(),
  birthDate: date({ mode: "string" }),
  notes: text(),
  photoId: uuid().references(() => photos.id, { onDelete: "set null" }),
  archivedAt: ts(),
  createdAt: ts().notNull().defaultNow(),
});

export const foods = pgTable("foods", {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  brand: text(),
  kind: text(),
  notes: text(),
  photoId: uuid().references(() => photos.id, { onDelete: "set null" }),
  /** 'manual' oder 'opff' (mit Daten von Open Pet Food Facts vorausgefüllt, Quellenangabe nötig) */
  source: text().notNull().default("manual"),
  createdAt: ts().notNull().defaultNow(),
});

export const foodBarcodes = pgTable("food_barcodes", {
  code: text().primaryKey(),
  foodId: uuid().notNull().references(() => foods.id, { onDelete: "cascade" }),
}, (t) => [index().on(t.foodId)]);

/** Nur anhängen. Die neueste Bewertung je Tier und Futter gilt. */
export const foodRatings = pgTable("food_ratings", {
  id: uuid().primaryKey().defaultRandom(),
  petId: uuid().notNull().references(() => pets.id, { onDelete: "cascade" }),
  foodId: uuid().notNull().references(() => foods.id, { onDelete: "cascade" }),
  rating: text().$type<Rating>().notNull(),
  note: text(),
  /** Name zum Zeitpunkt der Bewertung, bleibt nach dem Löschen eines Kontos lesbar */
  ratedBy: text(),
  ratedAt: ts().notNull().defaultNow(),
}, (t) => [
  index().on(t.foodId, t.petId, t.ratedAt),
  check("rating_check", sql`${t.rating} in ('likes','ok','dislikes')`),
]);

export const careEntries = pgTable("care_entries", {
  id: uuid().primaryKey().defaultRandom(),
  petId: uuid().notNull().references(() => pets.id, { onDelete: "cascade" }),
  title: text().notNull(),
  doneOn: date({ mode: "string" }),
  nextDue: date({ mode: "string" }),
  /** Tag, an dem nextDue gesetzt wurde: Schon vergangene Erinnerungsstufen entfallen. */
  dueSetOn: date({ mode: "string" }),
  repeatEvery: integer(),
  repeatUnit: text().$type<"days" | "weeks" | "months" | "years">(),
  notes: text(),
  /** Gesetzt, sobald die Fälligkeit erledigt oder verworfen wurde. */
  closedAt: ts(),
  createdAt: ts().notNull().defaultNow(),
}, (t) => [
  index().on(t.petId),
  index().on(t.nextDue),
  check("care_has_date", sql`${t.doneOn} is not null or ${t.nextDue} is not null`),
]);

export const remindersSent = pgTable("reminders_sent", {
  careId: uuid().notNull().references(() => careEntries.id, { onDelete: "cascade" }),
  userId: text().notNull().references(() => user.id, { onDelete: "cascade" }),
  /** Tage vor Fälligkeit, -1 = überfällig */
  stage: integer().notNull(),
  dueDate: date({ mode: "string" }).notNull(),
  sentAt: ts().notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.careId, t.userId, t.stage, t.dueDate] })]);
