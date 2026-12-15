import moment from 'moment-timezone/moment-timezone';

const MINUTE = 60_000;
const DAY_MINUTES = 24 * 60;

type Zone = NonNullable<ReturnType<typeof moment.tz.zone>>;
type TimeZones = typeof moment.tz & { Zone: new () => Zone; _zones: Record<string, Zone> };

/**
 * Makes moment-timezone read the time zones from the browser: its own data is almost a third of the card's size.
 * A zone is added the first time it's named, then kept for every card of the page.
 */
export function useBrowserTimeZones(): void {
  const tz = moment.tz as TimeZones;
  const { zone, setDefault } = tz;
  const toZone = moment.fn.tz as (...args: unknown[]) => unknown;
  const add = (name: unknown) => {
    // moment-timezone's key of a zone
    const key = typeof name === 'string' ? name.toLowerCase().replace(/\//g, '_') : '';
    if (key && !Object.prototype.hasOwnProperty.call(tz._zones, key)) {
      const added = browserZone(name as string, new tz.Zone());
      if (added) tz._zones[key] = added;
    }
  };
  const addFirst =
    <A extends unknown[], R>(func: (...args: A) => R) =>
    (...args: A): R => {
      add(args[args.length - 1]);
      return func(...args);
    };

  (moment as { tz: unknown }).tz = Object.assign(addFirst(tz as (...args: unknown[]) => unknown), tz, {
    zone: addFirst(zone),
    setDefault: addFirst(setDefault),
    guess: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    // Missing from older browsers: the zones named so far
    names: () =>
      (Intl as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') ??
      Object.values(tz._zones).map((z) => z.name),
  });
  moment.fn.tz = function (this: unknown, ...args: unknown[]) {
    add(args[0]);
    return toZone.apply(this, args);
  } as typeof moment.fn.tz;
}

// `zone` filled in with the browser's time zone `name`, undefined when the browser doesn't know it
function browserZone(name: string, zone: Zone): Zone | undefined {
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: name,
      hour12: false,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    });
  } catch {
    return undefined;
  }
  // Asking the browser is slow: the answers are kept, by minute
  const asked = new Map<number, number>();
  // Minutes west of UTC, as moment-timezone counts them
  const offsetAt = (minute: number): number => {
    let offset = asked.get(minute);
    if (offset === undefined) {
      const p: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {};
      format.formatToParts(minute * MINUTE).forEach(({ type, value }) => (p[type] = Number(value)));
      const { year = 0, month = 1, day = 1, hour = 0, minute: min = 0 } = p;
      // Some browsers write midnight 24:00
      offset = minute - Date.UTC(year, month - 1, day, hour % 24, min) / MINUTE;
      asked.set(minute, offset);
    }
    return offset;
  };
  const utcOffset = (time: number): number => {
    // An invalid date
    if (isNaN(time)) return 0;
    const minute = Math.floor(time / MINUTE);
    const day = Math.floor(minute / DAY_MINUTES) * DAY_MINUTES;
    // Same offset at both ends of the (UTC) day: the clocks don't change in between
    const offset = offsetAt(day);
    return offset === offsetAt(day + DAY_MINUTES) ? offset : offsetAt(minute);
  };
  return Object.assign(zone, {
    name,
    utcOffset: (time: number) => utcOffset(+time),
    abbr: (time: number) =>
      new Intl.DateTimeFormat('en-US', { timeZone: name, timeZoneName: 'short' })
        .formatToParts(+time)
        .find(({ type }) => type === 'timeZoneName')?.value ?? '',
    // The offset of a wall-clock time, given as if it were UTC. Before the change for a skipped or repeated one.
    parse: (wall: number) => {
      const before = utcOffset(+wall - DAY_MINUTES * MINUTE);
      const after = utcOffset(+wall + DAY_MINUTES * MINUTE);
      const isBefore = [before, after].some((offset) => utcOffset(+wall + offset * MINUTE) === before);
      return isBefore ? before : after;
    },
  });
}
