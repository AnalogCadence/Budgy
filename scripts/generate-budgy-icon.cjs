// Budgy's four-bar brand mark. Platforms apply their own outer icon mask.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const size = 1024;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const { accent } = require("../theme.json");
const accentRgb = accent.slice(1).match(/../g).map((channel) => Number.parseInt(channel, 16));
const bars = [
  [0.280, 0.401, [70, 71, 76]],
  [0.430, 0.298, [249, 250, 249]],
  [0.570, 0.220, accentRgb],
  [0.720, 0.457, [70, 71, 76]],
];
function chunk(name, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length);
  out.write(name, 4, 'ascii');
  data.copy(out, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < out.length - 4; i++) {
    crc ^= out[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, out.length - 4);
  return out;
}
function draw(dark, header = false) {
  const stride = size * 3 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    const ny = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      const glow = 8 * Math.max(0, 1 - Math.hypot(nx - 0.39, ny - 0.20) / 0.86);
      const shade = header ? 48 : Math.round((dark ? 13 : 20) + glow);
      const rgb = [shade, shade, shade + (header ? 3 : 1)];
      for (const [cx, top, color] of bars) {
        const bottom = 0.758;
        const radius = 0.043;
        const spine = clamp(ny, top + radius, bottom - radius);
        const distance = Math.hypot(nx - cx, ny - spine) - radius;
        const opacity = clamp(0.5 - size * distance, 0, 1);
        if (!opacity) continue;
        const lip = 8 * clamp(1 + distance / 0.006, 0, 1);
        for (let c = 0; c < 3; c++) rgb[c] = Math.round(rgb[c] * (1 - opacity) + clamp(color[c] + lip, 0, 255) * opacity);
      }
      const pos = y * stride + 1 + x * 3;
      // PNG Sub filtering uses the unfiltered preceding RGB.
      for (let c = 0; c < 3; c++) raw[pos+c]=rgb[c];
    }
    const start = y * stride;
    for (let j = stride - 1; j >= 4; j--) raw[start+j] -= raw[start+j-3];
    raw[start] = 1;
  }
  const hdr = Buffer.alloc(13);
  hdr.writeUInt32BE(size, 0); hdr.writeUInt32BE(size, 4);
  hdr[8] = 8; hdr[9] = 2; // Opaque RGB for the iPhone launcher.
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',hdr),
    chunk('IDAT', zlib.deflateSync(raw, {level:9})), chunk('IEND', Buffer.alloc(0))]);
}
for (const [name, dark] of [['Budgy-Icon.png', false], ['Budgy-Icon-Dark.png', true]]) {
  fs.writeFileSync(path.join(__dirname,'..','assets',name), draw(dark));
}
fs.writeFileSync(path.join(__dirname, "..", "assets", "Budgy-Icon-Header.png"), draw(false, true));
