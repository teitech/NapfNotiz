import "server-only";
import { reminderTick } from "./reminders";

const g = globalThis as unknown as { __nnTimer?: NodeJS.Timeout };

export function startReminderLoop() {
  if (g.__nnTimer) return;
  const run = () => reminderTick().catch((e) => console.error("Erinnerungslauf fehlgeschlagen:", e.message));
  setTimeout(run, 15_000).unref();
  g.__nnTimer = setInterval(run, 30 * 60_000);
  g.__nnTimer.unref();
}
