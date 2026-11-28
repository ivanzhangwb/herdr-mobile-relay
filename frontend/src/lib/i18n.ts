import { derived, writable } from 'svelte/store';

export type Locale = 'en' | 'zh-CN';
export type TranslationValues = Record<string, string | number>;
export type Translate = (source: string, values?: TranslationValues) => string;

type Catalog = Readonly<Record<string, string>>;

const preferenceKey = 'herdr-ui-language';
const chineseCatalogs = import.meta.glob<Catalog>([
  './locales/zh-core.ts',
  './locales/zh-settings.ts',
  './locales/zh-home.ts',
  './locales/zh-terminal.ts',
], { import: 'default' });
export const english = translator({});
const language = writable<{ locale: Locale; translate: Translate }>({ locale: 'en', translate: english });
let chinese: Catalog | undefined;
let chineseRequest: Promise<Catalog> | undefined;
let revision = 0;

export const locale = derived(language, ($language) => $language.locale);
export const t = derived(language, ($language) => $language.translate);

function browserLocale(value: string): Locale {
  return /^zh(?:-|$)/i.test(value) ? 'zh-CN' : 'en';
}

function translator(catalog: Catalog): Translate {
  return (source, values) => {
    const text = Object.hasOwn(catalog, source) ? catalog[source] : source;
    if (!values) return text;
    return text.replace(/\{([\w-]+)\}/g, (placeholder, key: string) =>
      Object.hasOwn(values, key) ? String(values[key]) : placeholder,
    );
  };
}

export function preloadChinese(): Promise<Catalog> {
  return chineseRequest ??= Promise.allSettled(Object.values(chineseCatalogs).map((load) => load()))
    .then((results) => {
      const catalog: Catalog = Object.assign({}, ...results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []));
      if (results.every((result) => result.status === 'fulfilled')) chinese = catalog;
      else chineseRequest = undefined;
      return catalog;
    });
}

async function applyLocale(next: Locale): Promise<void> {
  const request = ++revision;
  const translate = next === 'zh-CN' ? translator(chinese ?? await preloadChinese()) : english;
  if (request !== revision) return;
  document.documentElement.lang = next;
  language.set({ locale: next, translate });
}

export function initializeLocale(): Promise<void> {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(preferenceKey);
  } catch {
    // A blocked or unavailable storage API still allows a session preference.
  }
  return applyLocale(saved === 'en' || saved === 'zh-CN' ? saved : browserLocale(navigator.language));
}

export function setLocale(next: Locale): Promise<void> {
  try {
    localStorage.setItem(preferenceKey, next);
  } catch {
    // Keep the choice for the current session.
  }
  return applyLocale(next);
}

export function formatDate(value: Date | number, language: Locale, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(language, options).format(value);
}
