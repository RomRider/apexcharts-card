import { describe, expect, it } from 'vitest';
import { dateStyle, formatDateField, formatTimeField, isDateField, isTimeField, parseDateField, parseTimeField } from './calendar-inputs';

type Locale = Parameters<typeof dateStyle>[0];
const locale = (date_format: string, language = 'en') => ({ language, date_format }) as unknown as Locale;
const shown = (l: Locale, lang = 'en') => formatDateField('2026-12-07', dateStyle(l, lang));

describe('the dates of the pop-up', () => {
  it("follow the user's date format in Home Assistant", () => {
    expect(shown(locale('DMY'))).toBe('07/12/2026');
    expect(shown(locale('MDY'))).toBe('12/07/2026');
    expect(shown(locale('YMD'))).toBe('2026/12/07');
    expect(shown(locale('DMY', 'de'))).toBe('07.12.2026');
  });

  it("follow the user's language when the format does, or without one", () => {
    expect(shown(locale('language', 'en'))).toBe('12/07/2026');
    expect(shown(locale('language', 'en-GB'))).toBe('07/12/2026');
    expect(shown(locale('language', 'fr'))).toBe('07/12/2026');
    expect(shown(locale('language', 'hu'))).toBe('2026.12.07');
    expect(shown(undefined, 'fr')).toBe('07/12/2026');
  });

  it('keep western digits and years in every language, as they are typed', () => {
    for (const lang of ['ar', 'fa', 'th', 'he', 'bg', 'ko', 'mr']) {
      expect(shown(locale('language', lang))).toMatch(/^[\d./-]{10}$/);
      expect(shown(locale('language', lang))).toContain('2026');
    }
  });

  it('are read in that format, whatever separates them', () => {
    const dmy = dateStyle(locale('DMY'), 'en');
    const mdy = dateStyle(locale('MDY'), 'en');
    expect(parseDateField('07/12/2026', dmy)).toBe('2026-12-07');
    expect(parseDateField('12/07/2026', mdy)).toBe('2026-12-07');
    expect(parseDateField(' 7.12.26 ', dmy)).toBe('2026-12-07');
    expect(parseDateField('2026-12-07', dmy)).toBe('2026-12-07');
    expect(parseDateField('', dmy)).toBe('');
  });

  it('stay as typed, and invalid, when they make no date', () => {
    const dmy = dateStyle(locale('DMY'), 'en');
    for (const text of ['31/02/2026', '12/13/2026', '12/2026', 'tomorrow', '1/2/3/4']) {
      expect(parseDateField(text, dmy)).toBe(text);
      expect(isDateField(text)).toBe(false);
      expect(formatDateField(text, dmy)).toBe(text);
    }
    expect(isDateField('2026-12-07')).toBe(true);
  });
});

describe('the hours of the pop-up', () => {
  it('are shown in 24 or 12 hours', () => {
    expect(['00:05', '09:30', '12:00', '13:21'].map((t) => formatTimeField(t, false))).toEqual(['00:05', '09:30', '12:00', '13:21']);
    expect(['00:05', '09:30', '12:00', '13:21'].map((t) => formatTimeField(t, true))).toEqual([
      '12:05 AM',
      '9:30 AM',
      '12:00 PM',
      '1:21 PM',
    ]);
    expect(formatTimeField('', true)).toBe('');
    expect(formatTimeField('soon', true)).toBe('soon');
  });

  it('are read either way', () => {
    const read: Record<string, string> = {
      '13:21': '13:21',
      '1:21 PM': '13:21',
      '1:21pm': '13:21',
      '1:21 p.m.': '13:21',
      '12:05 AM': '00:05',
      '12 pm': '12:00',
      '9': '09:00',
      '930': '09:30',
      '1321': '13:21',
      '13h21': '13:21',
      '': '',
    };
    for (const [text, time] of Object.entries(read)) expect(parseTimeField(text), text).toBe(time);
  });

  it('stay as typed, and invalid, when they make no time', () => {
    for (const text of ['24:00', '12:60', '13:00 PM', '0:10 AM', 'noon']) {
      expect(parseTimeField(text)).toBe(text);
      expect(isTimeField(text)).toBe(false);
    }
    expect(isTimeField('13:21')).toBe(true);
  });
});
