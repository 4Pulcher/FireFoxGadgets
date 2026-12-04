#!/usr/bin/env node
/**
 * generate-icons.js - regenerates the toolbar/icon PNGs (16/32/48/96 px)
 * for every addon in ../addons/<name>/.
 *
 * Pure Node.js, no dependencies. Run from anywhere:
 *   node tools/generate-icons.js
 *
 * Icons are drawn on a 4x supersampled RGBA canvas with simple shape
 * primitives, then box-downsampled and encoded as PNG (zlib deflate).
 */
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const ADDONS_DIR = path.join(__dirname, "..", "addons");
const SIZES = [16, 32, 48, 96];
const SS = 4; // supersampling factor
const WHITE = [1, 1, 1];

// ---------- tiny canvas ----------
function makeCanvas(size) {
  const w = size * SS;
  return { w, buf: new Float32Array(w * w * 4) }; // RGBA floats 0..1
}

function blendPx(c, x, y, r, g, b, a) {
  if (x < 0 || y < 0 || x >= c.w || y >= c.w || a <= 0) return;
  const i = (y * c.w + x) * 4;
  const ia = 1 - a;
  c.buf[i] = c.buf[i] * ia + r * a;
  c.buf[i + 1] = c.buf[i + 1] * ia + g * a;
  c.buf[i + 2] = c.buf[i + 2] * ia + b * a;
  c.buf[i + 3] = Math.min(1, c.buf[i + 3] + a);
}

// shapes take coordinates in a normalized 0..1 space
function rect(c, x0, y0, x1, y1, col, a) {
  const X0 = x0 * c.w, Y0 = y0 * c.w, X1 = x1 * c.w, Y1 = y1 * c.w;
  for (let y = Math.floor(Y0); y < Math.ceil(Y1); y++)
    for (let x = Math.floor(X0); x < Math.ceil(X1); x++) {
      const cov = Math.max(0, Math.min(x + 1, X1) - Math.max(x, X0)) *
                  Math.max(0, Math.min(y + 1, Y1) - Math.max(y, Y0));
      if (cov > 0) blendPx(c, x, y, col[0], col[1], col[2], cov * a);
    }
}

function circle(c, cx, cy, r, col, a) {
  const CX = cx * c.w, CY = cy * c.w, R = r * c.w;
  for (let y = Math.floor(CY - R); y <= Math.ceil(CY + R); y++)
    for (let x = Math.floor(CX - R); x <= Math.ceil(CX + R); x++) {
      const dx = x + 0.5 - CX, dy = y + 0.5 - CY;
      const d = Math.sqrt(dx * dx + dy * dy);
      const cov = Math.max(0, Math.min(1, R - d + 0.5));
      if (cov > 0) blendPx(c, x, y, col[0], col[1], col[2], cov * a);
    }
}

function ring(c, cx, cy, r, t, col, a) {
  const CX = cx * c.w, CY = cy * c.w, R = r * c.w, ri = R - t * c.w;
  for (let y = Math.floor(CY - R); y <= Math.ceil(CY + R); y++)
    for (let x = Math.floor(CX - R); x <= Math.ceil(CX + R); x++) {
      const dx = x + 0.5 - CX, dy = y + 0.5 - CY;
      const d = Math.sqrt(dx * dx + dy * dy);
      const cov = Math.max(0, Math.min(1, R - d + 0.5)) - Math.max(0, Math.min(1, d - ri + 0.5));
      if (cov > 0) blendPx(c, x, y, col[0], col[1], col[2], cov * a);
    }
}

function roundRect(c, x0, y0, x1, y1, rad, col, a) {
  rect(c, x0 + rad, y0, x1 - rad, y1, col, a);
  rect(c, x0, y0 + rad, x1, y1 - rad, col, a);
  circle(c, x0 + rad, y0 + rad, rad, col, a);
  circle(c, x1 - rad, y0 + rad, rad, col, a);
  circle(c, x0 + rad, y1 - rad, rad, col, a);
  circle(c, x1 - rad, y1 - rad, rad, col, a);
}

function triangle(c, p1, p2, p3, col, a) {
  const P1 = p1.map(v => v * c.w), P2 = p2.map(v => v * c.w), P3 = p3.map(v => v * c.w);
  const minX = Math.min(P1[0], P2[0], P3[0]), maxX = Math.max(P1[0], P2[0], P3[0]);
  const minY = Math.min(P1[1], P2[1], P3[1]), maxY = Math.max(P1[1], P2[1], P3[1]);
  const sign = (x1, y1, x2, y2, x3, y3) => (x1 - x3) * (y2 - y3) - (x2 - x3) * (y1 - y3);
  const area = sign(P1[0], P1[1], P2[0], P2[1], P3[0], P3[1]);
  if (area === 0) return;
  const edge = (px, py, ax, ay, bx, by) => sign(px, py, ax, ay, bx, by) / area;
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++)
    for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
      let cov = 0;
      for (const [ox, oy] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
        const px = x + ox, py = y + oy;
        const w1 = edge(px, py, P1[0], P1[1], P2[0], P2[1]);
        const w2 = edge(px, py, P2[0], P2[1], P3[0], P3[1]);
        const w3 = edge(px, py, P3[0], P3[1], P1[0], P1[1]);
        if (w1 >= 0 && w2 >= 0 && w3 >= 0) cov += 0.25;
      }
      if (cov > 0) blendPx(c, x, y, col[0], col[1], col[2], cov * a);
    }
}

function arrowDown(c, cx, top, bottom, headW, headH, shaftW, col, a) {
  rect(c, cx - shaftW / 2, top, cx + shaftW / 2, bottom - headH, col, a);
  triangle(c, [cx - headW / 2, bottom - headH], [cx + headW / 2, bottom - headH], [cx, bottom], col, a);
}


function star(c, cx, cy, rOut, rIn, col, a) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const ang = -Math.PI / 2 + i * Math.PI / 5;
    pts.push([cx + r * Math.cos(ang), cy + r * Math.sin(ang)]);
  }
  for (let i = 0; i < 10; i++) triangle(c, [cx, cy], pts[i], pts[(i + 1) % 10], col, a);
}

// ---------- PNG encode ----------
function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePNG(c, size) {
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, aSum = 0, wSum = 0;
      for (let sy = 0; sy < SS; sy++)
        for (let sx = 0; sx < SS; sx++) {
          const i = ((y * SS + sy) * c.w + (x * SS + sx)) * 4;
          const al = c.buf[i + 3];
          if (al > 0) { r += c.buf[i] * al; g += c.buf[i + 1] * al; b += c.buf[i + 2] * al; wSum += al; }
          aSum += al;
        }
      const o = (y * size + x) * 4;
      if (wSum > 0) {
        out[o] = Math.round(255 * (r / wSum));
        out[o + 1] = Math.round(255 * (g / wSum));
        out[o + 2] = Math.round(255 * (b / wSum));
      }
      out[o + 3] = Math.round(255 * (aSum / (SS * SS)));
    }
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0; // filter: None
    out.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

// ---------- designs ----------
const DESIGNS = {
  "copy-links-in-selection": (c) => {
    const blue = [0.20, 0.49, 0.90];
    rect(c, 0, 0, 1, 1, blue, 1);
    roundRect(c, 0.30, 0.16, 0.84, 0.70, 0.06, WHITE, 0.55); // copy square (back)
    roundRect(c, 0.16, 0.30, 0.70, 0.84, 0.06, WHITE, 1);     // front square
    ring(c, 0.40, 0.57, 0.10, 0.045, blue, 1);                // chain link
    ring(c, 0.60, 0.57, 0.10, 0.045, blue, 1);
    rect(c, 0.40, 0.525, 0.60, 0.615, blue, 1);               // bar between rings
  },
  "image-harvester": (c) => {
    const green = [0.25, 0.66, 0.38];
    rect(c, 0, 0, 1, 1, green, 1);
    roundRect(c, 0.16, 0.14, 0.84, 0.66, 0.05, WHITE, 1);      // photo frame
    circle(c, 0.36, 0.30, 0.06, green, 1);                     // sun
    triangle(c, [0.24, 0.58], [0.44, 0.30], [0.60, 0.58], green, 1); // mountain
    triangle(c, [0.46, 0.58], [0.62, 0.40], [0.78, 0.58], green, 1);
    arrowDown(c, 0.5, 0.72, 0.92, 0.24, 0.12, 0.09, WHITE, 1); // download arrow
  },
  "open-links-in-selection": (c) => {
    const orange = [0.93, 0.47, 0.13];
    rect(c, 0, 0, 1, 1, orange, 1);
    roundRect(c, 0.30, 0.20, 0.86, 0.60, 0.05, WHITE, 0.55);   // back tab
    roundRect(c, 0.14, 0.32, 0.70, 0.72, 0.05, WHITE, 1);      // front tab
    rect(c, 0.20, 0.80, 0.62, 0.88, WHITE, 1);                // arrow shaft
    triangle(c, [0.62, 0.70], [0.62, 0.98], [0.84, 0.84], WHITE, 1); // arrow head
  },
  "toggle-autoscroll": (c) => {
    const indigo = [0.24, 0.29, 0.67];
    rect(c, 0, 0, 1, 1, indigo, 1);
    triangle(c, [0.28, 0.34], [0.50, 0.12], [0.72, 0.34], WHITE, 1); // up
    rect(c, 0.44, 0.28, 0.56, 0.46, WHITE, 1);
    rect(c, 0.20, 0.50, 0.80, 0.56, WHITE, 0.8);              // divider
    rect(c, 0.44, 0.54, 0.56, 0.72, WHITE, 1);
    triangle(c, [0.28, 0.66], [0.72, 0.66], [0.50, 0.88], WHITE, 1); // down
  },
  "bookmark-manager": (c) => {
    const violet = [0.42, 0.25, 0.75];
    rect(c, 0, 0, 1, 1, violet, 1);
    rect(c, 0.34, 0.10, 0.66, 0.68, WHITE, 1);                       // bookmark ribbon
    triangle(c, [0.34, 0.68], [0.66, 0.68], [0.50, 0.88], WHITE, 1); // pointed tail
    star(c, 0.50, 0.36, 0.13, 0.055, violet, 1);                     // star cut-out
  },
  "images-from-selected-tabs": (c) => {
    const teal = [0.00, 0.54, 0.54];
    rect(c, 0, 0, 1, 1, teal, 1);
    roundRect(c, 0.30, 0.14, 0.86, 0.62, 0.05, WHITE, 0.55);   // back tab
    roundRect(c, 0.14, 0.28, 0.72, 0.86, 0.05, WHITE, 1);      // front tab with photo
    circle(c, 0.32, 0.42, 0.05, teal, 1);
    triangle(c, [0.22, 0.70], [0.38, 0.48], [0.52, 0.70], teal, 1);
    triangle(c, [0.40, 0.70], [0.54, 0.56], [0.66, 0.70], teal, 1);
    rect(c, 0.76, 0.16, 0.84, 0.60, WHITE, 0.8);              // page edge
  }
};

// ---------- main ----------
// Walks the addons tree and writes icons into EVERY directory whose
// manifest.json references icon files: the add-on root and all versions/.
let count = 0;
const found = [];
(function walk(d) {
  const entries = fs.readdirSync(d, { withFileTypes: true });
  if (fs.existsSync(path.join(d, "manifest.json"))) found.push(d);
  for (const e of entries) if (e.isDirectory()) walk(path.join(d, e.name));
})(ADDONS_DIR);
for (const dir of found) {
  let iconsRef = null;
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
    iconsRef = m.icons || (m.browser_action && m.browser_action.default_icon);
  } catch (e) { continue; }
  if (!iconsRef) continue;
  const rel = path.relative(ADDONS_DIR, dir);
  const addonName = rel.split(path.sep)[0];
  const design = DESIGNS[addonName];
  if (!design) { console.warn("no icon design for", addonName); continue; }
  for (const size of SIZES) {
    const c = makeCanvas(size);
    design(c);
    fs.writeFileSync(path.join(dir, `icon-${size}.png`), encodePNG(c, size));
    count++;
  }
  console.log(`icons for ${addonName} -> ${rel}`);
}
console.log(`done, ${count} PNGs written.`);
