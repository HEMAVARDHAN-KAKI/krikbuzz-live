/**
 * Zero-dependency generator for valid 192x192 & 512x512 PWA PNG icons.
 * Uses Node's built-in zlib to encode an RGB PNG cricket-ball mark.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '..', 'client', 'public');

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function generatePng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.29;
  const dotX = size * 0.76;
  const dotY = size * 0.22;
  const dotR = size * 0.085;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const dDot = Math.hypot(x - dotX, y - dotY);

      // Default stadium navy background #070d18
      let cr = 7, cg = 13, cb = 24, ca = 255;

      // Subtle emerald border ring
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y);
      if (edge > size * 0.04 && edge < size * 0.065) {
        cr = 16; cg = 120; cb = 92;
      }

      // Cricket ball circle
      if (dist <= r) {
        const shade = Math.max(0.65, 1 - (dx * -0.4 + dy * -0.4) / (r * 2.2));
        cr = Math.min(255, Math.round(220 * shade));
        cg = Math.min(255, Math.round(42 * shade));
        cb = Math.min(255, Math.round(42 * shade));

        // Diagonal seam highlight
        const seamDist = Math.abs((dx + dy) / Math.SQRT2);
        if (seamDist < size * 0.018 && Math.floor((dx - dy) / (size * 0.04)) % 2 === 0) {
          cr = 254; cg = 243; cb = 199;
        }
      }

      // Diagonal electric lightning bolt highlight across ball
      const nx = (x - cx) / r;
      const ny = (y - cy) / r;
      const inUpperBolt = ny >= -0.78 && ny <= 0.12 && nx >= -0.32 - (0.12 - ny) * -0.45 && nx <= 0.25 - (0.12 - ny) * -0.35;
      const inLowerBolt = ny >= -0.02 && ny <= 0.85 && nx >= -0.18 + (ny - 0.0) * -0.05 && nx <= 0.36 - (ny - 0.0) * 0.52;
      if (dist <= r * 1.02 && (inUpperBolt || inLowerBolt)) {
        cr = 250; cg = 204; cb = 21;
      }

      // Live green dot
      if (dDot <= dotR) {
        cr = 16; cg = 185; cb = 129;
      }

      raw[idx] = cr;
      raw[idx + 1] = cg;
      raw[idx + 2] = cb;
      raw[idx + 3] = ca;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([signature, chunk('IHDR', ihdr), chunk('IDAT', compressed), chunk('IEND', Buffer.alloc(0))]);
}

fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'icon-192.png'), generatePng(192));
fs.writeFileSync(path.join(publicDir, 'icon-512.png'), generatePng(512));
console.log('Generated icon-192.png and icon-512.png');
