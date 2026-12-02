import { addDays, daysBetween } from "./dates";

/** Stufe für "überfällig" */
export const OVERDUE = -1;

/**
 * Aktuelle Erinnerungsstufe oder null.
 * - Es gilt immer nur die kleinste noch nicht überschrittene Stufe (kein Mail-Schwall nach einer Pause).
 * - Eine Stufe, die beim Setzen der Fälligkeit schon erreicht war, entfällt.
 * - Nach dem Fälligkeitstag gibt es genau eine Überfällig-Stufe.
 */
export function currentStage(due: string, dueSetOn: string | null, today: string, stages: number[]): number | null {
  const left = daysBetween(today, due);
  if (left < 0) return dueSetOn && dueSetOn > due ? null : OVERDUE;
  const stage = [...stages].sort((a, b) => a - b).find((s) => left <= s);
  if (stage === undefined) return null;
  if (dueSetOn && addDays(due, -stage) <= dueSetOn) return null;
  return stage;
}
