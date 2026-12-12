/*!
 * 앱 아이콘 생성 — 외부 의존성 없이 PNG 를 직접 쓴다.
 * 잉크 바탕에 팔레트 3색 막대. 슬롯을 갈아 끼우는 도구라는 뜻.
 * Copyright 2026 광교슬리피. All rights reserved.
 */
const fs = require("fs");
const zlib = require("zlib");
const path = require("path");

const S = 256;
const INK = [0x14, 0x30, 0x2e];
const BARS = [[0xc0, 0x39, 0x2b], [0x1e, 0x7a, 0x68], [0x2a, 0x4b, 0x9b]];

const px = Buffer.alloc(S * S * 4);
function set(x, y, c, a) {
  const i = (y * S + x) * 4;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = a === undefined ? 255 : a;
}

for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) set(x, y, INK);

// 세 개의 막대. 가운데가 가장 길다 — 고정된 슬롯과 굴리는 슬롯의 대비.
const barW = 34, gap = 22, heights = [128, 168, 128];
const totalW = barW * 3 + gap * 2;
const x0 = Math.round((S - totalW) / 2);
BARS.forEach((c, k) => {
  const bx = x0 + k * (barW + gap);
  const bh = heights[k];
  const by = Math.round((S - bh) / 2);
  for (let y = by; y < by + bh; y++) {
    for (let x = bx; x < bx + barW; x++) {
      const r = 8;
      const dx = Math.min(x - bx, bx + barW - 1 - x);
      const dy = Math.min(y - by, by + bh - 1 - y);
      if (dx < r && dy < r) {
        const d = Math.hypot(r - dx, r - dy);
        if (d > r) continue;
      }
      set(x, y, c);
    }
  }
});

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([len, body, crc]);
}
let TBL = null;
function crc32(buf) {
  if (!TBL) {
    TBL = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      TBL[n] = c;
    }
  }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = TBL[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return c ^ 0xffffffff;
}

const raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0;
  px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4);
ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0))
]);

const out = path.join(__dirname, "icon.png");
fs.writeFileSync(out, png);
console.log("아이콘 생성: " + out + " (" + S + "x" + S + ", " + png.length + " bytes)");
