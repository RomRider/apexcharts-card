/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { getLocales, resolveLocaleName } from './locales';

describe('getLocales', () => {
  it('offers every locale apexcharts ships', () => {
    const shipped = Object.keys(import.meta.glob('../../node_modules/apexcharts/dist/locales/*.json')).map((file) =>
      file.replace(/^.*\/(.+)\.json$/, '$1'),
    );
    expect(Object.keys(getLocales()).sort()).toEqual(shipped.sort());
  });

  it('keys each locale by its own name', () => {
    Object.entries(getLocales()).forEach(([key, locale]) => expect(locale.name).toBe(key));
  });
});

describe('resolveLocaleName', () => {
  it('returns undefined without a language', () => {
    expect(resolveLocaleName(undefined)).toBeUndefined();
    expect(resolveLocaleName('')).toBeUndefined();
  });

  it('matches an apexcharts locale exactly', () => {
    expect(resolveLocaleName('fr')).toBe('fr');
    expect(resolveLocaleName('pt-br')).toBe('pt-br');
    expect(resolveLocaleName('tg')).toBe('tg');
  });

  it('keeps the renamed codes working', () => {
    expect(resolveLocaleName('rs')).toBe('sr');
    expect(resolveLocaleName('se')).toBe('sv');
    expect(resolveLocaleName('ua')).toBe('uk');
  });

  it('ignores case, as Home Assistant writes regions in upper case', () => {
    expect(resolveLocaleName('pt-BR')).toBe('pt-br');
    expect(resolveLocaleName('FR')).toBe('fr');
  });

  it("maps Home Assistant's Chinese scripts to apexcharts' Chinese locales", () => {
    expect(resolveLocaleName('zh-Hans')).toBe('zh-cn');
    expect(resolveLocaleName('zh-Hant')).toBe('zh-tw');
    expect(resolveLocaleName('zh-HK')).toBe('zh-tw');
  });

  it('maps Norwegian Nynorsk to Norwegian Bokmål', () => {
    expect(resolveLocaleName('nn')).toBe('nb');
  });

  it('falls back to the language without its region or script', () => {
    expect(resolveLocaleName('de-CH')).toBe('de');
    expect(resolveLocaleName('es-419')).toBe('es');
    expect(resolveLocaleName('en-GB')).toBe('en');
    expect(resolveLocaleName('sr-Latn')).toBe('sr');
  });

  it('returns undefined for a language apexcharts lacks', () => {
    expect(resolveLocaleName('xx')).toBeUndefined();
    expect(resolveLocaleName('xx-YY')).toBeUndefined();
  });
});
