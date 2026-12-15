import { afterEach, describe, expect, it, vi } from 'vitest';
import moment from 'moment-timezone/moment-timezone';
import data from 'moment-timezone/data/packed/latest.json';
import { moment as cardMoment } from '../card/const';

// moment-timezone's own data, which the card doesn't ship: what the offsets read from the browser are compared with
const reference = (name: string) => {
  const target = data.links.map((l) => l.split('|')).find(([, alias]) => alias === name)?.[0] ?? name;
  const packed = data.zones.find((z) => z.startsWith(`${target}|`)) as string;
  return new (moment.tz as unknown as { Zone: new (packed: string) => ReturnType<typeof moment.tz.zone> }).Zone(packed);
};
const ZONES = [
  'UTC',
  'Europe/Paris',
  'America/New_York',
  'America/Sao_Paulo',
  'Australia/Lord_Howe',
  'Australia/Sydney',
  'Asia/Kolkata',
  'Asia/Kathmandu',
  'Asia/Tokyo',
];
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

describe('time zones from the browser', () => {
  afterEach(() => vi.restoreAllMocks());

  it('ships no time zone data', () => {
    expect((moment.tz as unknown as { dataVersion: string }).dataVersion).toBe('');
  });

  for (const name of ZONES) {
    const zone = () => cardMoment.tz.zone(name) as NonNullable<ReturnType<typeof moment.tz.zone>>;
    const ref = reference(name) as NonNullable<ReturnType<typeof moment.tz.zone>>;
    const from = Date.UTC(2008, 0, 1);
    const to = Date.UTC(2036, 0, 1);
    const changes = ref.untils.filter((ts) => ts > from && ts < to);
    const around = [-25 * HOUR, -HOUR, -30 * MINUTE, -1, 0, 1, 30 * MINUTE, HOUR, 25 * HOUR];
    const times = changes.flatMap((ts) => around.map((by) => ts + by));
    for (let ts = from; ts < to; ts += 1000 * HOUR + 12_345) times.push(ts);

    it(`${name}: has the offset of every time, clock changes included`, () => {
      expect(times.filter((ts) => zone().utcOffset(ts) !== ref.utcOffset(ts))).toEqual([]);
    });

    it(`${name}: reads a wall-clock time, skipped and repeated hours included`, () => {
      const walls = times.map((ts) => ts - ref.utcOffset(ts) * MINUTE).flatMap((w) => [w - HOUR, w, w + HOUR]);
      expect(walls.filter((w) => zone().parse(w) !== ref.parse(w))).toEqual([]);
    });
  }

  it('asks the browser once for the points of a day', () => {
    const asked = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
    const day = Date.UTC(1999, 6, 1);
    for (let ts = day; ts < day + 24 * HOUR; ts += 10_000) cardMoment.tz.zone('Europe/Paris')?.utcOffset(ts);
    expect(asked).toHaveBeenCalledTimes(2);
  });

  it('gives dates in a time zone', () => {
    const at = (iso: string) => cardMoment.tz(iso, 'Europe/Paris');
    expect(at('2026-03-29 00:00').add(1, 'day').toISOString()).toBe('2026-03-29T22:00:00.000Z');
    expect(at('2026-03-29 12:00').startOf('day').toISOString()).toBe('2026-03-28T23:00:00.000Z');
    expect(at('2026-10-25 12:00').endOf('day').toISOString()).toBe('2026-10-25T22:59:59.999Z');
    // Skipped, then repeated (the first one)
    expect(at('2026-03-29 02:30').toISOString()).toBe('2026-03-29T01:30:00.000Z');
    expect(at('2026-10-25 02:30').toISOString()).toBe('2026-10-25T00:30:00.000Z');
    expect(cardMoment('2026-07-01T10:00Z').tz('Asia/Tokyo').format('YYYY-MM-DD HH:mm Z')).toBe('2026-07-01 19:00 +09:00');
  });

  it('keeps an invalid date invalid', () => {
    expect(cardMoment.tz('2026-02-30 10:00', 'YYYY-MM-DD HH:mm', true, 'Europe/Paris').isValid()).toBe(false);
  });

  it('knows no zone the browser does not', () => {
    expect(cardMoment.tz.zone('Nowhere/Land')).toBeNull();
  });

  it('still answers what a data_generator may ask', () => {
    expect(cardMoment.tz.guess()).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(cardMoment.tz.names()).toContain('Europe/Paris');
    expect(cardMoment.tz('2026-07-01', 'America/New_York').format('z')).toBe('EDT');
    cardMoment.tz.setDefault('Asia/Tokyo');
    expect(cardMoment('2026-07-01 00:00').toISOString()).toBe('2026-06-30T15:00:00.000Z');
    cardMoment.tz.setDefault();
  });

  it('reads midnight written as 24:00', () => {
    const real = Intl.DateTimeFormat.prototype.formatToParts;
    vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts').mockImplementation(function (this: Intl.DateTimeFormat, d) {
      return real.call(this, d).map((p) => (p.type === 'hour' && +p.value % 24 === 0 ? { ...p, value: '24' } : p));
    });
    expect(cardMoment.tz.zone('Europe/Paris')?.utcOffset(Date.UTC(1998, 0, 9, 23))).toBe(-60);
    expect(cardMoment.tz.zone('Africa/Lagos')?.utcOffset(Date.UTC(1998, 0, 9, 23))).toBe(-60);
    expect(cardMoment.tz.zone('Africa/Abidjan')?.utcOffset(Date.UTC(1998, 0, 9))).toBe(0);
  });
});
