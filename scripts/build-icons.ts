// Gera os PNGs do PWA a partir de public/icons/icon.svg: bun scripts/build-icons.ts
import { chromium } from '@playwright/test';

const svg = await Bun.file('public/icons/icon.svg').text();
const browser = await chromium.launch();
const icons = [
  { file: 'icon-192.png', size: 192, scale: 1 },
  { file: 'icon-512.png', size: 512, scale: 1 },
  { file: 'apple-touch-icon.png', size: 180, scale: 1 },
  // Maskable: o Android corta até 20% da borda.
  { file: 'maskable-512.png', size: 512, scale: 0.8 },
];
for (const { file, size, scale } of icons) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:#0a111b"><style>svg{width:${size * scale}px;display:block}</style>${svg}`);
  await page.screenshot({ path: `public/icons/${file}` });
  await page.close();
}
await browser.close();
