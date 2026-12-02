import { describe, expect, it } from "vitest";
import { normalizeBarcode } from "@/lib/barcode";
import { addInterval, daysBetween, hourIn, isIsoDate, todayIn } from "@/lib/dates";
import { currentStage, OVERDUE } from "@/lib/reminder-logic";
import { lookupPetFood } from "@/lib/petfood";
import { csvCell } from "@/lib/transfer";
import de from "../messages/de.json";
import { SPECIES } from "@/lib/species";

describe("Barcode", () => {
  it("prüft Länge und Prüfziffer", () => {
    expect(normalizeBarcode("4017721838764")).toBe("4017721838764");
    expect(normalizeBarcode("4017 7218-38764")).toBe("4017721838764");
    expect(normalizeBarcode("4017721838765")).toBeNull();
    expect(normalizeBarcode("96385074")).toBe("96385074");
    expect(normalizeBarcode("123")).toBeNull();
    expect(normalizeBarcode("abc")).toBeNull();
    expect(normalizeBarcode("")).toBeNull();
  });
  it("vereinheitlicht UPC-A, UPC-E und GTIN-14", () => {
    expect(normalizeBarcode("036000291452")).toBe("0036000291452");
    expect(normalizeBarcode("0036000291452")).toBe("0036000291452");
    expect(normalizeBarcode("04252614")).toBe("0042100005264");
    expect(normalizeBarcode("04017721838764")).toBe("4017721838764");
  });
});

describe("Datum", () => {
  it("kappt Monatsenden", () => {
    expect(addInterval("2027-01-31", 1, "months")).toBe("2027-02-28");
    expect(addInterval("2028-02-29", 1, "years")).toBe("2029-02-28");
    expect(addInterval("2026-12-15", 3, "months")).toBe("2027-03-15");
    expect(addInterval("2026-12-30", 1, "weeks")).toBe("2027-01-06");
  });
  it("kennt Zeitzone und Zeitumstellung", () => {
    const late = new Date("2026-12-31T23:30:00Z");
    expect(todayIn("Europe/Berlin", late)).toBe("2027-01-01");
    expect(hourIn("Europe/Berlin", late)).toBe(0);
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(isIsoDate("2026-02-30")).toBe(false);
  });
});

describe("Erinnerungsstufe", () => {
  const s = [30, 7, 1];
  const set = "2026-01-01";
  it("nimmt nur die aktuelle Stufe", () => {
    expect(currentStage("2026-06-30", set, "2026-05-30", s)).toBeNull();
    expect(currentStage("2026-06-30", set, "2026-05-31", s)).toBe(30);
    expect(currentStage("2026-06-30", set, "2026-06-25", s)).toBe(7);
    expect(currentStage("2026-06-30", set, "2026-06-30", s)).toBe(1);
    expect(currentStage("2026-06-30", set, "2026-07-01", s)).toBe(OVERDUE);
  });
  it("überspringt schon vergangene Stufen", () => {
    expect(currentStage("2026-06-30", "2026-06-10", "2026-06-11", s)).toBeNull();
    expect(currentStage("2026-06-30", "2026-06-10", "2026-06-23", s)).toBe(7);
    expect(currentStage("2026-06-30", "2026-07-05", "2026-07-06", s)).toBeNull();
  });
});

describe("Open Pet Food Facts", () => {
  const answer = (body: string, status = 200) => (async () => new Response(body, { status })) as unknown as typeof fetch;
  it("liefert einen bereinigten Vorschlag", async () => {
    const r = await lookupPetFood("4017721838764", answer(JSON.stringify({ product: { product_name: " A\u0000B\n " + "x".repeat(500), brands: "animonda" } })));
    expect(r.status).toBe("found");
    if (r.status === "found") { expect(r.suggestion.name).toHaveLength(200); expect(r.suggestion.name.startsWith("A B x")).toBe(true); }
  });
  it("übersteht Fehler", async () => {
    expect((await lookupPetFood("4017721838764", answer("", 404))).status).toBe("none");
    expect((await lookupPetFood("4017721838764", answer("{}", 500))).status).toBe("error");
    expect((await lookupPetFood("4017721838764", answer("<html>"))).status).toBe("error");
    expect((await lookupPetFood("4017721838764", answer('{"product":{"brands":5}}'))).status).toBe("error");
    expect((await lookupPetFood("4017721838764", (async () => { throw new Error("x"); }) as unknown as typeof fetch)).status).toBe("error");
    expect((await lookupPetFood("../../x", answer("{}"))).status).toBe("none");
  });
});

it("CSV-Zellen werden nicht als Formel ausgeführt", () => {
  expect(csvCell("=1+1")).toBe("'=1+1");
  expect(csvCell('a;"b"')).toBe('"a;""b"""');
});

it("Jede Vorsorge-Vorlage hat einen Text", () => {
  for (const s of Object.values(SPECIES)) for (const k of s.care) expect(de.careTemplates).toHaveProperty(k);
});

it("Die ausgelieferte Scanner-Datei passt zur Bibliothek", async () => {
  const { readFileSync } = await import("node:fs");
  expect(readFileSync("public/zxing/zxing_reader.wasm").equals(readFileSync("node_modules/zxing-wasm/dist/reader/zxing_reader.wasm"))).toBe(true);
});

it("BASE_URL wird wie im Browser geschrieben, Unbrauchbares abgelehnt", async () => {
  const { env } = await import("@/lib/env");
  const old = process.env.BASE_URL;
  process.env.BASE_URL = "https://Napf.Example.de:443/pfad/";
  expect(env.baseUrl()).toBe("https://napf.example.de");
  process.env.BASE_URL = "napf.example.de";
  expect(() => env.baseUrl()).toThrow("https://");
  process.env.BASE_URL = old;
});
