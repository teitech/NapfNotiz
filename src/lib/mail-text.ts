import { createTranslator } from "next-intl";
import de from "../../messages/de.json";

/** Übersetzer für Mails. Unabhängig von einer Anfrage, damit er auch im Erinnerungslauf funktioniert. */
export const mailT = () => createTranslator({ locale: "de", messages: de, namespace: "mail" });
