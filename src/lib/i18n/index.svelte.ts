import { messages, type Lang, type MessageKey } from './messages';

export type { MessageKey } from './messages';

const KEY = 'photo-earth:lang';
export const languages: { value: Lang; label: string }[] = [
  { value: 'pt-BR', label: 'Português' },
  { value: 'en-US', label: 'English' },
  { value: 'es-ES', label: 'Español' },
];

function detect(): Lang {
  const candidates = [localStorage.getItem(KEY), ...navigator.languages];
  for (const candidate of candidates) {
    const match = languages.find(({ value }) => candidate && value.slice(0, 2) === candidate.slice(0, 2).toLowerCase());
    if (match) return match.value;
  }
  return 'en-US';
}

class I18n {
  #lang = $state<Lang>(detect());
  get lang() {
    return this.#lang;
  }
  set lang(value: Lang) {
    this.#lang = value;
    localStorage.setItem(KEY, value);
  }
}
export const i18n = new I18n();

/** Aceita {nome} e {n|singular|plural}. */
export function t(key: MessageKey, params: Record<string, string | number> = {}) {
  return messages[i18n.lang][key].replace(/\{(\w+)(?:\|([^|}]+)\|([^}]+))?\}/g, (_, name: string, one?: string, many?: string) => {
    const value = params[name] ?? '';
    return one ? `${value} ${value === 1 ? one : many}` : String(value);
  });
}

/** "AAAA-MM" para "março de 2024", sem passar por fuso horário. */
export function formatMonth(date: string) {
  if (!date) return '';
  const [year, month] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(i18n.lang, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(year!, month! - 1, 1));
}
export const monthNames = () =>
  Array.from({ length: 12 }, (_, month) => new Intl.DateTimeFormat(i18n.lang, { month: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, month, 1)));
export const formatDateTime = (value: number | string) => new Intl.DateTimeFormat(i18n.lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
export const formatBytes = (bytes: number) =>
  new Intl.NumberFormat(i18n.lang, { style: 'unit', unit: bytes < 1e9 ? 'megabyte' : 'gigabyte', maximumFractionDigits: 1 }).format(bytes / (bytes < 1e9 ? 1e6 : 1e9));
