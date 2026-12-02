/** Nur Namen als Vorlage. Bewusst keine Intervalle: Die legt der Tierarzt fest. */
export const SPECIES = {
  dog: { icon: "🐕", care: ["rabies", "dhpp", "leptospirosis", "kennelCough", "deworming", "ticksFleas", "checkup"] },
  cat: { icon: "🐈", care: ["rabies", "catFluPanleukopenia", "felv", "deworming", "ticksFleas", "checkup"] },
  rabbit: { icon: "🐇", care: ["myxomatosis", "rhd", "parasites", "teeth", "claws", "checkup"] },
  guinea_pig: { icon: "🐹", care: ["parasites", "teeth", "claws", "checkup"] },
  hamster: { icon: "🐹", care: ["parasites", "teeth", "checkup"] },
  ferret: { icon: "🦦", care: ["rabies", "distemper", "deworming", "ticksFleas", "checkup"] },
  bird: { icon: "🐦", care: ["parasites", "beakClaws", "checkup"] },
  other: { icon: "🐾", care: ["parasites", "checkup"] },
} as const;

export type Species = keyof typeof SPECIES;
export const SPECIES_KEYS = Object.keys(SPECIES) as Species[];
export const speciesIcon = (s: string) => SPECIES[s as Species]?.icon ?? "🐾";

export const FOOD_KINDS = ["wet", "dry", "snack", "raw", "supplement", "other"] as const;
export const RATINGS = ["likes", "ok", "dislikes"] as const;
export const RATING_ICON: Record<string, string> = { likes: "😋", ok: "😐", dislikes: "🙅" };
