import { env } from "@/lib/env";
import { currentUser } from "@/lib/guard";
import { ImportError, runImport } from "@/lib/transfer";

/** Route statt Server Action: Rechte werden geprüft, bevor der Upload gelesen wird. */
export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(env.baseUrl()).origin) return Response.json({}, { status: 403 });
  if ((await currentUser())?.role !== "admin") return Response.json({}, { status: 403 });
  const max = (Number(process.env.MAX_IMPORT_MB) || 200) * 1024 * 1024;
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const c of (req.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += c.byteLength;
    if (size > max) return Response.json({ error: "importSize" }, { status: 413 });
    chunks.push(c);
  }
  try {
    return Response.json(await runImport(new Uint8Array(Buffer.concat(chunks)), new URL(req.url).searchParams.get("vorschau") === "1"));
  } catch (e) {
    if (e instanceof ImportError) return Response.json({ error: e.code }, { status: 400 });
    console.error("Import fehlgeschlagen:", (e as Error).message);
    return Response.json({ error: "generic" }, { status: 500 });
  }
}
