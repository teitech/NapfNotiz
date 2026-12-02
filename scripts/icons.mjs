// Erzeugt die App-Symbole: node scripts/icons.mjs
import sharp from "sharp";
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#b4470f"/>
<g fill="#fff"><path d="M120 262h272l34 106a22 22 0 0 1-21 28H107a22 22 0 0 1-21-28z"/><ellipse cx="256" cy="262" rx="140" ry="30"/></g>
<ellipse cx="256" cy="262" rx="112" ry="18" fill="#7a2e08"/>
<path d="M205 328l34 34 68-62" fill="none" stroke="#b4470f" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
<g fill="#ffd9b8"><ellipse cx="256" cy="190" rx="36" ry="30"/><circle cx="208" cy="152" r="16"/><circle cx="240" cy="126" r="17"/><circle cx="274" cy="126" r="17"/><circle cx="305" cy="152" r="16"/></g></svg>`;
for (const [name, size] of [["icon-192", 192], ["icon-512", 512], ["apple-touch-icon", 180]]) await sharp(Buffer.from(svg)).resize(size).png().toFile(`public/icons/${name}.png`);
