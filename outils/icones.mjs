// Dessine les icônes de l'appli : « node outils/icones.mjs »
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const FOND = [21, 87, 214], BLANC = [255, 255, 255], ROSE = [246, 134, 178], MELANGE = [253, 226, 237];
const couleur = (x, y) => {
  const g = Math.hypot(x - 0.4, y - 0.5) < 0.19, d = Math.hypot(x - 0.6, y - 0.5) < 0.19;
  return g && d ? MELANGE : g ? BLANC : d ? ROSE : FOND;
};
const bloc = (type, data) => {
  const t = Buffer.concat([Buffer.from(type), data]), b = Buffer.alloc(8);
  b.writeUInt32BE(data.length, 0); b.writeUInt32BE(crc32(t), 4);
  return Buffer.concat([b.subarray(0, 4), t, b.subarray(4)]);
};
for (const [nom, n] of [['192', 192], ['512', 512], ['apple', 180]]) {
  const px = Buffer.alloc(n * (n * 3 + 1));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const s = [0, 0, 0];
    for (let i = 0; i < 16; i++) couleur((x + (i % 4 + 0.5) / 4) / n, (y + ((i >> 2) + 0.5) / 4) / n).forEach((c, k) => { s[k] += c / 16; });
    s.forEach((c, k) => { px[y * (n * 3 + 1) + 1 + x * 3 + k] = Math.round(c); });
  }
  const t = Buffer.alloc(13);
  t.writeUInt32BE(n, 0); t.writeUInt32BE(n, 4); t[8] = 8; t[9] = 2;
  writeFileSync(new URL(`../public/icones/${nom}.png`, import.meta.url), Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc('IHDR', t), bloc('IDAT', deflateSync(px)), bloc('IEND', Buffer.alloc(0))]));
}
