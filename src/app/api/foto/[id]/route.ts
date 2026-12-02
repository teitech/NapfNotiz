import { isUuid } from "@/lib/data";
import { currentUser } from "@/lib/guard";
import { getPhoto } from "@/lib/photos";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentUser())) return new Response(null, { status: 401 });
  const { id } = await params;
  const data = isUuid(id) ? await getPhoto(id) : null;
  if (!data) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=86400" } });
}
