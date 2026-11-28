/**
 * @file resolver.test.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Defaults by look, required rules, Use default on required fields, DPP visibility, input kinds,
 * ordering and cards.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SHARED_DYNAMIC_WARNING, SOURCE_COMPONENT_LABEL, sourceLine, usedByProcesses } from '../../processProperties/constants';
import { resetWarnings } from '../../processProperties/warn';
import { NEW, OLD, cfgFor, dpp, get, legacyRecord, pp, record, run } from './fixtures';

beforeEach(() => {
  resetWarnings();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const sample = () =>
  record([
    pp('c1', 'TenantName', { componentName: 'Order Entry' }),
    pp('c1', 'Region', { componentName: 'Order Entry', allowedValues: [{ label: 'United States', value: 'us' }, { value: 'eu' }] }),
    pp('c2', 'BatchSize', { componentName: 'Billing Options', dataType: 'NUMBER', value: '250', useDefault: false }),
    pp('c2', 'IsEnabled', { componentName: 'Billing Options', dataType: 'BOOLEAN' }),
    pp('c2', 'StartDate', { componentName: 'Billing Options', dataType: 'DATE' }),
    pp('c2', 'Token', { componentName: 'Billing Options', dataType: 'PASSWORD', secretStored: true }),
    dpp('DPP_BatchSize'),
    dpp('DPP_RunLabel', { value: 'nightly' }),
  ]);

describe('defaults by look', () => {
  it('old look: every process property is required, a DPP is not shown, every input is text except secrets', () => {
    const { resolved } = run([sample()], cfgFor(OLD));
    for (const f of resolved.filter((r) => r.kind === 'processProperty')) {
      expect(f.required).toBe(true);
      expect(f.showUseDefault).toBe(false);
      expect(f.helpTextMode).toBe('none');
    }
    expect(get(resolved, 'BatchSize').input).toBe('text');
    expect(get(resolved, 'IsEnabled').input).toBe('text');
    expect(get(resolved, 'Region').input).toBe('text');
    expect(get(resolved, 'Token').input).toBe('secret');
    expect(get(resolved, 'DPP_RunLabel').visible).toBe(false);
  });

  it('new look: nothing required, Use default on every property, typed inputs, DPPs shown', () => {
    const { resolved } = run([sample()], cfgFor(NEW));
    for (const f of resolved) {
      expect(f.required).toBe(false);
      expect(f.helpTextMode).toBe('below');
    }
    for (const f of resolved.filter((r) => r.kind === 'processProperty')) expect(f.showUseDefault).toBe(true);
    expect(get(resolved, 'BatchSize').input).toBe('number');
    expect(get(resolved, 'IsEnabled').input).toBe('checkbox');
    expect(get(resolved, 'StartDate').input).toBe('date');
    expect(get(resolved, 'Token').input).toBe('secret');
    expect(get(resolved, 'TenantName').input).toBe('text');
    const region = get(resolved, 'Region');
    expect(region.input).toBe('select');
    expect(region.selectOptions).toEqual([{ label: 'United States', value: 'us' }, { label: 'eu', value: 'eu' }]);
    expect(get(resolved, 'DPP_RunLabel').visible).toBe(true);
  });

  it('a DPP is never required unless a rule says so, in either look', () => {
    expect(get(run([sample()], cfgFor(NEW)).resolved, 'DPP_BatchSize').required).toBe(false);
    const old = run([sample()], cfgFor(OLD, { showDynamic: true })).resolved;
    expect(get(old, 'DPP_BatchSize').required).toBe(false);
    const withRule = run([sample()], cfgFor(NEW, { rules: [{ match: { dpp: 'DPP_BatchSize' }, required: true }] })).resolved;
    expect(get(withRule, 'DPP_BatchSize').required).toBe(true);
  });

  it('{ match: {}, required: true } restores today\'s rule in the new look (for properties)', () => {
    const { resolved } = run([sample()], cfgFor(NEW, { rules: [{ match: {}, required: true }] }));
    expect(get(resolved, 'TenantName')).toMatchObject({ required: true, showUseDefault: false });
  });

  it('the old look keeps every input a text box for a legacy server record', () => {
    const { resolved } = run([legacyRecord([{ key: 'A', value: '1' }])], cfgFor(OLD));
    expect(resolved[0]).toMatchObject({ input: 'text', required: true, showUseDefault: false });
  });

  it('a secret is a secret input in the old look and the new look; stored secrets are detected without a type', () => {
    const f = [pp('c', 'S', { secretStored: true })];
    expect(run([record(f)], cfgFor(OLD)).resolved[0].input).toBe('secret');
    expect(run([record(f)], cfgFor(NEW)).resolved[0].input).toBe('secret');
  });
});

describe('hidden and read-only', () => {
  it('are never required, in either look', () => {
    for (const v of [OLD, NEW]) {
      const hidden = run([record([pp('c', 'A')])], cfgFor(v, { rules: [{ match: {}, hidden: true, required: true }] })).resolved[0];
      expect(hidden).toMatchObject({ hidden: true, required: false, visible: false });
      const ro = run([record([pp('c', 'A')])], cfgFor(v, { rules: [{ match: {}, readOnly: true, required: true }] })).resolved[0];
      expect(ro).toMatchObject({ readOnly: true, required: false, visible: true });
    }
  });

  it('get no Use default toggle', () => {
    const r = run([record([pp('c', 'A'), pp('c', 'B')])], cfgFor(NEW, { rules: [{ match: { key: 'A' }, hidden: true }, { match: { key: 'B' }, readOnly: true }] })).resolved;
    expect(r.map((x) => x.showUseDefault)).toEqual([false, false]);
  });
});

describe('Use default on required fields', () => {
  it('a required field in the new look gets no toggle; others do', () => {
    const r = run([record([pp('c', 'A'), pp('c', 'B')])], cfgFor(NEW, { rules: [{ match: { key: 'A' }, required: true }] })).resolved;
    expect(get(r, 'A')).toMatchObject({ required: true, showUseDefault: false });
    expect(get(r, 'B')).toMatchObject({ required: false, showUseDefault: true });
  });

  it('never in the old look, never for a DPP', () => {
    const o = run([sample()], cfgFor(OLD, { showDynamic: true })).resolved;
    expect(o.every((f) => !f.showUseDefault)).toBe(true);
    const n = run([sample()], cfgFor(NEW)).resolved;
    expect(n.filter((f) => f.kind === 'dynamicProcessProperty').every((f) => !f.showUseDefault)).toBe(true);
  });

  it('a rule can make a field optional again, which brings the toggle back', () => {
    const r = run([record([pp('c', 'A')])], cfgFor(NEW, { rules: [{ match: {}, required: true }, { match: { key: 'A' }, required: false }] })).resolved[0];
    expect(r).toMatchObject({ required: false, showUseDefault: true });
  });
});

describe('DPP visibility', () => {
  it('shown only with showDynamic', () => {
    expect(run([sample()], cfgFor(NEW, { showDynamic: false })).resolved.filter((f) => f.kind === 'dynamicProcessProperty').every((f) => !f.visible)).toBe(true);
    expect(run([sample()], cfgFor(OLD, { showDynamic: true })).resolved.filter((f) => f.kind === 'dynamicProcessProperty').every((f) => f.visible)).toBe(true);
  });

  it('a shared DPP needs showSingleInstallDynamic as well, and then the result says to show the warning', () => {
    const rec = record([pp('c', 'A'), dpp('Shared', { shared: true, processIds: [''] }), dpp('Own')]);
    const off = run([rec], cfgFor(NEW));
    expect(get(off.resolved, 'Shared').visible).toBe(false);
    expect(get(off.resolved, 'Own').visible).toBe(true);
    expect(off.result.sharedWarning).toBe(false);
    expect(off.result.records[0].cards.at(-1)!.sharedWarning).toBe(false);

    const on = run([rec], cfgFor(NEW, { showSingleInstallDynamic: true }));
    expect(get(on.resolved, 'Shared').visible).toBe(true);
    expect(on.result.sharedWarning).toBe(true);
    expect(on.result.records[0].cards.at(-1)).toMatchObject({ kind: 'dynamic', sharedWarning: true });
  });

  it('showSingleInstallDynamic alone does not show DPPs', () => {
    const rec = record([dpp('Shared', { shared: true })]);
    const r = run([rec], cfgFor(OLD, { showSingleInstallDynamic: true }));
    expect(get(r.resolved, 'Shared').visible).toBe(false);
  });

  it('exposes the fixed warning text', () => {
    expect(SHARED_DYNAMIC_WARNING).toContain('shared by every single-install integration');
  });

  it('a hidden or not shown DPP is never required', () => {
    const r = run([record([dpp('A')])], cfgFor(OLD, { rules: [{ match: {}, required: true }] })).resolved[0];
    expect(r).toMatchObject({ visible: false, required: false });
  });
});

describe('cards: new look', () => {
  it('one card per component, titled by component name or groups[name].title', () => {
    const { result } = run([sample()], cfgFor(NEW, { groups: { 'Order Entry': { title: 'Entry Fields' } } }));
    const cards = result.records[0].cards;
    expect(cards.map((c) => [c.kind, c.title])).toEqual([
      ['component', 'Entry Fields'],
      ['component', 'Billing Options'],
      ['dynamic', 'Dynamic Process Properties'],
    ]);
    expect(cards[0].fields.map((f) => f.field.key)).toEqual(['TenantName', 'Region']);
    expect(cards[2].fields.map((f) => f.field.name)).toEqual(['DPP_BatchSize', 'DPP_RunLabel']);
  });

  it('sorts inside a card: ordered first ascending, ties and unordered keep the platform order', () => {
    const f = [
      pp('c', 'A'),
      pp('c', 'B', { label: '[2] B' }),
      pp('c', 'C'),
      pp('c', 'D', { label: '[2] D' }),
      pp('c', 'E', { label: '[1] E' }),
      pp('c', 'F'),
    ];
    const { result } = run([record(f)], cfgFor(NEW, { rules: [{ match: { labelRegex: '^\\[(\\d+)\\]\\s*' }, order: '$1', stripMatch: true }] }));
    expect(result.records[0].cards[0].fields.map((x) => x.field.key)).toEqual(['E', 'B', 'D', 'A', 'C', 'F']);
    expect(result.records[0].cards[0].fields.map((x) => x.label)).toEqual(['E', 'B', 'D', 'A', 'C', 'F']);
  });

  it('an order number sorts ahead of unordered fields (so 900 is last only among ordered ones); order applies within a card only', () => {
    const f = [
      pp('c1', 'Plain', { componentName: 'One' }),
      pp('c1', 'Advanced Timeout', { componentName: 'One' }),
      pp('c1', 'Advanced Retry', { componentName: 'One' }),
      pp('c2', 'Other', { componentName: 'Two' }),
    ];
    const { result } = run([record(f)], cfgFor(NEW, { rules: [{ match: { labelRegex: '^Advanced Timeout' }, order: 900 }, { match: { labelRegex: '^Advanced Retry' }, order: 5 }] }));
    const [one, two] = result.records[0].cards;
    expect(one.fields.map((x) => x.field.key)).toEqual(['Advanced Retry', 'Advanced Timeout', 'Plain']);
    expect(two.fields.map((x) => x.field.key)).toEqual(['Other']);
  });

  it('orders DPPs in their section, and a DPP order from its name', () => {
    const { result } = run([record([dpp('2_B'), dpp('1_A')])], cfgFor(NEW, { rules: [{ match: { dppRegex: '^(\\d+)_' }, order: '$1', stripMatch: true }] }));
    expect(result.records[0].cards[0].fields.map((f) => f.label)).toEqual(['A', 'B']);
  });

  it('drops a card whose fields are all hidden; keeps the others', () => {
    const { result } = run([sample()], cfgFor(NEW, { rules: [{ match: { component: 'Order Entry' }, hidden: true }] }));
    expect(result.records[0].cards.map((c) => c.title)).toEqual(['Billing Options', 'Dynamic Process Properties']);
  });

  it('hides the dynamic section when no DPP is visible', () => {
    const { result } = run([sample()], cfgFor(NEW, { rules: [{ match: { dppRegex: '.*' }, hidden: true }] }));
    expect(result.records[0].cards.some((c) => c.kind === 'dynamic')).toBe(false);
  });

  it('hidden fields stay in the field list but not in the card', () => {
    const { result, resolved } = run([record([pp('c', 'A'), pp('c', 'B')])], cfgFor(NEW, { rules: [{ match: { key: 'A' }, hidden: true }] }));
    expect(resolved).toHaveLength(2);
    expect(result.records[0].cards[0].fields.map((f) => f.field.key)).toEqual(['B']);
  });

  it('titles a component without a name by its id', () => {
    const { result } = run([record([pp('comp-id', 'A', { componentName: undefined })])], cfgFor(NEW));
    expect(result.records[0].cards[0].title).toBe('comp-id');
  });

  it('keeps records apart', () => {
    const { result } = run([record([pp('c', 'A')]), record([pp('c', 'A')])], cfgFor(NEW));
    expect(result.records.map((r) => r.recordIndex)).toEqual([0, 1]);
    expect(result.records[0].cards[0].id).toBe('0:c');
    expect(result.records[1].cards[0].id).toBe('1:c');
  });

  it('shows the source line only with showSource, counting the processes and never naming them', () => {
    const rec = record([pp('c', 'A', { processIds: ['proc-a', 'proc-b'] }), dpp('D', { processIds: ['proc-a'] })]);
    const off = run([rec], cfgFor(NEW)).result.records[0].cards;
    expect(off.every((c) => c.source === undefined)).toBe(true);
    const on = run([rec], cfgFor(NEW, { showSource: true })).result.records[0].cards;
    expect(on[0].source).toBe('Process Property component \u00b7 used by 2 processes');
    expect(on[1].source).toBe('Dynamic process properties \u00b7 used by 1 process');
    expect(on.map((c) => c.source).join(' ')).not.toContain('proc-');
  });

  it('counts a process once across the fields of a card, and adds the single-install suffix', () => {
    const rec = record([
      pp('c', 'A', { processIds: ['p1', 'p2'] }),
      pp('c', 'B', { processIds: ['p2'] }),
      pp('d', 'S', { processIds: [''], shared: true }),
      pp('e', 'M', { processIds: ['p1', ''], shared: true }),
    ]);
    const cards = run([rec], cfgFor(NEW, { showSource: true })).result.records[0].cards;
    expect(cards.map((c) => c.source)).toEqual([
      'Process Property component \u00b7 used by 2 processes',
      'Process Property component \u00b7 shared by single-install packs',
      'Process Property component \u00b7 used by 1 process, shared by single-install packs',
    ]);
  });

  it('has no source line when the card has no process ids', () => {
    const rec = record([pp('c', 'A', { processIds: [] })]);
    expect(run([rec], cfgFor(NEW, { showSource: true })).result.records[0].cards[0].source).toBeUndefined();
  });

  it('builds the texts from constants', () => {
    expect(usedByProcesses(1)).toBe('used by 1 process');
    expect(usedByProcesses(3)).toBe('used by 3 processes');
    expect(sourceLine(SOURCE_COMPONENT_LABEL, 0, false)).toBeUndefined();
  });
});

describe('cards: old look', () => {
  it('one card with every visible process property, headed by options.title, DPPs after it when shown', () => {
    const { result } = run([sample()], cfgFor(OLD, { title: 'Settings', showDynamic: true }));
    const cards = result.records[0].cards;
    expect(cards.map((c) => [c.kind, c.title])).toEqual([
      ['properties', 'Settings'],
      ['dynamic', 'Dynamic Process Properties'],
    ]);
    expect(cards[0].fields.map((f) => f.field.key)).toEqual(['TenantName', 'Region', 'BatchSize', 'IsEnabled', 'StartDate', 'Token']);
  });

  it('uses the caller\'s default heading when no title is set, and ignores groups', () => {
    const { result } = run([sample()], cfgFor(OLD, { groups: { 'Order Entry': { title: 'Entry Fields' } } }), { defaultTitle: 'Agent Properties' });
    expect(result.records[0].cards).toHaveLength(1);
    expect(result.records[0].cards[0].title).toBe('Agent Properties');
    expect(run([sample()], cfgFor(OLD)).result.records[0].cards[0].title).toBe('Process Properties');
  });

  it('never shows the source line, and drops the card when everything is hidden', () => {
    const rec = record([pp('c', 'A')]);
    expect(run([rec], cfgFor(OLD, { showSource: true })).result.records[0].cards[0].source).toBeUndefined();
    expect(run([rec], cfgFor(OLD, { rules: [{ match: {}, hidden: true }] })).result.records).toEqual([{ recordIndex: 0, cards: [] }]);
  });

  it('applies order inside the single card', () => {
    const { result } = run([record([pp('c1', 'A', { componentName: 'X' }), pp('c2', 'B', { componentName: 'Y' })])], cfgFor(OLD, { rules: [{ match: { key: 'B' }, order: 1 }] }));
    expect(result.records[0].cards[0].fields.map((f) => f.field.key)).toEqual(['B', 'A']);
  });
});

describe('help text', () => {
  it('is kept after stripping, with the mode of the field', () => {
    const { resolved } = run([record([pp('c', 'A', { helpText: 'Pick a region. #order=2' }), pp('c', 'B')])], cfgFor(NEW, { rules: [{ match: { helpTextRegex: '#order=(\\d+)' }, order: '$1', stripMatch: true }] }));
    expect(get(resolved, 'A')).toMatchObject({ helpText: 'Pick a region.', order: 2, helpTextMode: 'below' });
    expect(get(resolved, 'B').helpText).toBeUndefined();
  });

  it('an empty help text after stripping is no help text', () => {
    const { resolved } = run([record([pp('c', 'A', { helpText: '#hidden' })])], cfgFor(NEW, { rules: [{ match: { helpTextRegex: '#hidden' }, stripMatch: true }] }));
    expect(resolved[0].helpText).toBeUndefined();
  });
});
