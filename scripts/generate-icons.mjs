import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const MASTER_LOGO = path.join(ROOT, 'src', 'assets', 'tradediary_logo.webp');
const PUBLIC_DIR = path.join(ROOT, 'public');

// Simplified crisp TD monogram SVG matching the master logo's shape and gold-on-dark palette
const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="tdGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#e2c39d"/>
      <stop offset="50%" stop-color="#c9a47a"/>
      <stop offset="100%" stop-color="#9e7a54"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="14" fill="#0b0d12"/>
  <!-- T -->
  <path d="M8 14 H34 V22 H25 V50 H17 V22 H8 Z" fill="url(#tdGold)"/>
  <!-- D -->
  <path d="M29 14 H41 C51.5 14 57 21 57 32 C57 43 51.5 50 41 50 H29 V42 H40.5 C46.5 42 49.5 38 49.5 32 C49.5 26 46.5 22 40.5 22 H29 Z M31 24 H37 V40 H31 Z" fill="url(#tdGold)"/>
</svg>
`;

/**
 * Build a standard multi-image ICO file from an array of PNG buffers.
 */
function buildIcoFromPngs(pngBuffers) {
  const count = pngBuffers.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  const dataOffsetStart = headerSize + count * dirEntrySize;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = 1 (ICO)
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = dataOffsetStart;

  for (const { size, buffer } of pngBuffers) {
    const entry = Buffer.alloc(dirEntrySize);
    entry.writeUInt8(size === 256 ? 0 : size, 0); // width
    entry.writeUInt8(size === 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // color palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(buffer.length, 8); // image size
    entry.writeUInt32LE(offset, 12); // image offset
    dirEntries.push(entry);
    offset += buffer.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffers.map((p) => p.buffer)]);
}

async function main() {
  // 1. Write crisp simplified SVG favicon matching master
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.svg'), FAVICON_SVG, 'utf8');

  // 2. Render 16x16 and 32x32 PNGs from simplified SVG for crispness at small sizes
  const svgBuf = Buffer.from(FAVICON_SVG, 'utf8');
  const png16 = await sharp(svgBuf).resize(16, 16).png().toBuffer();
  const png32 = await sharp(svgBuf).resize(32, 32).png().toBuffer();

  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-16x16.png'), png16);
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon-32x32.png'), png32);

  // 3. Build favicon.ico (16 + 32)
  const ico = buildIcoFromPngs([
    { size: 16, buffer: png16 },
    { size: 32, buffer: png32 },
  ]);
  fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.ico'), ico);

  // 4. Generate Apple Touch Icon (180x180) and PWA icons (192x192, 512x512) from master logo
  await sharp(MASTER_LOGO)
    .resize(180, 180, { fit: 'cover' })
    .png()
    .toFile(path.join(PUBLIC_DIR, 'apple-touch-icon.png'));

  await sharp(MASTER_LOGO)
    .resize(192, 192, { fit: 'cover' })
    .png()
    .toFile(path.join(PUBLIC_DIR, 'pwa-192x192.png'));

  await sharp(MASTER_LOGO)
    .resize(512, 512, { fit: 'cover' })
    .png()
    .toFile(path.join(PUBLIC_DIR, 'pwa-512x512.png'));

  // 5. Generate maskable 512x512 with ~20% safe padding on #0b0d12
  const innerSize = Math.round(512 * 0.6); // 20% padding on each side = 60% inner size (~307px)
  const paddedLogo = await sharp(MASTER_LOGO)
    .resize(innerSize, innerSize, { fit: 'cover' })
    .png()
    .toBuffer();

  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: '#0b0d12',
    },
  })
    .composite([{ input: paddedLogo, gravity: 'center' }])
    .png()
    .toFile(path.join(PUBLIC_DIR, 'pwa-maskable-512x512.png'));

  console.log('Generated all favicons and PWA icons successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
