import { get } from 'svelte/store';
import { afterEach, expect, it, vi } from 'vitest';
import { initializeLocale, locale, setLocale, t, formatDate } from '$lib/i18n';

const navigatorLanguage = (value: string) => vi.spyOn(navigator, 'language', 'get').mockReturnValue(value);

afterEach(() => {
  vi.restoreAllMocks();
});

it('selects Simplified Chinese from a Chinese browser and reacts to manual selection', async () => {
  navigatorLanguage('zh-Hant-TW');
  await initializeLocale();
  expect(get(locale)).toBe('zh-CN');
  expect(get(t)('Settings')).toBe('设置');
  expect(document.documentElement.lang).toBe('zh-CN');

  void setLocale('en');
  expect(get(locale)).toBe('en');
  expect(get(t)('Settings')).toBe('Settings');
  expect(document.documentElement.lang).toBe('en');
  await initializeLocale();
  expect(get(locale)).toBe('en');
});

it('falls back to English for unsupported browsers, invalid preferences, and unknown keys', async () => {
  navigatorLanguage('de-DE');
  localStorage.setItem('herdr-ui-language', 'de');
  await initializeLocale();
  expect(get(locale)).toBe('en');
  await setLocale('zh-CN');
  expect(get(t)('Hi {name}', { name: 'A {name}' })).toBe('Hi A {name}');
  expect(get(t)('Hi {name}')).toBe('Hi {name}');
  expect(get(t)('constructor')).toBe('constructor');
  expect(get(t)('{connected}/{total} relays', { connected: 0, total: 2 })).toBe('0/2 个中继');
});

it('keeps the manual locale for the session if preference reads and writes fail', async () => {
  navigatorLanguage('en-US');
  vi.spyOn(localStorage, 'getItem').mockImplementation(() => { throw new DOMException('denied', 'SecurityError'); });
  vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new DOMException('denied', 'SecurityError'); });
  await initializeLocale();
  await setLocale('zh-CN');
  expect(get(locale)).toBe('zh-CN');
  expect(get(t)('Back')).toBe('返回');
});

it('formats dates with the selected locale', () => {
  const date = Date.UTC(2026, 0, 2);
  const options = { month: 'long', timeZone: 'UTC' } as const;
  expect(formatDate(date, 'en', options)).toBe('January');
  expect(formatDate(date, 'zh-CN', options)).toBe('一月');
});
