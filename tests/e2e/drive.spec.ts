import { expect, test, type Page } from '@playwright/test';

/** Google simulado: login, pasta, envio retomável, listagem e download. */
async function mockGoogle(page: Page, options: { deny?: boolean; full?: boolean } = {}) {
  const drive = { uploads: [] as { meta: any; body: Buffer }[], folders: 0, scopes: [] as string[] };
  await page.route('https://nominatim.openstreetmap.org/**', (route) => route.fulfill({ json: { lat: '0', lon: '0', display_name: 'Rio', address: { city: 'Rio' } } }));
  await page.exposeFunction('__scope', (scope: string) => void drive.scopes.push(scope));
  await page.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>${!options.deny},initTokenClient:(c)=>({requestAccessToken(){__scope(c.scope);setTimeout(()=>c.callback({access_token:'tok',expires_in:3599}))}})}}}`,
    }));
  let meta: any;
  await page.route('https://www.googleapis.com/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'Location' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (url.pathname.startsWith('/upload/')) {
      if (request.method() === 'POST') {
        if (options.full) return route.fulfill({ status: 403, headers, json: { error: { errors: [{ reason: 'storageQuotaExceeded' }] } } });
        meta = request.postDataJSON();
        return route.fulfill({ headers: { ...headers, Location: 'https://www.googleapis.com/upload/drive/v3/files?upload_id=1' }, body: '' });
      }
      drive.uploads.push({ meta, body: request.postDataBuffer()! });
      return route.fulfill({ headers, json: { id: 'b1' } });
    }
    expect(request.headers().authorization).toBe('Bearer tok');
    if (url.pathname.endsWith('/b1')) return route.fulfill({ headers, contentType: 'application/zip', body: drive.uploads[0]!.body });
    if (request.method() === 'POST') return route.fulfill({ headers, json: { id: `folder${++drive.folders}` } });
    if (url.searchParams.get('q')!.includes('folder')) return route.fulfill({ headers, json: { files: [] } });
    return route.fulfill({ headers, json: { files: drive.uploads.map(({ meta, body }) => ({ id: 'b1', name: meta.name, createdTime: '2026-12-25T10:00:00Z', size: String(body.length) })) } });
  });
  return drive;
}
async function albumWithPhoto(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Adicionar' }).first().click();
  await page.getByLabel('Usar a localização das fotos').setInputFiles('tests/fixtures/gps.jpg');
  await expect(page.getByRole('button', { name: 'Abrir foto 1' })).toBeVisible();
}
async function openBackup(page: Page) {
  // Depois de excluir a viagem, o painel já está fechado.
  const close = page.getByRole('complementary').getByRole('button', { name: 'Fechar' });
  if (await close.isVisible()) await close.click();
  await page.getByRole('button', { name: 'Backup' }).click();
}

test('faz backup no Drive e restaura depois de excluir a viagem', async ({ page }) => {
  const drive = await mockGoogle(page);
  await albumWithPhoto(page);
  await openBackup(page);
  await page.getByRole('button', { name: 'Fazer backup no Drive' }).click();
  await expect(page.getByText('Backup salvo no Google Drive.')).toBeVisible();
  expect(drive.uploads).toHaveLength(1);
  expect(drive.uploads[0]!.meta).toMatchObject({ mimeType: 'application/zip', parents: ['folder1'] });
  expect(drive.uploads[0]!.body.subarray(0, 2).toString()).toBe('PK');
  expect(drive.scopes).toEqual(['https://www.googleapis.com/auth/drive.file']);

  await page.getByRole('complementary').getByRole('button', { name: 'Fechar' }).click();
  await page.getByRole('button', { name: 'Viagens' }).click();
  await page.getByRole('button', { name: /Rio.*1 foto/ }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Excluir viagem' }).click();
  await expect(page.getByText('Seu mapa está em branco')).toBeVisible();

  await openBackup(page);
  await page.getByRole('button', { name: 'Restaurar do Drive' }).click();
  await page.getByRole('button', { name: /25 de dez/ }).click();
  await expect(page.getByText('Backup aberto: 1 viagem e 1 foto.')).toBeVisible();
});

test('explica quando a permissão é negada', async ({ page }) => {
  await mockGoogle(page, { deny: true });
  await albumWithPhoto(page);
  await openBackup(page);
  await page.getByRole('button', { name: 'Fazer backup no Drive' }).click();
  await expect(page.getByRole('alert')).toContainText('marque a permissão do Drive');
});

test('explica quando o Drive está cheio', async ({ page }) => {
  await mockGoogle(page, { full: true });
  await albumWithPhoto(page);
  await openBackup(page);
  await page.getByRole('button', { name: 'Fazer backup no Drive' }).click();
  await expect(page.getByRole('alert')).toContainText('sem espaço');
});
