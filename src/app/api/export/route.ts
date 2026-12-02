import { todayIn } from "@/lib/dates";
import { env } from "@/lib/env";
import { currentUser } from "@/lib/guard";
import { buildExport } from "@/lib/transfer";

export async function GET() {
  if ((await currentUser())?.role !== "admin") return new Response(null, { status: 403 });
  return new Response((await buildExport()) as Uint8Array<ArrayBuffer>, {
    headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="napfnotiz-${todayIn(env.timezone())}.zip"`, "Cache-Control": "no-store" },
  });
}
