import { expect, test, type Page } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile-portrait-360x800', width: 360, height: 800, shortLandscape: false },
  { name: 'mobile-landscape-667x375', width: 667, height: 375, shortLandscape: true },
  { name: 'mobile-landscape-844x390', width: 844, height: 390, shortLandscape: true },
  { name: 'tablet-portrait-768x1024', width: 768, height: 1024, shortLandscape: false },
  { name: 'desktop-1440x900', width: 1440, height: 900, shortLandscape: false },
] as const;

async function assertNoHorizontalOverflow(page: Page, context: string) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, `${context}: overflow horizontal (${scrollWidth} > ${innerWidth})`).toBeLessThanOrEqual(innerWidth);
}

for (const vp of VIEWPORTS) {
  test(`responsividade em ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('./');
    await expect(page.getByTestId('globe')).toHaveAttribute('data-status', 'ready');

    // 1. Sem overflow horizontal no estado inicial
    await assertNoHorizontalOverflow(page, `${vp.name} inicial`);

    // 2. Botões visíveis do header dentro dos limites da tela
    const headerButtons = page.locator('header button:visible');
    const count = await headerButtons.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const box = await headerButtons.nth(i).boundingBox();
      expect(box, `${vp.name} header button ${i}`).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(-1);
      expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 1);
    }

    // 3. Landscape curto esconde barra inferior mobile-nav
    if (vp.shortLandscape) {
      await expect(page.locator('.mobile-nav')).toHaveCount(0);
    }

    // 4. StylePicker sem overflow horizontal
    await page.getByTestId('style-picker-trigger').click();
    const picker = page.getByTestId('style-picker');
    await expect(picker).toBeVisible();
    await assertNoHorizontalOverflow(page, `${vp.name} style-picker`);
    const pickerBox = (await picker.boundingBox())!;
    expect(pickerBox.x + pickerBox.width).toBeLessThanOrEqual(vp.width + 1);
    expect(pickerBox.y + pickerBox.height).toBeLessThanOrEqual(vp.height + 1);
    await picker.getByRole('button', { name: 'Fechar' }).click();
    await expect(picker).toBeHidden();

    // 5. TripList sem overflow horizontal e posição correta do drawer
    await page.getByRole('button', { name: 'Viagens' }).first().click();
    const tripDrawer = page.getByRole('complementary');
    await expect(tripDrawer).toBeVisible();
    await assertNoHorizontalOverflow(page, `${vp.name} trip-list`);
    if (vp.shortLandscape) {
      const box = (await tripDrawer.boundingBox())!;
      expect(box.x).toBeGreaterThan(vp.width * 0.35);
      expect(box.height).toBeGreaterThanOrEqual(vp.height - 2);
    }
    await tripDrawer.getByRole('button', { name: 'Fechar' }).click();
    await expect(tripDrawer).toBeHidden();

    // 6. PhotosImportPanel (somente quando o botão está no header ou via empty state)
    const importTrigger = page.getByTestId('import-photos-trigger');
    if (await importTrigger.isVisible()) {
      await importTrigger.click();
    } else {
      await page.getByRole('button', { name: 'Google Fotos' }).first().click();
    }
    const importDrawer = page.getByRole('complementary');
    await expect(importDrawer).toBeVisible();
    await assertNoHorizontalOverflow(page, `${vp.name} photos-import`);
    if (vp.shortLandscape) {
      const box = (await importDrawer.boundingBox())!;
      expect(box.x).toBeGreaterThan(vp.width * 0.35);
      expect(box.height).toBeGreaterThanOrEqual(vp.height - 2);
    }
    await importDrawer.getByRole('button', { name: 'Fechar' }).click();
    await expect(importDrawer).toBeHidden();
  });
}
