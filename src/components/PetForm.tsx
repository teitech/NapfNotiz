"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { savePet } from "@/app/actions/pets";
import type { pets } from "@/db/schema";
import { SPECIES_KEYS } from "@/lib/species";
import { Field } from "./Field";
import { Form } from "./Form";
import { PhotoField } from "./PhotoField";

export function PetForm({ pet }: { pet?: typeof pets.$inferSelect }) {
  const t = useTranslations();
  const [species, setSpecies] = useState(pet?.species ?? "cat");
  return (
    <Form action={savePet.bind(null, pet?.id ?? null)} submit={t("common.save")}>
      <Field label={`${t("common.name")} *`} name="name" maxLength={80} defaultValue={pet?.name} required />
      <div>
        <label className="label" htmlFor="species">{t("pets.species")}</label>
        <select id="species" name="species" className="input" value={species} onChange={(e) => setSpecies(e.target.value)}>{SPECIES_KEYS.map((s) => <option key={s} value={s}>{t(`species.${s}`)}</option>)}</select>
      </div>
      {species === "other" && <Field label={t("pets.speciesLabel")} name="speciesLabel" maxLength={80} defaultValue={pet?.speciesLabel ?? ""} />}
      <Field label={`${t("pets.birth")} (${t("common.optional")})`} name="birthDate" type="date" defaultValue={pet?.birthDate ?? ""} />
      <Field label={t("common.notes")} name="notes" as="textarea" maxLength={2000} defaultValue={pet?.notes ?? ""} />
      <PhotoField has={!!pet?.photoId} />
    </Form>
  );
}
