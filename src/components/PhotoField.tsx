import { useTranslations } from "next-intl";
import { Field } from "./Field";

export function PhotoField({ has }: { has: boolean }) {
  const t = useTranslations("common");
  return (
    <div>
      <Field label={`${t("photo")} (${t("optional")})`} name="photo" type="file" accept="image/jpeg,image/png,image/webp" hint={t("photoHint")} />
      {has && <label className="check"><input type="checkbox" name="removePhoto" />{t("removePhoto")}</label>}
    </div>
  );
}

export function Photo({ id, alt, fallback, size = 48 }: { id: string | null; alt: string; fallback: string; size?: number }) {
  const style = { width: size, height: size };
  return id ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/api/foto/${id}`} alt={alt} style={style} className="rounded-xl object-cover shrink-0" loading="lazy" />
  ) : (
    <span aria-hidden style={{ ...style, fontSize: size * 0.6 }} className="grid place-items-center shrink-0 rounded-xl bg-bg">{fallback}</span>
  );
}
