import "server-only";
import { and, eq, like } from "drizzle-orm";
import { db } from "@/db";
import { verification } from "@/db/schema";

/** Vergisst alle gemerkten Geräte eines Kontos: Dort wird wieder der zweite Faktor verlangt. */
export const forgetDevices = (userId: string, on: Pick<typeof db, "delete"> = db) =>
  on.delete(verification).where(and(eq(verification.value, userId), like(verification.identifier, "trust-device-%")));
