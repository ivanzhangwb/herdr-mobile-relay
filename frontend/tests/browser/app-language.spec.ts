import { expect, test } from '@playwright/test';
import { boot, fedora } from '../support/journey-relay';

test.describe('unsupported browser language', () => {
  test.use({ locale: 'fr-FR' });

  test('defaults to English, switches the open shell, and restores the manual preference', async ({ page }) => {
    const catalogs: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.startsWith('/assets/zh-')) catalogs.push(request.url());
    });
    await page.addInitScript(() => {
      localStorage.setItem('herdr_speech_language', 'fr');
    });
    await page.goto('/');
    const root = page.locator('html');
    const header = page.getByRole('banner');
    await expect(root).toHaveAttribute('lang', 'en');
    await expect(header.getByRole('navigation', { name: 'Application' })).toBeVisible();
    expect(catalogs).toEqual([]);
    await header.getByRole('button', { name: 'Settings', exact: true }).click();
    const language = page.locator('#ui-language');
    await expect(page.getByLabel('App Language', { exact: true })).toHaveValue('en');
    await expect(language.getByRole('option', { name: 'English' })).toHaveAttribute('lang', 'en');
    await expect(language.getByRole('option', { name: '简体中文' })).toHaveAttribute('lang', 'zh-CN');

    await language.selectOption('zh-CN');
    await expect(root).toHaveAttribute('lang', 'zh-CN');
    await expect(header.getByRole('heading', { name: '设置' })).toBeVisible();
    await expect(header.getByRole('navigation', { name: '应用导航' })).toBeVisible();
    await expect(page.getByLabel('应用语言', { exact: true })).toHaveValue('zh-CN');
    await expect(page.locator('#speech-language')).toHaveValue('fr');
    await header.getByRole('button', { name: '更多', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: '更多' });
    await expect(dialog.getByRole('button', { name: '管理工作区' })).toBeVisible();
    await dialog.getByRole('button', { name: '关闭' }).click();
    await header.getByRole('button', { name: '返回' }).click();
    await expect(header.getByRole('img', { name: '已连接 0/0 个中继' })).toBeVisible();

    await page.reload();
    await expect(root).toHaveAttribute('lang', 'zh-CN');
    await header.getByRole('button', { name: '设置', exact: true }).click();
    await expect(language).toHaveValue('zh-CN');
    await language.selectOption('en');
    await expect(root).toHaveAttribute('lang', 'en');
    await expect(header.getByRole('heading', { name: 'Settings' })).toBeVisible();
  });
});

test('updates an open pairing toast and preserves the relay name', async ({ page }) => {
  await page.clock.install();
  const label = 'Settings {relay}';
  await boot(page, [{ ...fedora, label, token: 'truncated-key' }]);
  const toast = page.locator('.toast');
  await expect(toast).toHaveText(`${label} needs pairing. Import a device invitation link.`);
  await page.getByRole('banner').getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('App Language', { exact: true }).selectOption('zh-CN');
  await expect(toast).toHaveText(`${label} 需要配对。请导入设备邀请链接。`);
});

test.describe('Chinese browser language', () => {
  test.use({ locale: 'zh-TW' });

  test('uses Simplified Chinese and retains an English override after reload', async ({ page }) => {
    await page.goto('/');
    const root = page.locator('html');
    const header = page.getByRole('banner');
    await expect(root).toHaveAttribute('lang', 'zh-CN');
    await header.getByRole('button', { name: '设置', exact: true }).click();
    await page.getByLabel('应用语言', { exact: true }).selectOption('en');
    await expect(header.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await page.reload();
    await expect(root).toHaveAttribute('lang', 'en');
    await expect(header.getByRole('navigation', { name: 'Application' })).toBeVisible();
  });

  test('starts and switches for the session when local storage access is denied', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() { throw new DOMException('Storage blocked', 'SecurityError'); },
      });
    });
    await page.goto('/');
    const root = page.locator('html');
    const header = page.getByRole('banner');
    await expect(root).toHaveAttribute('lang', 'zh-CN');
    await header.getByRole('button', { name: '设置', exact: true }).click();
    await page.getByLabel('应用语言', { exact: true }).selectOption('en');
    await expect(header.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(root).toHaveAttribute('lang', 'en');
    await page.reload();
    await expect(root).toHaveAttribute('lang', 'zh-CN');
    await expect(header.getByRole('heading', { name: '设置' })).toBeVisible();
    await expect(page.getByLabel('应用语言', { exact: true })).toHaveValue('zh-CN');
    expect(errors).toEqual([]);
  });
});
