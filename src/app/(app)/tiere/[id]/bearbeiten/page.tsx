import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { eq } from "drizzle-orm";
import { PetForm } from "@/components/PetForm";
import { db } from "@/db";
import { pets } from "@/db/schema";
import { isUuid } from "@/lib/data";
import { requireEditor } from "@/lib/guard";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireEditor();
  const { id } = await params;
  const [pet] = isUuid(id) ? await db.select().from(pets).where(eq(pets.id, id)) : [];
  if (!pet) notFound();
  const t = await getTranslations("common");
  return <><h1>{t("edit")}</h1><div className="card"><PetForm pet={pet} /></div></>;
}
