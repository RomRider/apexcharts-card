import { describe, expect, it } from 'vitest';
import { TIface } from 'ts-interface-checker';
import exportedTypeSuite from './types-config-ti';
import { configForm, NOT_IN_FORM, SERIES_NOT_IN_FORM } from './editor-schema';

// The keys of an interface of types-config.ts, with those of the interfaces it extends
function keysOf(name: string): string[] {
  const iface = exportedTypeSuite[name] as TIface;
  return [...iface.bases.flatMap(keysOf), ...iface.props.map((p) => p.name)];
}

const formKeys = configForm.schema.map((s) => s.name);
const seriesFields = Object.keys(
  (configForm.schema.find((s) => s.name === 'series')?.selector as { object: { fields: object } }).object.fields,
);

describe('config editor form', () => {
  // A new option fails here until it's given a field in the form or added to the list of YAML-only options
  it('has every card option in the form or in NOT_IN_FORM', () => {
    expect([...formKeys, ...NOT_IN_FORM].sort()).toEqual([...new Set(keysOf('ChartCardExternalConfig'))].sort());
  });

  it('has every series option in the form or in SERIES_NOT_IN_FORM', () => {
    expect([...seriesFields, ...SERIES_NOT_IN_FORM].sort()).toEqual(
      [...new Set(keysOf('ChartCardSeriesExternalConfig'))].sort(),
    );
  });
});
