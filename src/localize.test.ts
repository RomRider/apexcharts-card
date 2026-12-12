import { describe, expect, it } from 'vitest';
import { CARD_TRANSLATIONS, formatOffset, localize } from './localize';

const translations = {
  en: { 'calendar.apply': 'Apply', 'range.last.hour.one': 'Last hour', 'range.last.hour.other': 'Last {count} hours' },
  fr: { 'calendar.apply': 'Appliquer', 'range.last.hour.one': 'Dernière heure', 'range.last.hour.other': '{count} dernières heures' },
  'pt-BR': { 'calendar.apply': 'Aplicar' },
  pt: { 'calendar.apply': 'Aplicar (pt)', 'calendar.cancel': 'Cancelar' },
};

describe('localize', () => {
  it('gives the text in the language, its base language, else English', () => {
    expect(localize('fr', 'calendar.apply', {}, translations)).toBe('Appliquer');
    expect(localize('fr-CA', 'calendar.apply', {}, translations)).toBe('Appliquer');
    expect(localize('pt-BR', 'calendar.apply', {}, translations)).toBe('Aplicar');
    expect(localize('pt-BR', 'calendar.cancel', {}, translations)).toBe('Cancelar');
    expect(localize('de', 'calendar.apply', {}, translations)).toBe('Apply');
    expect(localize(undefined, 'calendar.apply', {}, translations)).toBe('Apply');
  });

  it("falls back on the card's English, then on the key", () => {
    expect(localize('fr', 'calendar.cancel', {}, translations)).toBe('Cancel');
    expect(localize('fr', 'no.such.key' as never, {}, translations)).toBe('no.such.key');
  });

  it('fills in the variables', () => {
    expect(localize('en', 'stat.percentile', { n: 95 })).toBe('95th percentile');
    expect(localize('en', 'compare.vs', { offset: '-1d' })).toBe('vs -1d');
  });

  it('picks the plural form of the count', () => {
    expect(localize('en', 'range.last.hour', { count: 1 }, translations)).toBe('Last hour');
    expect(localize('en', 'range.last.hour', { count: 24 }, translations)).toBe('Last 24 hours');
    // French: 0 and 1 are both "one"
    expect(localize('fr', 'range.last.hour', { count: 0 }, translations)).toBe('Dernière heure');
    expect(localize('fr', 'range.last.hour', { count: 3 }, translations)).toBe('3 dernières heures');
    // A form the translation doesn't have: its "other"
    expect(localize('fr', 'range.last.day', { count: 2 }, translations)).toBe('Last 2 days');
  });
});

describe('formatOffset', () => {
  it('writes an offset in the language', () => {
    expect(formatOffset('-1d', 'fr')).toBe('-1j');
    expect(formatOffset('-1d', 'en')).toBe('-1d');
    expect(formatOffset('-2w', 'fr')).toBe('-2sem.');
    expect(formatOffset('+12h', 'en')).toBe('+12h');
  });

  it("doesn't write minutes and months alike", () => {
    expect(formatOffset('-30min', 'en')).toBe('-30 min');
    expect(formatOffset('-1month', 'en')).toBe('-1 mth');
  });

  it('writes each part of a mixed offset', () => {
    expect(formatOffset('-1d12h', 'fr')).toBe('-1j 12h');
  });

  it('keeps an offset it cannot read as written', () => {
    expect(formatOffset('-1fortnight', 'fr')).toBe('-1fortnight');
    expect(formatOffset('-1d', 'xx-invalid-')).toBe('-1d');
  });
});

describe('the translation files', () => {
  const shipped = import.meta.glob<Record<string, string>>('./translations/card/*.json', { eager: true, import: 'default' });
  const byFile = Object.fromEntries(Object.entries(shipped).map(([path, strings]) => [path.split('/').pop() as string, strings]));
  const files = Object.keys(byFile);
  const en = byFile['en.json'];
  const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  const plural = (key: string) => /^range\.last\.\w+\.\w+$/.test(key);
  const pluralBase = (key: string) => key.replace(/\.\w+$/, '');

  it('are all known to localize', () => {
    expect(Object.keys(CARD_TRANSLATIONS).sort()).toEqual(files.map((file) => file.replace(/\.json$/, '')).sort());
  });

  files
    .filter((file) => file !== 'en.json')
    .forEach((file) => {
      const lang = file.replace(/\.json$/, '');
      const strings = byFile[file];
      const categories = new Intl.PluralRules(lang).resolvedOptions().pluralCategories as string[];

      it(`${lang}: has every text, with the same variables`, () => {
        Object.keys(en)
          .filter((key) => !plural(key))
          .forEach((key) => {
            expect(strings[key], `${lang} ${key}`).toBeTypeOf('string');
            expect(placeholders(strings[key]), `${lang} ${key}`).toEqual(placeholders(en[key]));
          });
      });

      it(`${lang}: has the plural forms of its language, "other" at least`, () => {
        const units = [...new Set(Object.keys(en).filter(plural).map(pluralBase))];
        units.forEach((unit) => expect(strings[`${unit}.other`], `${lang} ${unit}.other`).toContain('{count}'));
        Object.keys(strings)
          .filter(plural)
          .forEach((key) => {
            expect(units, `${lang} ${key}`).toContain(pluralBase(key));
            expect(categories, `${lang} ${key}`).toContain(key.split('.').pop());
            placeholders(strings[key]).forEach((p) => expect(p, `${lang} ${key}`).toBe('{count}'));
          });
      });

      it(`${lang}: has no unknown text`, () => {
        Object.keys(strings)
          .filter((key) => !plural(key))
          .forEach((key) => expect(en, `${lang} ${key}`).toHaveProperty([key]));
      });
    });
});
