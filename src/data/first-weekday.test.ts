import { describe, expect, it } from 'vitest';
import { FrontendLocaleData } from 'custom-card-helpers';
import { firstWeekday } from './first-weekday';

const locale = (first_weekday: string | undefined, language = 'en') =>
  ({ first_weekday, language } as unknown as FrontendLocaleData);

describe('firstWeekday', () => {
  it('is the day set in the profile, whatever the language', () => {
    expect(firstWeekday(locale('sunday', 'fr'))).toBe(0);
    expect(firstWeekday(locale('monday', 'en'))).toBe(1);
    expect(firstWeekday(locale('saturday', 'en'))).toBe(6);
  });

  it('follows the language on Auto', () => {
    const days = { en: 0, 'pt-BR': 0, 'zh-Hant': 0, ar: 6, 'en-GB': 1, fr: 1, de: 1, 'zh-Hans': 1, 'es-419': 1 };
    for (const [language, day] of Object.entries(days)) {
      expect([language, firstWeekday(locale('language', language))]).toEqual([language, day]);
    }
  });

  it('is Monday without the setting, as in Home Assistant', () => {
    expect(firstWeekday(undefined)).toBe(1);
    expect(firstWeekday(locale(undefined))).toBe(1);
    expect(firstWeekday(locale('language', 'not a language'))).toBe(1);
  });
});
