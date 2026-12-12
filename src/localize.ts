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

// The units of parse-duration, as Intl names them, by the names the config can use (lower case, no plural `s`)
const OFFSET_UNITS: Record<string, string> = {
  ms: 'millisecond',
  millisecond: 'millisecond',
  s: 'second',
  sec: 'second',
  second: 'second',
  m: 'minute',
  min: 'minute',
  minute: 'minute',
  h: 'hour',
  hr: 'hour',
  hour: 'hour',
  d: 'day',
  day: 'day',
  w: 'week',
  wk: 'week',
  week: 'week',
  mo: 'month',
  mth: 'month',
  month: 'month',
  y: 'year',
  yr: 'year',
  year: 'year',
};

/** An offset (`-1d`, `-1d12h`) written in the language: `-1j` in French. As written where the browser can't. */
export function formatOffset(offset: string, lang: string | undefined): string {
  const part = /\s*([+-]?)\s*(\d+(?:\.\d+)?)\s*([a-zA-Z]+)/;
  const parts = offset.match(new RegExp(part.source, 'g')) ?? [];
  if (!parts.length || parts.join('') !== offset) return offset;
  try {
    return parts
      .map((text, index) => {
        const [, sign, count, name] = part.exec(text) as RegExpExecArray;
        const lower = name.toLowerCase();
        const unit = OFFSET_UNITS[lower] ?? (lower.endsWith('s') ? OFFSET_UNITS[lower.slice(0, -1)] : undefined);
        if (!unit) throw new Error(name);
        // Narrow is how offsets are written (`-1d`), but its minute and month are both `m` in English
        const unitDisplay = unit === 'minute' || unit === 'month' ? 'short' : 'narrow';
        const format = new Intl.NumberFormat(lang || 'en', {
          style: 'unit',
          unit,
          unitDisplay,
          signDisplay: index === 0 && sign ? 'always' : 'never',
        } as Intl.NumberFormatOptions);
        return format.format(Number(sign === '-' ? `-${count}` : count));
      })
      .join(' ');
  } catch {
    // An unknown unit or language, or a browser without unit formatting (before Chrome 77)
    return offset;
  }
}
