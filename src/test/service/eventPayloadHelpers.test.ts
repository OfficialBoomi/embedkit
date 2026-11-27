/**
 * The save event's identifying fields: `updatedFieldKeys` is unchanged, the settings fields copy only ids and names.
 */
import { describe, expect, it } from 'vitest';
import { extractUpdatedFieldKeys, extractUpdatedSettings } from '../../service/eventPayloadHelpers';

describe('extractUpdatedFieldKeys', () => {
  it('keeps the connection and process property keys, never values', () => {
    const keys = extractUpdatedFieldKeys([
      {
        id: 'r1',
        connections: { connection: [{ id: 'conn-1', field: [{ id: 'host', value: 'secret-host' }] }] },
        processProperties: { ProcessProperty: [{ id: 'combined', ProcessPropertyValue: [{ key: 'Region', value: 'eu' }] }] },
      } as never,
    ]);
    expect(keys).toEqual(['conn-1:host', 'combined:Region']);
  });
  it('is empty for no payload', () => {
    expect(extractUpdatedFieldKeys(null)).toEqual([]);
  });
});

describe('extractUpdatedSettings', () => {
  it('copies the changed properties and dynamic names', () => {
    const input = {
      updatedProperties: [{ componentId: 'comp-1', key: 'Region', value: 'eu' } as { componentId: string; key: string }],
      updatedDynamicPropertyNames: ['DPP_RunLabel'],
    };
    const out = extractUpdatedSettings(input);
    expect(out).toEqual({ updatedProperties: [{ componentId: 'comp-1', key: 'Region' }], updatedDynamicPropertyNames: ['DPP_RunLabel'] });
    expect(out.updatedDynamicPropertyNames).not.toBe(input.updatedDynamicPropertyNames);
  });
  it('gives empty lists when there is nothing', () => {
    expect(extractUpdatedSettings(null)).toEqual({ updatedProperties: [], updatedDynamicPropertyNames: [] });
    expect(extractUpdatedSettings({})).toEqual({ updatedProperties: [], updatedDynamicPropertyNames: [] });
  });
});
