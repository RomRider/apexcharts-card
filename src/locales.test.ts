import { describe, expect, it } from 'vitest';
import { getLocales, resolveLocaleName } from './locales';

describe('getLocales', () => {
  it('names each locale like ApexCharts does', () => {
    Object.entries(getLocales()).forEach(([code, locale]) => expect(locale.name).toBe(code));
  });

  it('offers Tajik', () => {
    expect(resolveLocaleName('tg')).toBe('tg');
  });
});
