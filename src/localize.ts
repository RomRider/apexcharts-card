import en from './translations/card/en.json';

// The text the card shows itself, by key. Every key has an English text; a translation can have any part of
// them, English fills in the rest. A text can hold `{name}` variables; with a `count`, a key ending in `.one`,
// `.few`, `.other`... is picked by the language's plural rules.
export type CardStrings = Record<string, string>;
export type CardKey = keyof typeof en | `range.last.${string}`;

// A new language: its translations/card/<language>.json, imported and added here
const TRANSLATIONS: Record<string, CardStrings> = { en };

/** The text of `key` in `language` (`getLang`): its base language (`pt` for `pt-BR`), else English, else the key */
export function localize(
  language: string | undefined,
  key: CardKey,
  vars: Record<string, string | number> = {},
  translations: Record<string, CardStrings> = TRANSLATIONS,
): string {
  const lang = language || 'en';
  const english: CardStrings = translations.en ?? en;
  const sources = [translations[lang], translations[lang.split('-')[0]], english, en];
  const keys = [key as string];
  if (typeof vars.count === 'number') {
    let form = 'other';
    try {
      form = new Intl.PluralRules(lang).select(vars.count);
    } catch {
      // An unknown language: its `other` form
    }
    keys.unshift(`${key}.${form}`, `${key}.other`);
  }
  let text: string | undefined;
  // The language's own forms first, then English's
  for (const source of sources) {
    text = keys.map((k) => source?.[k]).find((t) => t !== undefined);
    if (text !== undefined) break;
  }
  return (text ?? key).replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}
