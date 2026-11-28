/**
 * @file saveBody.test.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { buildSaveBody } from '../../processProperties/saveBody';
import { initialFormState } from '../../processProperties/state';
import type { ExtensionRecord, FormState, ResolvedField } from '../../processProperties/types';
import { resetWarnings } from '../../processProperties/warn';
import { NEW, OLD, cfgFor, dpp, get, legacyRecord, pp, record, run } from './fixtures';

const TZ = 'America/Phoenix';

beforeEach(() => {
  resetWarnings();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

function setup(records: ExtensionRecord[], config: any) {
  const r = run(records, config);
  const state: FormState = initialFormState(r.resolved, TZ);
  const save = () => buildSaveBody({ records, fields: r.resolved, state, timeZone: TZ });
  const set = (f: ResolvedField, patch: Partial<FormState[string]>) => {
    state[f.uid] = { ...state[f.uid], touched: true, ...patch };
  };
  return { ...r, state, save, set };
}

const editsOf = (body: ReturnType<typeof buildSaveBody>, recordIndex = 0) =>
  Object.fromEntries((body.combinedEdited[recordIndex].fields ?? []).filter((f) => f.edit).map((f) => [f.key ?? f.name, f.edit]));

const loaded = () =>
  record([
    pp('c', 'BatchSize', { dataType: 'NUMBER', value: '250', useDefault: false }),
    pp('c', 'Region', { allowedValues: [{ label: 'United States', value: 'us' }, { label: 'Europe', value: 'eu' }], value: 'us', useDefault: true }),
    pp('c', 'Tenant', { useDefault: true }),
    pp('c', 'Token', { dataType: 'PASSWORD', secretStored: true, useDefault: false }),
    pp('c', 'IsEnabled', { dataType: 'BOOLEAN', value: 'true', useDefault: false }),
    pp('c', 'StartDate', { dataType: 'DATE', value: '2026-03-15T07:00:00Z', useDefault: false }),
    dpp('DPP_RunLabel', { value: 'nightly' }),
    dpp('DPP_Empty'),
  ]);

describe('new server save body', () => {
  it('sends no edit on an untouched form and keeps the record as loaded', () => {
    const rec = loaded();
    const s = setup([rec], cfgFor(NEW));
    const body = s.save();
    expect(body.hasChanges).toBe(false);
    expect(body.updatedProperties).toEqual([]);
    expect(body.updatedDynamicPropertyNames).toEqual([]);
    expect(body.connectionChanged).toBe(false);
    const out = body.combinedEdited[0];
    expect(out.fields).toEqual(rec.fields);
    expect(out.fields!.some((f) => 'edit' in f)).toBe(false);
    expect(out.processProperties).toBe(rec.processProperties);
    expect(out).toMatchObject({ id: 'rec-1', environmentId: 'env-1', extensionGroupId: 'grp-1', connections: rec.connections });
  });

  it('a typed value different from the loaded one is { value }; the same value is nothing', () => {
    const s = setup([loaded()], cfgFor(NEW));
    s.set(get(s.resolved, 'BatchSize'), { text: '8' });
    s.set(get(s.resolved, 'IsEnabled'), { text: 'true' });
    const body = s.save();
    expect(editsOf(body)).toEqual({ BatchSize: { value: '8' } });
    expect(body.hasChanges).toBe(true);
    expect(body.updatedProperties).toEqual([{ componentId: 'c', key: 'BatchSize' }]);
  });

  it('only changed fields carry edit; the loaded fields are otherwise untouched', () => {
    const rec = loaded();
    const s = setup([rec], cfgFor(NEW));
    s.set(get(s.resolved, 'BatchSize'), { text: '8' });
    const out = s.save().combinedEdited[0].fields!;
    const batch = out.find((f) => f.key === 'BatchSize')!;
    expect(batch).toEqual({ ...rec.fields![0], edit: { value: '8' } });
    expect(out.filter((f) => f.edit)).toHaveLength(1);
    // the loaded input is not mutated
    expect(rec.fields![0].edit).toBeUndefined();
  });

  it('a cleared non-secret property is { value: "" }', () => {
    const s = setup([loaded()], cfgFor(NEW));
    s.set(get(s.resolved, 'BatchSize'), { text: '' });
    expect(editsOf(s.save())).toEqual({ BatchSize: { value: '' } });
  });

  it('Use default switched on from off is { useDefault: true }', () => {
    const s = setup([loaded()], cfgFor(NEW));
    s.set(get(s.resolved, 'BatchSize'), { useDefault: true });
    expect(editsOf(s.save())).toEqual({ BatchSize: { useDefault: true } });
  });

  it('a field already on its default sends nothing, even with a stale text', () => {
    const s = setup([loaded()], cfgFor(NEW));
    expect(s.state['0:pp:c:Region']).toMatchObject({ useDefault: true, text: 'us' });
    s.set(get(s.resolved, 'Region'), { text: 'eu' }); // disabled in the form; its text does not count
    expect(editsOf(s.save())).toEqual({});
  });

  it('Use default switched off with the carried value untouched writes that value as the customer\'s own', () => {
    const s = setup([loaded()], cfgFor(NEW));
    s.set(get(s.resolved, 'Region'), { useDefault: false });
    const body = s.save();
    expect(editsOf(body)).toEqual({ Region: { value: 'us' } });
    expect(body.updatedProperties).toEqual([{ componentId: 'c', key: 'Region' }]);
  });

  it('Use default switched off with a box that was empty at open and is still empty writes nothing', () => {
    const s = setup([loaded()], cfgFor(NEW));
    s.set(get(s.resolved, 'Tenant'), { useDefault: false }); // opened on, no carried value
    expect(editsOf(s.save())).toEqual({});
  });

  it('Use default switched off with the carried value cleared writes an empty value', () => {
    const s = setup([loaded()], cfgFor(NEW));
    s.set(get(s.resolved, 'Region'), { useDefault: false, text: '' });
    expect(editsOf(s.save())).toEqual({ Region: { value: '' } });
  });

  it('Use default switched off then a typed value writes the typed value', () => {
    const s = setup([loaded()], cfgFor(NEW));
    s.set(get(s.resolved, 'Region'), { useDefault: false, text: 'eu' });
    s.set(get(s.resolved, 'Tenant'), { useDefault: false, text: 'ACME' });
    expect(editsOf(s.save())).toEqual({ Region: { value: 'eu' }, Tenant: { value: 'ACME' } });
  });

  it('Use default switched off then on again before saving writes nothing', () => {
    const s = setup([loaded()], cfgFor(NEW));
    s.set(get(s.resolved, 'Region'), { useDefault: false });
    s.set(get(s.resolved, 'Region'), { useDefault: true });
    expect(s.save().hasChanges).toBe(false);
  });

  it('a field that opened with Use default off writes only when its text changed', () => {
    const s = setup([loaded()], cfgFor(NEW));
    expect(s.state['0:pp:c:BatchSize']).toMatchObject({ useDefault: false, text: '250' });
    s.set(get(s.resolved, 'BatchSize'), { text: '250' });
    expect(s.save().hasChanges).toBe(false);
    s.set(get(s.resolved, 'BatchSize'), { text: '251' });
    expect(editsOf(s.save())).toEqual({ BatchSize: { value: '251' } });
  });

  it('dates and booleans unticked from the default go through the wire conversion', () => {
    const rec = record([
      pp('c', 'StartDate', { dataType: 'DATE', value: '2026-03-15T07:00:00Z', useDefault: true }),
      pp('c', 'IsEnabled', { dataType: 'BOOLEAN', value: 'true', useDefault: true }),
    ]);
    const s = setup([rec], cfgFor(NEW));
    s.set(get(s.resolved, 'StartDate'), { useDefault: false });
    s.set(get(s.resolved, 'IsEnabled'), { useDefault: false });
    expect(editsOf(s.save())).toEqual({ StartDate: { value: '2026-03-15T07:00:00Z' }, IsEnabled: { value: 'true' } });
  });

  it('an unticked secret writes nothing unless a value is typed', () => {
    const rec = record([pp('c', 'Token', { dataType: 'PASSWORD', secretStored: true, useDefault: true })]);
    const s = setup([rec], cfgFor(NEW));
    s.set(get(s.resolved, 'Token'), { useDefault: false });
    expect(editsOf(s.save())).toEqual({});
    s.set(get(s.resolved, 'Token'), { useDefault: false, text: 'new' });
    expect(editsOf(s.save())).toEqual({ Token: { value: 'new' } });
  });

  it('switching Use default on and then off again is no change', () => {
    const s = setup([loaded()], cfgFor(NEW));
    s.set(get(s.resolved, 'BatchSize'), { useDefault: true });
    s.set(get(s.resolved, 'BatchSize'), { useDefault: false });
    expect(s.save().hasChanges).toBe(false);
  });

  it('a field with no toggle (required, or the old look) sends only typed changes', () => {
    const s = setup([loaded()], cfgFor(OLD));
    expect(s.state['0:pp:c:Region']).toMatchObject({ useDefault: false, text: 'us' });
    expect(s.save().hasChanges).toBe(false);
    s.set(get(s.resolved, 'Region'), { text: 'eu' });
    expect(editsOf(s.save())).toEqual({ Region: { value: 'eu' } });
  });

  describe('secrets', () => {
    it('an untouched or empty secret box is no change', () => {
      const s = setup([loaded()], cfgFor(NEW));
      expect(s.state['0:pp:c:Token'].text).toBe('');
      expect(editsOf(s.save())).toEqual({});
      s.set(get(s.resolved, 'Token'), { text: '' });
      expect(editsOf(s.save())).toEqual({});
    });
    it('a typed value is { value }, and never a mask or the stored value', () => {
      const s = setup([loaded()], cfgFor(NEW));
      s.set(get(s.resolved, 'Token'), { text: 's3cret' });
      expect(editsOf(s.save())).toEqual({ Token: { value: 's3cret' } });
    });
    it('Use default switched on removes a stored secret', () => {
      const s = setup([loaded()], cfgFor(NEW));
      s.set(get(s.resolved, 'Token'), { useDefault: true });
      expect(editsOf(s.save())).toEqual({ Token: { useDefault: true } });
    });
  });

  describe('dynamic process properties', () => {
    it('a typed value, a cleared value and an untouched one', () => {
      const s = setup([loaded()], cfgFor(NEW));
      s.set(get(s.resolved, 'DPP_RunLabel'), { text: '' });
      s.set(get(s.resolved, 'DPP_Empty'), { text: 'x' });
      const body = s.save();
      expect(editsOf(body)).toEqual({ DPP_RunLabel: { value: '' }, DPP_Empty: { value: 'x' } });
      expect(body.updatedDynamicPropertyNames).toEqual(['DPP_RunLabel', 'DPP_Empty']);
      expect(body.updatedProperties).toEqual([]);
      const s2 = setup([loaded()], cfgFor(NEW));
      expect(s2.save().hasChanges).toBe(false);
    });
    it('a DPP never gets useDefault', () => {
      const s = setup([loaded()], cfgFor(NEW));
      s.set(get(s.resolved, 'DPP_RunLabel'), { useDefault: true });
      expect(editsOf(s.save())).toEqual({});
    });
    it('a DPP that is not shown is never edited', () => {
      const s = setup([loaded()], cfgFor(OLD));
      s.set(get(s.resolved, 'DPP_Empty'), { text: 'x' });
      expect(editsOf(s.save())).toEqual({});
    });
  });

  it('hidden and read-only fields are never edited', () => {
    const rules = { rules: [{ match: { key: 'BatchSize' }, hidden: true }, { match: { key: 'Tenant' }, readOnly: true }, { match: { dpp: 'DPP_RunLabel' }, hidden: true }] };
    const s = setup([loaded()], cfgFor(NEW, rules));
    s.set(get(s.resolved, 'BatchSize'), { text: '1', useDefault: true });
    s.set(get(s.resolved, 'Tenant'), { text: 'x', useDefault: false });
    s.set(get(s.resolved, 'DPP_RunLabel'), { text: 'changed' });
    const body = s.save();
    expect(editsOf(body)).toEqual({});
    expect(body.hasChanges).toBe(false);
  });

  it('dates: a picked day is local midnight in UTC; a stored date shows its local day; untouched is not written', () => {
    const s = setup([loaded()], cfgFor(NEW));
    const date = get(s.resolved, 'StartDate');
    expect(s.state[date.uid].text).toBe('2026-03-15');
    expect(s.save().hasChanges).toBe(false);
    s.set(date, { text: '2026-03-16' });
    expect(editsOf(s.save())).toEqual({ StartDate: { value: '2026-03-16T07:00:00Z' } });
    s.set(date, { text: '' });
    expect(editsOf(s.save())).toEqual({ StartDate: { value: '' } });
    s.set(date, { text: '16-03' }); // not a day: ignored
    expect(editsOf(s.save())).toEqual({});
  });

  it('booleans save as true or false, selects save the value', () => {
    const s = setup([loaded()], cfgFor(NEW));
    s.set(get(s.resolved, 'IsEnabled'), { text: 'false' });
    s.set(get(s.resolved, 'Region'), { useDefault: false, text: 'eu' });
    expect(editsOf(s.save())).toEqual({ IsEnabled: { value: 'false' }, Region: { value: 'eu' } });
  });

  it('the caller supplies connections per record, else the record keeps its own', () => {
    const s = setup([loaded(), loaded()], cfgFor(NEW));
    const conns = { connection: [{ id: 'conn-1' }] };
    const body = buildSaveBody({ records: [loaded(), loaded()], fields: s.resolved, state: s.state, connections: [conns], timeZone: TZ });
    expect(body.combinedEdited[0].connections).toBe(conns);
    expect(body.combinedEdited[1].connections).toEqual({ connection: [] });
  });

  it('handles several records; edits go to the record they belong to; names and keys are listed once', () => {
    const recs = [loaded(), loaded()];
    const s = setup(recs, cfgFor(NEW));
    for (const f of s.resolved.filter((x) => x.field.key === 'BatchSize' || x.field.name === 'DPP_Empty')) s.set(f, { text: '9' });
    const body = s.save();
    expect(editsOf(body, 0)).toEqual({ BatchSize: { value: '9' }, DPP_Empty: { value: '9' } });
    expect(editsOf(body, 1)).toEqual({ BatchSize: { value: '9' }, DPP_Empty: { value: '9' } });
    expect(body.updatedProperties).toEqual([{ componentId: 'c', key: 'BatchSize' }]);
    expect(body.updatedDynamicPropertyNames).toEqual(['DPP_Empty']);
  });

  it('a state entry missing for a field means unchanged', () => {
    const rec = loaded();
    const r = run([rec], cfgFor(NEW));
    const body = buildSaveBody({ records: [rec], fields: r.resolved, state: {}, timeZone: TZ });
    expect(body.hasChanges).toBe(false);
  });
});

/** Today's validateAndSubmit for the process property part, copied from the form. */
function todayBody(extension: ExtensionRecord, formValues: Record<string, Record<string, string>>) {
  const updatedProcessProps = (extension.processProperties?.ProcessProperty ?? []).map((prop) => {
    const propId = prop.id;
    if (!propId) return prop;
    const updatedValues = (prop.ProcessPropertyValue ?? []).map((val) => {
      const k = val.key;
      if (!k) return val;
      const isValidationProp = prop.name === '_validation';
      const newValue = isValidationProp ? (formValues[propId]?.[k] ?? 'validated') : (formValues[propId]?.[k] ?? val.value ?? '');
      return { ...val, value: newValue, useDefault: false };
    });
    return { ...prop, ProcessPropertyValue: updatedValues };
  });
  return {
    id: extension.id,
    environmentId: extension.environmentId,
    extensionGroupId: extension.extensionGroupId,
    connections: extension.connections,
    processProperties: { ProcessProperty: updatedProcessProps },
  };
}

describe('older server save body', () => {
  const values = () => [
    { key: 'A', label: 'A', value: '1', useDefault: true },
    { key: 'B', label: 'Bee', value: '', useDefault: false },
    { key: 'C', label: 'C', value: 'keep', useDefault: false, componentOverride: true },
  ];

  it('equals today\'s body: every value from the form, useDefault false, no fields', () => {
    const rec = legacyRecord(values());
    const s = setup([rec], cfgFor(OLD));
    s.set(get(s.resolved, 'B'), { text: 'typed' });
    s.set(get(s.resolved, 'A'), { text: '2' });
    const body = s.save();
    const expected = todayBody(rec, { combined: { A: '2', B: 'typed', C: 'keep' } });
    expect(body.combinedEdited[0]).toEqual(expected);
    expect(body.combinedEdited[0]).not.toHaveProperty('fields');
    expect(body.hasChanges).toBe(true);
    expect(body.updatedProperties).toEqual([{ componentId: 'combined', key: 'A' }, { componentId: 'combined', key: 'B' }]);
  });

  it('an untouched form still sends every value with useDefault false, as today', () => {
    const rec = legacyRecord(values());
    const s = setup([rec], cfgFor(OLD));
    const body = s.save();
    expect(body.combinedEdited[0]).toEqual(todayBody(rec, { combined: { A: '1', B: '', C: 'keep' } }));
    expect(body.hasChanges).toBe(false);
  });

  it('an untouched stored secret keeps the loaded value; a typed one replaces it', () => {
    const rec = legacyRecord([{ key: 'S', value: '[[HIDDEN]]', encryptedValueSet: true, usesEncryption: true }, { key: 'A', value: '1' }]);
    const s = setup([rec], cfgFor(OLD));
    let out = s.save().combinedEdited[0].processProperties!.ProcessProperty![0].ProcessPropertyValue!;
    expect(out[0]).toMatchObject({ key: 'S', value: '[[HIDDEN]]', useDefault: false });
    s.set(get(s.resolved, 'S'), { text: 'fresh' });
    out = s.save().combinedEdited[0].processProperties!.ProcessProperty![0].ProcessPropertyValue!;
    expect(out[0]).toMatchObject({ key: 'S', value: 'fresh', useDefault: false });
  });

  it('sends hidden and read-only values unchanged', () => {
    const rec = legacyRecord(values());
    const s = setup([rec], cfgFor(OLD, { rules: [{ match: { key: 'A' }, hidden: true }] }));
    s.set(get(s.resolved, 'A'), { text: 'sneaky' });
    const out = s.save().combinedEdited[0].processProperties!.ProcessProperty![0].ProcessPropertyValue!;
    expect(s.save().hasChanges).toBe(false);
    expect(out[0]).toMatchObject({ key: 'A', value: '1', useDefault: false });
  });

  it('keeps a loaded date as it was when the date input was not changed', () => {
    const rec = legacyRecord([{ key: 'D', value: '2026-01-01T08:00:00Z', dataType: 'DATE' }]);
    const s = setup([rec], cfgFor(NEW));
    const out = s.save().combinedEdited[0].processProperties!.ProcessProperty![0].ProcessPropertyValue!;
    expect(out[0].value).toBe('2026-01-01T08:00:00Z');
  });

  it('passes through groups without an id as today', () => {
    const rec = legacyRecord([{ key: 'A', value: '1' }]);
    rec.processProperties!.ProcessProperty!.push({ name: 'no id', ProcessPropertyValue: [{ key: 'Z', value: 'z' }] });
    const s = setup([rec], cfgFor(OLD));
    const groups = s.save().combinedEdited[0].processProperties!.ProcessProperty!;
    expect(groups[1]).toBe(rec.processProperties!.ProcessProperty![1]);
  });
});

describe('saving again with the records that were just saved', () => {
  it('shows the edited state and an unchanged save carries no edit', () => {
    const first = record([pp('c', 'Region', { value: 'us', useDefault: true }), pp('c', 'Size', { value: '1', useDefault: false })]);
    const s = setup([first], cfgFor(NEW));
    s.set(get(s.resolved, 'Region'), { useDefault: false, text: 'eu' });
    s.set(get(s.resolved, 'Size'), { useDefault: true });
    const saved = s.save().combinedEdited;
    expect(editsOf({ combinedEdited: saved } as any)).toEqual({ Region: { value: 'eu' }, Size: { useDefault: true } });

    const again = setup(saved as ExtensionRecord[], cfgFor(NEW));
    expect(again.state['0:pp:c:Region']).toMatchObject({ text: 'eu', useDefault: false });
    expect(again.state['0:pp:c:Size']).toMatchObject({ useDefault: true });
    const body = again.save();
    expect(body.hasChanges).toBe(false);
    expect(body.combinedEdited[0].fields!.some((f) => 'edit' in f)).toBe(false);
  });
});

describe('allowCustom edits', () => {
  const list = [{ label: 'United States', value: 'us' }, { label: 'Europe', value: 'eu' }];
  const rec = () => record([pp('c', 'Region', { allowedValues: list, value: 'us', useDefault: false })]);
  const rule = (extra: any) => cfgFor(NEW, { rules: [{ match: { key: 'Region' }, ...extra }] });

  it('a value outside the list, where a rule allows it, is marked allowCustom', () => {
    const s = setup([rec()], rule({ allowCustom: true }));
    s.set(get(s.resolved, 'Region'), { text: 'apac' });
    expect(editsOf(s.save())).toEqual({ Region: { value: 'apac', allowCustom: true } });
  });

  it('a value from the list is a plain edit, even when custom values are allowed', () => {
    const s = setup([rec()], rule({ allowCustom: true }));
    s.set(get(s.resolved, 'Region'), { text: 'eu' });
    expect(editsOf(s.save())).toEqual({ Region: { value: 'eu' } });
  });

  it('without allowCustom the edit is unchanged', () => {
    const s = setup([rec()], cfgFor(NEW));
    s.set(get(s.resolved, 'Region'), { text: 'apac' });
    expect(editsOf(s.save())).toEqual({ Region: { value: 'apac' } });
  });

  it('a cleared value and Use default are never marked', () => {
    const s = setup([rec()], rule({ allowCustom: true }));
    s.set(get(s.resolved, 'Region'), { text: '' });
    expect(editsOf(s.save())).toEqual({ Region: { value: '' } });
    const s2 = setup([rec()], rule({ allowCustom: true }));
    s2.set(get(s2.resolved, 'Region'), { useDefault: true });
    expect(editsOf(s2.save())).toEqual({ Region: { useDefault: true } });
  });

  it('a field that opened on its default and keeps a custom carried value writes it marked', () => {
    const r = record([pp('c', 'Region', { allowedValues: list, value: 'legacy', useDefault: true })]);
    const s = setup([r], rule({ allowCustom: true }));
    s.set(get(s.resolved, 'Region'), { useDefault: false });
    expect(editsOf(s.save())).toEqual({ Region: { value: 'legacy', allowCustom: true } });
  });

  it('a field that is not a select is never marked', () => {
    const r = record([pp('c', 'Plain', { value: 'a' })]);
    const s = setup([r], cfgFor(NEW, { rules: [{ match: {}, allowCustom: true }] }));
    s.set(get(s.resolved, 'Plain'), { text: 'b' });
    expect(editsOf(s.save())).toEqual({ Plain: { value: 'b' } });
  });
});
