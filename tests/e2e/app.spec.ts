import { expect, test, type Page } from '@playwright/test';

const FIXTURES = 'tests/fixtures';
const errors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page, context }) => {
  const list: string[] = [];
  errors.set(page, list);
  page.on('pageerror', (error) => list.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && list.push(message.text()));
  // Nenhum teste chama serviço externo.
  await context.route('https://nominatim.openstreetmap.org/**', (route) => {
    const search = new URL(route.request().url()).pathname.endsWith('/search');
    const place = { lat: '-22.9068', lon: '-43.1729', name: 'Rio', display_name: 'Rio', address: { city: 'Rio de Janeiro', country: 'Brasil' } };
    return route.fulfill({ json: search ? [place] : place });
  });
});
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]));

async function open(page: Page) {
  await page.goto('./');
  await expect(page.getByTestId('globe')).toHaveAttribute('data-status', 'ready');
}
async function addTrip(page: Page, ...files: string[]) {
  await page.getByRole('button', { name: /^Adicionar/ }).first().click();
  await page.getByLabel('Usar a localização das fotos').setInputFiles(files.map((file) => `${FIXTURES}/${file}`));
}
async function openBackup(page: Page) {
  await page.getByRole('button', { name: 'Fechar' }).first().click();
  await page.getByRole('button', { name: /backup/i }).first().click();
}

test('usa o renderizador esperado', async ({ page }, info) => {
  await open(page);
  await expect(page.getByTestId('globe')).toHaveAttribute('data-backend', info.project.name.includes('webgpu') ? 'WebGPU' : 'WebGL 2');
});

test('se a GPU cair, o globo volta sozinho', async ({ page }) => {
  await page.addInitScript(() => {
    if (!('GPUAdapter' in window)) return;
    const request = GPUAdapter.prototype.requestDevice;
    GPUAdapter.prototype.requestDevice = async function (descriptor) {
      const device = await request.call(this, descriptor);
      ((window as any).devices ??= []).push(device);
      return device;
    };
  });
  await open(page);
  test.skip(test.info().project.name !== 'desktop-webgpu', 'simula a queda pelo dispositivo WebGPU');
  await page.evaluate(() => (window as any).devices[0].destroy());
  await expect.poll(() => page.evaluate(() => (window as any).devices.length)).toBe(2);
  await expect(page.getByTestId('globe')).toHaveAttribute('data-status', 'ready');
});

test('GPS e data da foto criam a viagem, e tudo sobrevive ao recarregar', async ({ page }) => {
  await open(page);
  await addTrip(page, 'gps.jpg');
  await expect(page.getByLabel('Lugar')).toHaveValue('Rio de Janeiro, Brasil');
  await expect(page.getByRole('button', { name: 'Abrir foto 1' })).toBeVisible();
  await expect(page.getByLabel('Mês')).toHaveValue('03');
  await expect(page.getByLabel('Ano', { exact: true })).toHaveValue('2024');
  await page.getByLabel('Lugar').fill('Carnaval no Rio');
  await page.getByLabel('Anotações').fill('Bloco às 8h');
  await expect(page.getByText('Salvo neste aparelho')).toBeAttached();
  await page.reload();
  await page.getByRole('button', { name: 'Viagens' }).click();
  await page.getByRole('button', { name: /Carnaval no Rio/ }).last().click();
  await expect(page.getByLabel('Anotações')).toHaveValue('Bloco às 8h');
  await expect(page.getByRole('button', { name: 'Abrir foto 1' })).toBeVisible();
});

test('digitar enquanto fotos processam não perde nada', async ({ page }) => {
  await open(page);
  await addTrip(page, 'gps.jpg', 'plain.jpg', 'gps.jpg', 'plain.jpg');
  await page.getByLabel('Anotações').pressSequentially('escrevendo durante a importação', { delay: 15 });
  await expect(page.getByRole('button', { name: 'Abrir foto 4' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Viagens' }).click();
  await page.getByRole('button', { name: /Rio de Janeiro.*4 foto/ }).click();
  await expect(page.getByLabel('Anotações')).toHaveValue('escrevendo durante a importação');
  await expect(page.getByRole('button', { name: 'Abrir foto 4' })).toBeVisible();
});

test('HEIC do iPhone abre por WebAssembly', async ({ page }) => {
  await open(page);
  await addTrip(page, 'gps.jpg', 'iphone.heic');
  await page.getByRole('button', { name: 'Abrir foto 2' }).click();
  const image = page.getByRole('dialog').getByRole('img').last();
  await expect.poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(100);
});

test('foto sem GPS: toque no globo posiciona', async ({ page }) => {
  await open(page);
  await addTrip(page, 'plain.jpg');
  await expect(page.getByText('Toque no globo para posicionar 1 foto')).toBeVisible();
  const box = (await page.getByTestId('globe').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.45);
  await expect(page.getByRole('button', { name: 'Abrir foto 1' })).toBeVisible();
});

test('arquivo exportado abre em outro aparelho', async ({ page, browser }) => {
  await open(page);
  await addTrip(page, 'gps.jpg');
  await expect(page.getByRole('button', { name: 'Abrir foto 1' })).toBeVisible();
  await openBackup(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar arquivo' }).click();
  const file = await (await download).path();

  const other = await browser.newContext({ locale: 'en-US', baseURL: test.info().project.use.baseURL });
  const second = await other.newPage();
  await second.goto('./');
  await second.getByRole('button', { name: /^Back/ }).first().click();
  await second.getByLabel('Open backup file').setInputFiles({ name: 'photo-earth.zip', mimeType: 'application/zip', buffer: await import('node:fs').then((fs) => fs.readFileSync(file)) });
  await expect(second.getByText('Backup opened: 1 trip and 1 photo.')).toBeVisible();
  await second.getByRole('button', { name: 'Close' }).first().click();
  await second.getByRole('button', { name: 'Trips' }).click();
  await expect(second.getByRole('button', { name: /Rio de Janeiro.*1 photo/ })).toBeVisible();
  await other.close();
});

test('Fazer backup no Drive abre o menu de compartilhar com o ZIP', async ({ page }) => {
  await page.addInitScript(() => {
    Object.assign(navigator, {
      canShare: () => true,
      share: async (data: ShareData) => void ((window as any).shared = { name: data.files![0]!.name, size: data.files![0]!.size }),
    });
  });
  await open(page);
  await addTrip(page, 'gps.jpg');
  await expect(page.getByRole('button', { name: 'Abrir foto 1' })).toBeVisible();
  await openBackup(page);
  await page.getByRole('button', { name: 'Fazer backup no Drive' }).click();
  await expect(page.getByText('Backup enviado ao app escolhido.')).toBeVisible();
  const shared = await page.evaluate(() => (window as any).shared);
  expect(shared.name).toMatch(/^trip-album-.*\.zip$/);
  expect(shared.size).toBeGreaterThan(1000);
});

test('sem menu de compartilhar, baixa o arquivo e aponta para o Drive', async ({ page }) => {
  await page.addInitScript(() => Object.assign(navigator, { canShare: () => false }));
  await open(page);
  await addTrip(page, 'gps.jpg');
  await expect(page.getByRole('button', { name: 'Abrir foto 1' })).toBeVisible();
  await openBackup(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Fazer backup no Drive' }).click();
  expect((await download).suggestedFilename()).toMatch(/^trip-album-.*\.zip$/);
  await expect(page.getByRole('link', { name: 'Abrir o Google Drive' })).toHaveAttribute('href', /drive\.google\.com/);
});

test('abre e funciona sem internet', async ({ page, context }) => {
  await open(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('globe')).toHaveAttribute('data-status', 'ready');
  await addTrip(page, 'gps.jpg');
  await expect(page.getByRole('button', { name: 'Abrir foto 1' })).toBeVisible();
  errors.set(page, errors.get(page)!.filter((text) => !text.includes('ERR_INTERNET_DISCONNECTED')));
});

test('zoom troca para a textura 8K comprimida, na posição certa', async ({ page }) => {
  test.skip(test.info().project.name.includes('mobile'), 'roda do mouse só no desktop');
  // Saara: areia no norte. Com a textura invertida, o mesmo ponto cai no Atlântico Sul.
  await page.route('**/search?**', (route) => route.fulfill({ json: [{ lat: '23', lon: '8', display_name: 'Saara' }] }));
  await open(page);
  // Desliga rótulos de países para que a amostra de pixel leia a areia da textura 8K, não uma etiqueta.
  await page.getByTestId('style-picker-trigger').click();
  await page.getByTestId('toggle-countries').click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Adicionar viagem' }).click();
  await page.getByRole('searchbox').fill('Saara');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Saara' }).click();
  await page.getByRole('button', { name: 'Fechar' }).first().click();
  await page.mouse.move(720, 450);
  await expect(async () => {
    await page.mouse.wheel(0, -240);
    await expect(page.getByTestId('globe')).toHaveAttribute('data-texture', '8k', { timeout: 1500 });
  }).toPass({ timeout: 90_000 });
  await expect(async () => {
    const png = (await page.screenshot({ clip: { x: 600, y: 330, width: 40, height: 40 } })).toString('base64');
    const [red, , blue] = await page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const context = new OffscreenCanvas(1, 1).getContext('2d')!;
      context.drawImage(bitmap, 0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    }, png);
    expect(red!).toBeGreaterThan(blue! + 20);
  }).toPass({ timeout: 30_000 });
});

test('alterna presets de mundo e UI, persiste e permite combinar separadamente', async ({ page }) => {
  await open(page);
  const globe = page.getByTestId('globe');
  await expect(globe).toHaveAttribute('data-world-style', 'realistic');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'editorial-dark');

  await page.getByTestId('style-picker-trigger').click();
  const picker = page.getByTestId('style-picker');
  await expect(picker).toBeVisible();

  for (const [world, theme] of [
    ['lowpoly', 'swiss-stone'],
    ['cartoon', 'ink-zine'],
    ['atlas', 'parchment-atlas'],
    ['realistic', 'editorial-dark'],
  ] as const) {
    await picker.locator(`[data-preset="${world}"]`).click();
    await expect(globe).toHaveAttribute('data-world-style', world);
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  }

  // Combinação independente: mundo atlas + interface swiss-stone
  await picker.locator('[data-world-option="atlas"]').click();
  await picker.locator('[data-ui-option="swiss-stone"]').click();
  await expect(globe).toHaveAttribute('data-world-style', 'atlas');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'swiss-stone');

  // Escape fecha primeiro o picker
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();

  // Persiste após recarregar
  await page.reload();
  await expect(page.getByTestId('globe')).toHaveAttribute('data-status', 'ready');
  await expect(page.getByTestId('globe')).toHaveAttribute('data-world-style', 'atlas');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'swiss-stone');
});

test('mostra fronteiras e bandeiras dos países e ativa cores sólidas por país', async ({ page }) => {
  await open(page);
  const globe = page.getByTestId('globe');
  await expect(globe).toHaveAttribute('data-countries', 'true');
  await expect(globe).toHaveAttribute('data-country-colors', 'false');
  await expect.poll(() => globe.locator('.country-label[data-visible="true"]').count()).toBeGreaterThan(0);

  await page.getByTestId('style-picker-trigger').click();
  await page.getByTestId('toggle-country-colors').click();
  await expect(globe).toHaveAttribute('data-country-colors', 'true');

  // Testa também o modo low-poly com cores sólidas por país
  await page.getByTestId('style-picker').locator('[data-preset="lowpoly"]').click();
  await expect(globe).toHaveAttribute('data-world-style', 'lowpoly');
  await expect(globe).toHaveAttribute('data-country-colors', 'true');

  // Desliga fronteiras e bandeiras
  await page.getByTestId('toggle-countries').click();
  await expect(globe).toHaveAttribute('data-countries', 'false');
  await expect.poll(() => globe.locator('.country-label[data-visible="true"]').count()).toBe(0);
});

test('importa ZIP do Google Takeout e cria viagens separadas por localização', async ({ page }) => {
  const fs = await import('node:fs');
  const { BlobWriter, Uint8ArrayReader, TextReader, ZipWriter } = await import('@zip.js/zip.js');
  const writer = new ZipWriter(new BlobWriter('application/zip'));
  const plainBytes = fs.readFileSync(`${FIXTURES}/plain.jpg`);
  await writer.add('Takeout/Google Photos/paris.jpg', new Uint8ArrayReader(new Uint8Array(plainBytes)));
  await writer.add(
    'Takeout/Google Photos/paris.jpg.json',
    new TextReader(JSON.stringify({ geoData: { latitude: 48.8566, longitude: 2.3522 }, photoTakenTime: { timestamp: '1718452800' } })),
  );
  await writer.add('Takeout/Google Photos/tokyo.jpg', new Uint8ArrayReader(new Uint8Array(plainBytes)));
  await writer.add(
    'Takeout/Google Photos/tokyo.jpg.supplemental-metadata.json',
    new TextReader(JSON.stringify({ geoData: { latitude: 35.6895, longitude: 139.6917 }, photoTakenTime: { timestamp: '1700000000' } })),
  );
  const zipBuffer = Buffer.from(await (await writer.close()).arrayBuffer());

  await open(page);
  await page.getByRole('button', { name: 'Google Fotos' }).first().click();
  await page.getByTestId('takeout-zip-input').setInputFiles({
    name: 'takeout.zip',
    mimeType: 'application/zip',
    buffer: zipBuffer,
  });
  await expect(page.getByText(/Importado: 2 fotos em 2 viagens/)).toBeVisible();
  await page.getByRole('complementary').getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Viagens' }).click();
  await expect(page.getByText(/2 países · 2 viagens/)).toBeVisible();
});

test('conecta Google Photos Picker API simulada e posiciona foto no globo', async ({ page }) => {
  const fs = await import('node:fs');
  const plainBytes = fs.readFileSync(`${FIXTURES}/plain.jpg`);

  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:(c)=>({requestAccessToken(){setTimeout(()=>c.callback({access_token:'gphoto-tok',expires_in:3599}))}})}}}`,
    }),
  );
  await page.route('https://photospicker.googleapis.com/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname.endsWith('/sessions') && req.method() === 'POST') {
      return route.fulfill({ headers, json: { id: 'sess-1', pickerUri: 'https://photos.google.com/picker/sess-1', mediaItemsSet: true, pollingConfig: { pollInterval: '1.5s' } } });
    }
    if (url.pathname.endsWith('/mediaItems')) {
      return route.fulfill({
        headers,
        json: { mediaItems: [{ id: 'm1', type: 'PHOTO', createTime: '2025-05-10T12:00:00Z', mediaFile: { baseUrl: 'https://lh3.mock.local/p/m1', mimeType: 'image/jpeg', filename: 'picked.jpg' } }] },
      });
    }
    return route.fulfill({ status: 200, headers, body: '{}' });
  });
  await page.route('https://lh3.mock.local/**', (route) =>
    route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'image/jpeg', body: plainBytes }),
  );
  await page.addInitScript(() => {
    window.open = () => null;
  });

  await open(page);
  await page.getByRole('button', { name: 'Google Fotos' }).first().click();
  await page.getByTestId('google-client-id-input').fill('teste-fotos.apps.googleusercontent.com');
  await page.getByTestId('google-client-id-save').click();
  await page.getByTestId('google-photos-connect').click();

  await expect(page.getByText('Toque no globo para posicionar 1 foto')).toBeVisible();
  const box = (await page.getByTestId('globe').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.45);
  await expect(page.getByRole('button', { name: 'Abrir foto 1' })).toBeVisible();
});

test('explora fotos direto na tela inicial pelo TripDock e navega entre viagens', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Ver com exemplos' }).click();
  await expect(page.getByTestId('trip-dock')).toBeVisible();

  const initialText = await page.getByTestId('trip-dock').innerText();
  await page.getByTestId('dock-next-trip').click();
  await expect.poll(async () => await page.getByTestId('trip-dock').innerText()).not.toBe(initialText);

  // Abre lightbox direto do dock sem entrar no painel de edição
  await page.getByTestId('dock-open-lightbox').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();

  // Controles inteligentes do globo (zoom, reset e guia)
  await page.getByTestId('globe-zoom-in').click();
  await page.getByTestId('globe-zoom-out').click();
  await page.getByTestId('globe-reset').click();
  await page.getByTestId('controls-help-trigger').click();
  await expect(page.getByTestId('controls-help')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('controls-help')).toBeHidden();
});

test('busca cidade offline pela busca rápida e cria viagem em 1 clique', async ({ page }) => {
  await open(page);
  await page.getByTestId('quick-search-trigger').click();
  const modal = page.getByTestId('quick-search');
  await expect(modal).toBeVisible();
  await page.getByTestId('quick-search-input').fill('toquio');
  await expect(modal.getByText(/Tóquio/)).toBeVisible();
  await page.getByTestId('quick-search-create-0').click();
  await expect(page.getByLabel('Lugar')).toHaveValue(/Tóquio/);
});
