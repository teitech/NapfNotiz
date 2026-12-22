import "server-only";
import { randomUUID } from "node:crypto";
import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins/two-factor";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { env } from "./env";
import { mailConfigured, sendMail } from "./mail";
import { mailT } from "./mail-text";
import { forgetDevices } from "./trust";

const DAY = 60 * 60 * 24;

function create() {
  const baseURL = env.baseUrl();
  return betterAuth({
    appName: "NapfNotiz",
    baseURL,
    secret: env.secretKey(),
    trustedOrigins: [baseURL],
    telemetry: { enabled: false },
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true, // Konten entstehen nur über Ersteinrichtung und Einladung
      minPasswordLength: 12,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => void (await forgetDevices(user.id)),
      sendResetPassword: async ({ user, token }) => {
        if (!mailConfigured() || !(user as unknown as { active: boolean }).active) return;
        const t = mailT();
        // Nicht warten und Fehler nur vermerken: Die Antwort darf nicht verraten, ob es das Konto gibt.
        void sendMail(
          user.email,
          t("resetSubject"),
          t("resetBody", { name: user.name, url: `${baseURL}/passwort-neu?token=${token}` }),
        ).catch((e) => console.error("Reset-Mail nicht versendet:", (e as Error).message));
      },
    },
    user: {
      additionalFields: {
        role: { type: "string", input: false, defaultValue: "viewer" },
        active: { type: "boolean", input: false, defaultValue: true },
        remindersEnabled: { type: "boolean", input: false, defaultValue: true },
      },
    },
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    rateLimit: {
      enabled: process.env.DISABLE_RATE_LIMIT_FOR_TESTS !== "1",
      storage: "database",
      customRules: { "/get-session": false },
    },
    advanced: {
      database: { generateId: () => randomUUID() },
      useSecureCookies: baseURL.startsWith("https://"),
      ipAddress: { trustedProxies: env.trustedProxies() },
    },
    // Nicht gebrauchte Wege schließen. Vor allem: 2FA lässt sich nicht selbst abschalten.
    disabledPaths: [
      "/sign-up/email",
      "/two-factor/disable",
      "/two-factor/send-otp",
      "/two-factor/verify-otp",
      "/two-factor/get-totp-uri",
      "/update-user",
      "/update-session",
      "/change-email",
      "/delete-user",
      "/link-social",
      "/unlink-account",
      "/sign-in/social",
      "/send-verification-email",
      "/verify-email",
      "/verify-password",
      "/list-accounts",
      "/account-info",
      "/get-access-token",
      "/refresh-token",
      "/delete-user/callback",
    ],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // Passkeys erst nach eingerichtetem TOTP
        if (ctx.path === "/passkey/generate-register-options" || ctx.path === "/passkey/verify-registration") {
          const s = await getSessionFromCtx(ctx);
          if (!s?.user.twoFactorEnabled) throw new APIError("FORBIDDEN", { message: "2FA required" });
        }
      }),
      // Neues Passwort: Auch gemerkte Geräte verlangen wieder den zweiten Faktor.
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/change-password" || ctx.context.returned instanceof Error) return;
        const userId = ctx.context.session?.user.id;
        if (userId) await forgetDevices(userId);
      }),
    },
    databaseHooks: {
      session: {
        create: {
          before: async (s) => {
            const [u] = await db.select({ active: schema.user.active }).from(schema.user).where(eq(schema.user.id, s.userId));
            if (!u?.active) throw new APIError("UNAUTHORIZED", { message: "Invalid email or password", code: "INVALID_EMAIL_OR_PASSWORD" });
          },
        },
      },
    },
    plugins: [
      twoFactor({ issuer: "NapfNotiz", trustDeviceMaxAge: 30 * DAY }),
      passkey({
        rpID: new URL(baseURL).hostname,
        rpName: "NapfNotiz",
        origin: new URL(baseURL).origin,
        // "required": Face ID, Touch ID oder PIN ist Pflicht, ein Passkey ersetzt damit beide Faktoren.
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
      }),
      nextCookies(),
    ],
  });
}

const g = globalThis as unknown as { __nnAuth?: ReturnType<typeof create> };
/** Erst bei Bedarf erzeugen, damit "next build" ohne .env läuft. */
export const getAuth = () => (g.__nnAuth ??= create());
