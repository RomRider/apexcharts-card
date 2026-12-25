import { describe, expect, it } from 'vitest';
import { fittingTitle } from './fit-titles';

describe('fittingTitle', () => {
  const within = (length: number) => (text: string) => text.length <= length;

  it('leaves a title that fits as it is', () => {
    expect(fittingTitle('Heat pump (kWh)', within(15))).toBe('Heat pump (kWh)');
  });

  it('cuts the name, not the unit', () => {
    expect(fittingTitle('Heat pump daily energy (kWh)', within(20))).toBe('Heat pump dai… (kWh)');
    expect(fittingTitle('Heat pump daily energy (kWh)', within(17))).toBe('Heat pump… (kWh)');
    expect(fittingTitle('Heat pump (house) daily', within(12))).toBe('Heat pump (…');
  });

  it('ends with the unit alone, or nothing, without room for more', () => {
    expect(fittingTitle('Heat pump (kWh)', within(5))).toBe('(kWh)');
    expect(fittingTitle('Heat pump', within(1))).toBe('');
  });
});
