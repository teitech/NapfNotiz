import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { eq } from "drizzle-orm";
import { FoodForm } from "@/components/FoodForm";
import { db } from "@/db";
import { foods } from "@/db/schema";
import { isUuid } from "@/lib/data";
import { requireEditor } from "@/lib/guard";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireEditor();
  const { id } = await params;
  const [food] = isUuid(id) ? await db.select().from(foods).where(eq(foods.id, id)) : [];
  if (!food) notFound();
  const t = await getTranslations("common");
  return <><h1>{t("edit")}</h1><div className="card"><FoodForm food={food} /></div></>;
}
