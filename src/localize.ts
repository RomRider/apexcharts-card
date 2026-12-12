import af from './translations/card/af.json';
import ar from './translations/card/ar.json';
import bg from './translations/card/bg.json';
import bn from './translations/card/bn.json';
import bs from './translations/card/bs.json';
import ca from './translations/card/ca.json';
import cs from './translations/card/cs.json';
import cy from './translations/card/cy.json';
import da from './translations/card/da.json';
import de from './translations/card/de.json';
import el from './translations/card/el.json';
import en from './translations/card/en.json';
import eo from './translations/card/eo.json';
import es from './translations/card/es.json';
import et from './translations/card/et.json';
import eu from './translations/card/eu.json';
import fa from './translations/card/fa.json';
import fi from './translations/card/fi.json';
import fr from './translations/card/fr.json';
import fy from './translations/card/fy.json';
import ga from './translations/card/ga.json';
import gl from './translations/card/gl.json';
import he from './translations/card/he.json';
import hi from './translations/card/hi.json';
import hr from './translations/card/hr.json';
import hu from './translations/card/hu.json';
import hy from './translations/card/hy.json';
import id from './translations/card/id.json';
import is from './translations/card/is.json';
import it from './translations/card/it.json';
import ja from './translations/card/ja.json';
import ka from './translations/card/ka.json';
import ko from './translations/card/ko.json';
import lb from './translations/card/lb.json';
import lt from './translations/card/lt.json';
import lv from './translations/card/lv.json';
import mk from './translations/card/mk.json';
import ml from './translations/card/ml.json';
import nb from './translations/card/nb.json';
import nl from './translations/card/nl.json';
import nn from './translations/card/nn.json';
import pl from './translations/card/pl.json';
import pt from './translations/card/pt.json';
import pt_BR from './translations/card/pt-BR.json';
import ro from './translations/card/ro.json';
import ru from './translations/card/ru.json';
import sk from './translations/card/sk.json';
import sl from './translations/card/sl.json';
import sq from './translations/card/sq.json';
import sr from './translations/card/sr.json';
import sr_Latn from './translations/card/sr-Latn.json';
import sv from './translations/card/sv.json';
import ta from './translations/card/ta.json';
import te from './translations/card/te.json';
import th from './translations/card/th.json';
import tr from './translations/card/tr.json';
import uk from './translations/card/uk.json';
import ur from './translations/card/ur.json';
import vi from './translations/card/vi.json';
import zh_Hans from './translations/card/zh-Hans.json';
import zh_Hant from './translations/card/zh-Hant.json';

// The text the card shows itself, by key. Every key has an English text; a translation can have any part of
// them, English fills in the rest. A text can hold `{name}` variables; with a `count`, a key ending in `.one`,
// `.few`, `.other`... is picked by the language's plural rules.
export type CardStrings = Record<string, string>;
export type CardKey = keyof typeof en | `range.last.${string}`;

// A new language: its translations/card/<language>.json, imported and added here
export const CARD_TRANSLATIONS: Record<string, CardStrings> = {
  af, ar, bg, bn, bs, ca, cs, cy, da, de, el, en, eo, es, et, eu, fa, fi, fr, fy, ga, gl, he, hi, hr, hu, hy, id, is, it, ja, ka, ko, lb, lt, lv, mk, ml, nb, nl, nn, pl, pt, 'pt-BR': pt_BR, ro, ru, sk, sl, sq, sr, 'sr-Latn': sr_Latn, sv, ta, te, th, tr, uk, ur, vi, 'zh-Hans': zh_Hans, 'zh-Hant': zh_Hant,
};

/** The text of `key` in `language` (`getLang`): its base language (`pt` for `pt-BR`), else English, else the key */
export function localize(
  language: string | undefined,
  key: CardKey,
  vars: Record<string, string | number> = {},
  translations: Record<string, CardStrings> = CARD_TRANSLATIONS,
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
