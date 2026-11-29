/**
 * @file foldedKeys.test.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Old look: a key held by several components is one box, as before. The new look is unaffected.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sharedPropertyTooltip } from '../../processProperties/constants';
import { isReady, isReadyAsLoaded, validateField } from '../../processProperties/readiness';
import { buildSaveBody } from '../../processProperties/saveBody';
import { initialFormState } from '../../processProperties/state';
import type { ExtensionRecord, FormState, ResolvedField } from '../../processProperties/types';
import { resetWarnings } from '../../processProperties/warn';
import { NEW, OLD, cfgFor, dpp, get, pp, record, run } from './fixtures';

beforeEach(() => {
  resetWarnings();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

/**
 * Two processes. p1: component North [A], component South [B, A]. p2: South [C], North [D].
 * The old merged group (record by record, first seen) is A, B, C, D; the fields run component by
 * component: North A, North D, South B, South A, South C. A holds '1' in North and '2' in South;
 * the old merged group keeps the later, '2'.
 */
function fixture(): ExtensionRecord {
  return record(
    [
      pp('north', 'A', { componentName: 'North', label: 'Alpha', value: '1', processIds: ['p1'], differs: true }),
      pp('north', 'D', { componentName: 'North', label: 'Delta', value: 'd', processIds: ['p2'] }),
      pp('south', 'B', { componentName: 'South', label: 'Bravo', value: 'b', processIds: ['p1'] }),
      pp('south', 'A', { componentName: 'South', label: 'Alpha South', value: '2', processIds: ['p1'], differs: true }),
      pp('south', 'C', { componentName: 'South', label: 'Charlie', value: '', processIds: ['p2'] }),
      dpp('Run'),
    ],
    {
      processProperties: {
        ProcessProperty: [
          {
            id: 'combined',
            name: 'Process Properties',
            ProcessPropertyValue: [
              { key: 'A', label: 'Alpha South', value: '2' },
              { key: 'B', label: 'Bravo', value: 'b' },
              { key: 'C', label: 'Charlie', value: '' },
              { key: 'D', label: 'Delta', value: 'd' },
            ],
          },
        ],
      },
    }
  );
}

const TZ = 'UTC';
function setup(rec: ExtensionRecord, config: any) {
  const r = run([rec], config);
  const state: FormState = initialFormState(r.resolved, TZ);
  const set = (f: ResolvedField, patch: Partial<FormState[string]>) => {
    state[f.uid] = { ...state[f.uid], touched: true, ...patch };
  };
  const save = () => buildSaveBody({ records: [rec], fields: r.resolved, state, timeZone: TZ });
  return { ...r, state, set, save };
}
const editsByKey = (rec: ExtensionRecord) =>
  (rec.fields ?? []).filter((f) => f.edit).map((f) => `${f.componentId}:${f.key}=${JSON.stringify(f.edit)}`);

describe('old look folds a key shared by components', () => {
  it('shows one box per key, in the old merged group order', () => {
    const { result, resolved } = run([fixture()], cfgFor(OLD));
    expect(resolved.filter((f) => f.kind === 'processProperty').map((f) => f.field.key)).toEqual(['A', 'B', 'C', 'D']);
    expect(result.records[0].cards[0].fields.map((f) => f.field.key)).toEqual(['A', 'B', 'C', 'D']);
  });

  it('shows the value the old merged group shows, and the label of the field that carries it', () => {
    const a = get(run([fixture()], cfgFor(OLD)).resolved, 'A');
    expect(a.field.value).toBe('2');
    expect(a.label).toBe('Alpha South');
    expect(a.field.differs).toBe(true);
  });

  it('keeps the underlying fields and the component names, first seen first', () => {
    const a = get(run([fixture()], cfgFor(OLD)).resolved, 'A');
    expect(a.foldedFields!.map((f) => f.uid)).toEqual(['0:pp:north:A', '0:pp:south:A']);
    expect(a.sharedComponents).toEqual(['North', 'South']);
    expect(a.showUseDefault).toBe(false);
    expect(a.input).toBe('text');
  });

  it('leaves single-component keys alone (no fold info)', () => {
    const b = get(run([fixture()], cfgFor(OLD)).resolved, 'B');
    expect(b.foldedFields).toBeUndefined();
    expect(b.sharedComponents).toBeUndefined();
    expect(b.uid).toBe('0:pp:south:B');
  });

  it('does not fold DPPs and keeps them in their section when shown', () => {
    const { result } = run([fixture()], cfgFor(OLD, { showDynamic: true }));
    expect(result.records[0].cards.map((c) => c.kind)).toEqual(['properties', 'dynamic']);
  });

  it('the tooltip text comes from one builder', () => {
    expect(sharedPropertyTooltip(['North', 'South'])).toBe('Shared property. Saving updates it in: North, South.');
    expect(sharedPropertyTooltip(['One'])).toBe('Shared property. Saving updates it in: One.');
  });

  it('falls back to the component id when a name is missing, and lists a repeated name once', () => {
    const rec = record([pp('c1', 'K', { componentName: undefined }), pp('c2', 'K', { componentName: 'Same' }), pp('c3', 'K', { componentName: 'Same' })]);
    expect(get(run([rec], cfgFor(OLD)).resolved, 'K').sharedComponents).toEqual(['c1', 'Same']);
  });

  it('takes the first carried value when the old group is not there', () => {
    const rec = record([pp('c1', 'K', { value: '' }), pp('c2', 'K', { value: 'v2', label: 'From two' })]);
    const k = get(run([rec], cfgFor(OLD)).resolved, 'K');
    expect(k.field.value).toBe('v2');
    expect(k.label).toBe('From two');
  });

  it('folds only inside one record', () => {
    const rec = (id: string) => record([pp('c1', 'K', { value: id })], { id });
    const { resolved } = run([rec('r0'), rec('r1')], cfgFor(OLD));
    expect(resolved).toHaveLength(2);
    expect(resolved.every((f) => f.foldedFields === undefined)).toBe(true);
  });
});

describe('old look snapshot against the old merged group', () => {
  it('renders the same field list, labels and values as the old merged group shows', () => {
    const rec = fixture();
    const { result } = run([rec], cfgFor(OLD));
    const state = initialFormState(result.fields, TZ);
    const shown = result.records[0].cards[0].fields.map((f) => [f.label || f.field.key, state[f.uid].text]);
    const group = rec.processProperties!.ProcessProperty![0].ProcessPropertyValue!;
    expect(shown).toEqual(group.map((v) => [v.label || v.key, v.value ?? '']));
    expect(shown).toEqual([
      ['Alpha South', '2'],
      ['Bravo', 'b'],
      ['Charlie', ''],
      ['Delta', 'd'],
    ]);
  });
});

describe('new look is unaffected', () => {
  it('keeps one card per component and every field', () => {
    const { result, resolved } = run([fixture()], cfgFor(NEW));
    expect(resolved.filter((f) => f.kind === 'processProperty')).toHaveLength(5);
    expect(resolved.every((f) => f.foldedFields === undefined && f.sharedComponents === undefined)).toBe(true);
    const cards = result.records[0].cards.filter((c) => c.kind === 'component');
    expect(cards.map((c) => [c.title, c.fields.map((f) => f.field.key)])).toEqual([
      ['North', ['A', 'D']],
      ['South', ['B', 'A', 'C']],
    ]);
  });
});

describe('rules on a folded box', () => {
  const hiddenOf = (rules: any[]) => get(run([fixture()], cfgFor(OLD, { rules })).resolved, 'A');

  it('hidden only when every underlying field is hidden', () => {
    expect(hiddenOf([{ match: { key: 'A', component: 'North' }, hidden: true }])).toMatchObject({ hidden: false, visible: true });
    expect(hiddenOf([{ match: { key: 'A' }, hidden: true }])).toMatchObject({ hidden: true, visible: false });
  });

  it('a card whose only box is fully hidden is dropped', () => {
    const rec = record([pp('c1', 'K'), pp('c2', 'K')]);
    const { result } = run([rec], cfgFor(OLD, { rules: [{ match: { key: 'K' }, hidden: true }] }));
    expect(result.records[0].cards).toEqual([]);
  });

  it('read-only when any underlying field is, and then never required', () => {
    const r = hiddenOf([{ match: { key: 'A', component: 'South' }, readOnly: true }]);
    expect(r).toMatchObject({ readOnly: true, required: false });
  });

  it('required when any underlying field is (old look default is required)', () => {
    expect(hiddenOf([{ match: { key: 'A' }, required: false }]).required).toBe(false);
    expect(hiddenOf([{ match: { key: 'A', component: 'South' }, required: false }]).required).toBe(true);
  });

  it('the look comes from a visible field even when the field that carries the value is hidden', () => {
    // South carries the shown value '2'; hiding it leaves North visible, which then represents the box
    const r = hiddenOf([
      { match: { key: 'A', component: 'South' }, hidden: true, label: 'Hidden south', placeholder: 's' },
      { match: { key: 'A', component: 'North' }, label: 'From north', placeholder: 'n' },
    ]);
    expect(r).toMatchObject({ hidden: false, label: 'From north', placeholder: 'n' });
    expect(r.field.value).toBe('2'); // the shown value stays the old group's
    expect(r.uid).toBe('0:pp:north:A');
    // with every field hidden a hidden one stands in, and the box is hidden
    const all = hiddenOf([{ match: { key: 'A' }, hidden: true, label: 'Gone' }]);
    expect(all).toMatchObject({ hidden: true, visible: false, label: 'Gone' });
  });

  it('label and the rest come from the underlying field whose value is shown', () => {
    const r = hiddenOf([
      { match: { key: 'A', component: 'North' }, label: 'From north', placeholder: 'n' },
      { match: { key: 'A', component: 'South' }, label: 'From south', placeholder: 's', validation: '^[0-9]$', inputClass: 'x' },
    ]);
    expect(r).toMatchObject({ label: 'From south', placeholder: 's', validation: '^[0-9]$' });
    expect(r.classes.inputClass).toBe('x');
  });
});

describe('save from a folded box', () => {
  it('an unchanged form writes nothing', () => {
    const s = setup(fixture(), cfgFor(OLD));
    const body = s.save();
    expect(body.hasChanges).toBe(false);
    expect(editsByKey(body.combinedEdited[0] as ExtensionRecord)).toEqual([]);
  });

  it('a change goes to every underlying field as the same edit, and the key is listed per component', () => {
    const s = setup(fixture(), cfgFor(OLD));
    s.set(get(s.resolved, 'A'), { text: '9' });
    const body = s.save();
    expect(editsByKey(body.combinedEdited[0] as ExtensionRecord)).toEqual(['north:A={"value":"9"}', 'south:A={"value":"9"}']);
    expect(body.updatedProperties).toEqual([{ componentId: 'north', key: 'A' }, { componentId: 'south', key: 'A' }]);
    expect(body.hasChanges).toBe(true);
  });

  it('a cleared box writes an empty value to every underlying field', () => {
    const s = setup(fixture(), cfgFor(OLD));
    s.set(get(s.resolved, 'A'), { text: '' });
    expect(editsByKey(s.save().combinedEdited[0] as ExtensionRecord)).toEqual(['north:A={"value":""}', 'south:A={"value":""}']);
  });

  it('a single-component key still edits only its own field', () => {
    const s = setup(fixture(), cfgFor(OLD));
    s.set(get(s.resolved, 'B'), { text: 'bb' });
    expect(editsByKey(s.save().combinedEdited[0] as ExtensionRecord)).toEqual(['south:B={"value":"bb"}']);
  });

  it('a hidden or read-only box is never edited', () => {
    const s = setup(fixture(), cfgFor(OLD, { rules: [{ match: { key: 'A', component: 'South' }, readOnly: true }] }));
    s.set(get(s.resolved, 'A'), { text: '9' });
    expect(s.save().hasChanges).toBe(false);
  });
});

describe('secrets in a folded box', () => {
  const secrets = () =>
    record([
      pp('c1', 'S', { dataType: 'PASSWORD', secretStored: true }),
      pp('c2', 'S', { dataType: 'PASSWORD', secretStored: false }),
    ]);

  it('shows an empty box with a stored secret, and an empty box means no change', () => {
    const s = setup(secrets(), cfgFor(OLD));
    const f = get(s.resolved, 'S');
    expect(f).toMatchObject({ input: 'secret', sharedComponents: ['Component c1', 'Component c2'] });
    expect(f.field.secretStored).toBe(true);
    expect(f.field.value).toBeUndefined();
    expect(s.state[f.uid].text).toBe('');
    expect(s.save().hasChanges).toBe(false);
  });

  it('a typed secret goes to every underlying field', () => {
    const rec = secrets();
    const s = setup(rec, cfgFor(OLD));
    s.set(get(s.resolved, 'S'), { text: 'fresh' });
    expect(editsByKey(s.save().combinedEdited[0] as ExtensionRecord)).toEqual(['c1:S={"value":"fresh"}', 'c2:S={"value":"fresh"}']);
  });
});

describe('readiness and validation treat a folded box as one field', () => {
  it('one empty required box blocks once; filling it fixes it', () => {
    const rec = record([pp('c1', 'K'), pp('c2', 'K')]);
    const s = setup(rec, cfgFor(OLD));
    expect(s.resolved).toHaveLength(1);
    expect(isReadyAsLoaded(s.resolved, TZ)).toBe(false);
    s.set(s.resolved[0], { text: 'x' });
    expect(isReady(s.resolved, s.state)).toBe(true);
  });

  it('validation uses the box once', () => {
    const rec = record([pp('c1', 'K'), pp('c2', 'K')]);
    const s = setup(rec, cfgFor(OLD, { rules: [{ match: { key: 'K' }, validation: '^[0-9]+$' }] }));
    expect(validateField(s.resolved[0], { text: 'x', useDefault: false, touched: true })).toBe('is invalid.');
  });
});
