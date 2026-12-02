import Link from "next/link";
import { getTranslations } from "next-intl/server";
export default async function NotFound() {
  const t = await getTranslations("common");
  return <main className="mx-auto max-w-md space-y-4 px-4 py-16 text-center"><h1>{t("notFound")}</h1><p>{t("notFoundText")}</p><Link className="btn" href="/">{t("toHome")}</Link></main>;
}
