import { getRequestConfig } from "next-intl/server";

// Weitere Sprachen: messages/<code>.json anlegen und hier auswählen. Vorerst nur Deutsch.
export default getRequestConfig(async () => {
  const locale = "de";
  return {
    locale,
    timeZone: process.env.TIMEZONE || "Europe/Berlin",
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
