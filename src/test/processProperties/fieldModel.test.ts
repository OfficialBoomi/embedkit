/**
 * @file fieldModel.test.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 */
import { describe, it, expect } from 'vitest';
import { buildFields } from '../../processProperties/fieldModel';
import { dpp, legacyRecord, pp, record } from './fixtures';

describe('buildFields', () => {
  it('uses the fields a newer server sends, with a uid per record', () => {
    const r0 = record([pp('c1', 'A', { value: '5', differs: true, shared: true }), dpp('RunLabel', { value: 'x' })]);
    const r1 = record([pp('c1', 'A')]);
    const built = buildFields([r0, r1]);
    expect(built.legacyServer).toBe(false);
    expect(built.fields.map((f) => f.uid)).toEqual(['0:pp:c1:A', '0:dpp:runlabel', '1:pp:c1:A']);
    expect(built.fields[0]).toMatchObject({ recordIndex: 0, value: '5', differs: true, shared: true, kind: 'processProperty' });
    expect(built.fields[1]).toMatchObject({ kind: 'dynamicProcessProperty', name: 'RunLabel' });
    expect(built.fields.every((f) => !f.legacy)).toBe(true);
  });

  it('derives process property fields from the old merged group for an older server', () => {
    const built = buildFields([
      legacyRecord([
        { key: 'BatchSize', label: 'Batch Size', value: '250', useDefault: false },
        { key: 'Region', value: '' },
        { key: 'Secret', value: '[[HIDDEN]]', encryptedValueSet: true, usesEncryption: true },
      ]),
    ]);
    expect(built.legacyServer).toBe(true);
    const [a, b, c] = built.fields;
    expect(a).toMatchObject({
      uid: '0:pp:combined:BatchSize',
      kind: 'processProperty',
      componentId: 'combined',
      componentName: 'Process Properties',
      key: 'BatchSize',
      label: 'Batch Size',
      value: '250',
      useDefault: false,
      legacy: true,
    });
    expect(b.value).toBeUndefined();
    expect(c).toMatchObject({ dataType: 'PASSWORD', secretStored: true });
    expect(c.value).toBeUndefined();
  });

  it('takes the component name from the group, and skips values without a key', () => {
    const rec = legacyRecord([{ key: 'A', value: '1' }, { value: 'no key' }]);
    rec.processProperties!.ProcessProperty![0].name = 'My Group';
    const built = buildFields([rec]);
    expect(built.fields).toHaveLength(1);
    expect(built.fields[0].componentName).toBe('My Group');
  });

  it('skips a legacy group without an id, as the form does', () => {
    const rec = legacyRecord([{ key: 'A', value: '1' }]);
    rec.processProperties!.ProcessProperty!.push({ name: 'no id', ProcessPropertyValue: [{ key: 'Z', value: '' }] });
    const built = buildFields([rec]);
    expect(built.fields.map((f) => f.key)).toEqual(['A']);
  });

  it('marks legacyServer when any record lacks fields', () => {
    const built = buildFields([record([pp('c', 'A')]), legacyRecord([{ key: 'B', value: '1' }])]);
    expect(built.legacyServer).toBe(true);
    expect(built.fields.map((f) => [f.recordIndex, !!f.legacy])).toEqual([[0, false], [1, true]]);
  });

  it('a record with an empty fields list is a newer server with nothing to show', () => {
    const built = buildFields([record([])]);
    expect(built).toEqual({ fields: [], legacyServer: false });
  });

  it('handles no records', () => {
    expect(buildFields(undefined)).toEqual({ fields: [], legacyServer: false });
    expect(buildFields([])).toEqual({ fields: [], legacyServer: false });
  });
});

describe('re-seeding with records that carry edit', () => {
  const edited = (edit: any, extra: any = {}) =>
    record([pp('c', 'Region', { value: 'us', useDefault: true, edit, ...extra })]);

  it('a value edit shows that value with Use default off, and the model keeps no edit', () => {
    const [f] = buildFields([edited({ value: 'eu' })]).fields;
    expect(f).toMatchObject({ value: 'eu', useDefault: false });
    expect('edit' in f).toBe(false);
  });

  it('a cleared value edit shows an empty value', () => {
    expect(buildFields([edited({ value: '' })]).fields[0]).toMatchObject({ value: '', useDefault: false });
  });

  it('a useDefault edit shows the toggle on and keeps the carried value', () => {
    const [f] = buildFields([edited({ useDefault: true }, { value: '8', useDefault: false })]).fields;
    expect(f).toMatchObject({ value: '8', useDefault: true });
    expect('edit' in f).toBe(false);
  });

  it('a secret never carries its value: typed means stored, back to default means not stored', () => {
    const base = { dataType: 'PASSWORD', secretStored: false, value: undefined };
    const typed = buildFields([record([pp('c', 'S', { ...base, edit: { value: 'x' } })])]).fields[0];
    expect(typed).toMatchObject({ secretStored: true, useDefault: false });
    expect(typed.value).toBeUndefined();
    const gone = buildFields([record([pp('c', 'S', { ...base, secretStored: true, edit: { useDefault: true } })])]).fields[0];
    expect(gone).toMatchObject({ secretStored: false, useDefault: true });
  });

  it('a DPP value edit shows the value', () => {
    const [f] = buildFields([record([dpp('D', { edit: { value: 'now' } })])]).fields;
    expect(f).toMatchObject({ value: 'now' });
    expect('edit' in f).toBe(false);
  });
});
