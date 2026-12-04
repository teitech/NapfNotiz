// Erzeugt aus public/logo.svg die Bildmarke (ohne Schriftzug) und die App-Symbole: node scripts/icons.mjs
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const logo = readFileSync("public/logo.svg", "utf8");
const scale = Number(/matrix\(([\d.]+),/.exec(logo)[1]);
const paths = [...logo.matchAll(/<path d="([^"]+)"[^>]*\/>/g)];

// Pfade des Schriftzugs reichen tiefer als der Napf; alle Koordinaten sind absolut.
const BOWL_BOTTOM = 460;
let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
const mark = paths.filter(([, d]) => {
  const n = d.match(/-?[\d.]+/g).map(Number);
  const ys = n.filter((_, i) => i % 2 === 1);
  if (Math.max(...ys) > BOWL_BOTTOM) return false;
  n.forEach((v, i) => { if (i % 2) { y0 = Math.min(y0, v); y1 = Math.max(y1, v); } else { x0 = Math.min(x0, v); x1 = Math.max(x1, v); } });
  return true;
});
const [w, h] = [(x1 - x0) * scale, (y1 - y0) * scale];
const side = Math.ceil(Math.max(w, h));
const vx = Math.floor(x0 * scale - (side - w) / 2), vy = Math.floor(y0 * scale - (side - h) / 2);
const box = [x0, y0, w / scale, h / scale].map((v) => Math.round(v * scale)).join(" ");
const body = mark.map(([p]) => p).join("\n    ");
const markSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" style="fill-rule:evenodd;clip-rule:evenodd;stroke-linejoin:round;stroke-miterlimit:2;">
  <g transform="matrix(${scale},0,0,${scale},0,0)">
    ${body}
  </g>
</svg>
`;
writeFileSync("public/logo-mark.svg", markSvg);

// Bildmarke auf Weiß; der Rand hält sie bei "maskable" in der sicheren Zone.
const icon = (pad) => {
  const full = side / (1 - 2 * pad);
  const o = (full - side) / 2;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx - o} ${vy - o} ${full} ${full}"><rect x="${vx - o}" y="${vy - o}" width="${full}" height="${full}" fill="#fff"/>${markSvg.replace(/^<svg[^>]*>|<\/svg>\s*$/g, "")}</svg>`);
};
for (const [name, size, pad] of [["icon-192", 192, 0.05], ["icon-512", 512, 0.05], ["maskable-512", 512, 0.12], ["apple-touch-icon", 180, 0.06]]) {
  await sharp(icon(pad)).resize(size).png().toFile(`public/icons/${name}.png`);
}
