/**
 * @file rules.test.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Selectors, attributes, precedence and the edge-case table of the rule engine.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { resetWarnings } from '../../processProperties/warn';
import { compileRegex } from '../../processProperties/rules';
import { validateField } from '../../processProperties/readiness';
import { NEW, OLD, cfgFor, dpp, get, pp, record, run } from './fixtures';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

const fields = () => [
  pp('c1', 'TenantName', { label: 'Tenant Name', componentName: 'Order Entry', helpText: 'The tenant. #hidden' }),
  pp('c1', 'Region', { label: '[2] Region', componentName: 'Order Entry', dataType: 'STRING' }),
  pp('c2', 'Secret', { label: 'API Secret', componentName: 'Extra Settings', dataType: 'PASSWORD', secretStored: true }),
  pp('c2', 'Timeout', { label: 'Advanced Timeout', componentName: 'Extra Settings', dataType: 'NUMBER' }),
  pp('c3', 'TenantName', { label: 'Tenant Name', componentName: '_Internal' }),
  dpp('INTERNAL_Token'),
  dpp('1_RunLabel'),
  dpp('DPP_Batch'),
];
const records = () => [record(fields())];
const hiddenKeys = (rules: any[], v = NEW, packName?: string) => {
  const { resolved } = run(records(), cfgFor(v, { rules }), { packName });
  return resolved.filter((f) => f.hidden).map((f) => `${f.field.componentId ?? 'dpp'}:${f.field.key ?? f.field.name}`);
};

describe('regex strings', () => {
  it('reads plain text as case-sensitive and /pattern/flags with flags', () => {
    expect(compileRegex('^abc').test('ABC')).toBe(false);
    expect(compileRegex('/^abc/i').test('ABC')).toBe(true);
    expect(compileRegex('/a\\/b/').test('a/b')).toBe(true);
  });
  it('drops the stateful g and y flags', () => {
    const re = compileRegex('/x/gy');
    expect(re.test('x')).toBe(true);
    expect(re.test('x')).toBe(true);
  });
});

describe('selectors', () => {
  it('label is exact and case-sensitive, and never matches a DPP', () => {
    expect(hiddenKeys([{ match: { label: 'Tenant Name' }, hidden: true }])).toEqual(['c1:TenantName', 'c3:TenantName']);
    expect(hiddenKeys([{ match: { label: 'tenant name' }, hidden: true }])).toEqual([]);
  });

  it('labelRegex tests the platform label, case-sensitive unless /i', () => {
    expect(hiddenKeys([{ match: { labelRegex: '^\\[' }, hidden: true }])).toEqual(['c1:Region']);
    expect(hiddenKeys([{ match: { labelRegex: '^tenant' }, hidden: true }])).toEqual([]);
    expect(hiddenKeys([{ match: { labelRegex: '/^tenant/i' }, hidden: true }])).toEqual(['c1:TenantName', 'c3:TenantName']);
  });

  it('helpTextRegex tests the help text', () => {
    expect(hiddenKeys([{ match: { helpTextRegex: '#hidden' }, hidden: true }])).toEqual(['c1:TenantName']);
  });

  it('component is exact, componentRegex is a regex; neither matches a DPP', () => {
    expect(hiddenKeys([{ match: { component: 'Extra Settings' }, hidden: true }])).toEqual(['c2:Secret', 'c2:Timeout']);
    expect(hiddenKeys([{ match: { componentRegex: '^_' }, hidden: true }])).toEqual(['c3:TenantName']);
    expect(hiddenKeys([{ match: { componentRegex: '.*' }, hidden: true }])).not.toContain('dpp:INTERNAL_Token');
  });

  it('key is exact and never matches a DPP', () => {
    expect(hiddenKeys([{ match: { key: 'TenantName' }, hidden: true }])).toEqual(['c1:TenantName', 'c3:TenantName']);
    expect(hiddenKeys([{ match: { key: 'INTERNAL_Token' }, hidden: true }])).toEqual([]);
  });

  it('dpp compares without case; dppRegex is case-sensitive; neither matches a process property', () => {
    expect(hiddenKeys([{ match: { dpp: 'internal_token' }, hidden: true }])).toEqual(['dpp:INTERNAL_Token']);
    expect(hiddenKeys([{ match: { dppRegex: '^internal_' }, hidden: true }])).toEqual([]);
    expect(hiddenKeys([{ match: { dppRegex: '^(INTERNAL_|_)' }, hidden: true }])).toEqual(['dpp:INTERNAL_Token']);
    expect(hiddenKeys([{ match: { dpp: 'TenantName' }, hidden: true }])).toEqual([]);
  });

  it('type matches the data type (without case) and never a DPP', () => {
    expect(hiddenKeys([{ match: { type: 'PASSWORD' }, hidden: true }])).toEqual(['c2:Secret']);
    expect(hiddenKeys([{ match: { type: 'number' }, hidden: true }])).toEqual(['c2:Timeout']);
  });

  it('pack is the exact pack name, for both kinds', () => {
    expect(hiddenKeys([{ match: { pack: 'Parcel Router' }, hidden: true }], NEW, 'Parcel Router')).toHaveLength(8);
    expect(hiddenKeys([{ match: { pack: 'Parcel Router' }, hidden: true }], NEW, 'Other')).toEqual([]);
    expect(hiddenKeys([{ match: { pack: 'Parcel Router' }, hidden: true }], NEW, undefined)).toEqual([]);
  });

  it('selectors in one match are AND-ed', () => {
    const rules = [{ match: { pack: 'Parcel Router', labelRegex: '^Advanced' }, hidden: true }];
    expect(hiddenKeys(rules, NEW, 'Parcel Router')).toEqual(['c2:Timeout']);
    expect(hiddenKeys(rules, NEW, 'Other')).toEqual([]);
  });

  it('an empty match applies to every field', () => {
    expect(hiddenKeys([{ match: {}, hidden: true }])).toHaveLength(8);
  });

  it('a field with no label matches labelRegex through its key', () => {
    const { resolved } = run([record([pp('c', '_hiddenKey', { label: undefined })])], cfgFor(NEW, { rules: [{ match: { labelRegex: '^_' }, hidden: true }] }));
    expect(resolved[0].hidden).toBe(true);
  });
});

describe('attributes', () => {
  const one = (extra: any, v = NEW) => {
    const { resolved } = run([record([pp('c', 'K', { label: 'Key Label', helpText: 'Some help' })])], cfgFor(v, { rules: [{ match: { key: 'K' }, ...extra }] }));
    return resolved[0];
  };

  it('label, placeholder, inputMode, validation, order', () => {
    const r = one({ label: 'Renamed', placeholder: 'type here', inputMode: 'numeric', validation: '^[0-9]+$', order: 3 });
    expect(r).toMatchObject({ label: 'Renamed', placeholder: 'type here', inputMode: 'numeric', validation: '^[0-9]+$', order: 3 });
  });

  it('classes and attrs', () => {
    const r = one({ wrapClass: 'w', labelClass: 'l', inputClass: 'i', helperClass: 'h', errorClass: 'e', attrs: { maxLength: 5 } });
    expect(r.classes).toEqual({ wrapClass: 'w', labelClass: 'l', inputClass: 'i', helperClass: 'h', errorClass: 'e' });
    expect(r.attrs).toEqual({ maxLength: 5 });
  });

  it('hidden, readOnly, required', () => {
    expect(one({ hidden: true }).hidden).toBe(true);
    expect(one({ readOnly: true }).readOnly).toBe(true);
    expect(one({ required: true }).required).toBe(true);
    expect(one({ required: false }, OLD).required).toBe(false);
  });

  it('helpText sets the display for one field and beats the global option', () => {
    const { resolved } = run(
      [record([pp('c', 'A', { helpText: 'a' }), pp('c', 'B', { helpText: 'b' })])],
      cfgFor(NEW, { helpText: 'below', rules: [{ match: { key: 'B' }, helpText: 'popover' }] })
    );
    expect(get(resolved, 'A').helpTextMode).toBe('below');
    expect(get(resolved, 'B').helpTextMode).toBe('popover');
  });

  it('allowCustom only matters for a select', () => {
    const f = [pp('c', 'Region', { allowedValues: [{ label: 'US', value: 'us' }] }), pp('c', 'Plain')];
    const { resolved } = run([record(f)], cfgFor(NEW, { rules: [{ match: {}, allowCustom: true }] }));
    expect(get(resolved, 'Region').allowCustom).toBe(true);
    expect(get(resolved, 'Plain').allowCustom).toBe(false);
  });

  it('an unknown attribute is skipped with a warning; the rest of the rule applies', () => {
    const r = one({ colour: 'red', label: 'Still applies' });
    expect(r.label).toBe('Still applies');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('unknown attribute "colour"');
  });

  it('a wrongly typed attribute is skipped with a warning', () => {
    const r = one({ hidden: 'yes', label: 'ok' });
    expect(r.hidden).toBe(false);
    expect(r.label).toBe('ok');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('an invalid validation regex is skipped with a warning', () => {
    const r = one({ validation: '([' });
    expect(r.validation).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('precedence and edge cases', () => {
  const rulesFor = (rules: any[], f = [pp('c', 'K', { label: 'Key Label' })], v = NEW) =>
    run([record(f)], cfgFor(v, { rules })).resolved[0];

  it('two rules set the same attribute: the later wins', () => {
    expect(rulesFor([{ match: {}, label: 'First' }, { match: { key: 'K' }, label: 'Second' }]).label).toBe('Second');
    expect(rulesFor([{ match: { key: 'K' }, label: 'Second' }, { match: {}, label: 'First' }]).label).toBe('First');
  });

  it('rules that set different attributes all apply', () => {
    const r = rulesFor([{ match: {}, label: 'L' }, { match: {}, placeholder: 'P' }, { match: {}, order: 4 }]);
    expect(r).toMatchObject({ label: 'L', placeholder: 'P', order: 4 });
  });

  it('matching uses the original label, not a value an earlier rule changed', () => {
    const r = rulesFor([
      { match: { key: 'K' }, label: 'Renamed' },
      { match: { label: 'Renamed' }, hidden: true },
      { match: { label: 'Key Label' }, placeholder: 'matched the original' },
    ]);
    expect(r.hidden).toBe(false);
    expect(r.placeholder).toBe('matched the original');
  });

  it('stripMatch strips each text only by its own regex', () => {
    const f = [pp('c', 'K', { label: '[2] Region (locked)', helpText: 'Pick one. #order=2' })];
    const r = rulesFor(
      [
        { match: { labelRegex: '^\\[(\\d+)\\]\\s*' }, order: '$1', stripMatch: true },
        { match: { labelRegex: '\\s*\\(locked\\)$' }, readOnly: true, stripMatch: true },
        { match: { helpTextRegex: '\\s*#order=\\d+' }, stripMatch: true },
      ],
      f
    );
    expect(r.label).toBe('Region');
    expect(r.helpText).toBe('Pick one.');
    expect(r.order).toBe(2);
    expect(r.readOnly).toBe(true);
  });

  it('a stripMatch on a help-text rule leaves the label alone and the other way round', () => {
    const f = [pp('c', 'K', { label: 'Alpha #x', helpText: 'Beta #x' })];
    const r = rulesFor([{ match: { helpTextRegex: '#x' }, stripMatch: true }], f);
    expect(r.label).toBe('Alpha #x');
    expect(r.helpText).toBe('Beta');
    const r2 = rulesFor([{ match: { labelRegex: '#x' }, stripMatch: true }], f);
    expect(r2.label).toBe('Alpha');
    expect(r2.helpText).toBe('Beta #x');
  });

  it('stripMatch without stripMatch true changes nothing', () => {
    expect(rulesFor([{ match: { labelRegex: '^Key' }, order: 1 }]).label).toBe('Key Label');
  });

  it('stripping leaves an empty label: falls back to the key; a DPP to its name', () => {
    const r = rulesFor([{ match: { labelRegex: '^.*$' }, stripMatch: true }]);
    expect(r.label).toBe('K');
    const { resolved } = run([record([dpp('RunLabel')])], cfgFor(NEW, { rules: [{ match: { dppRegex: '.*' }, stripMatch: true }] }));
    expect(resolved[0].label).toBe('RunLabel');
  });

  it('stripMatch on dppRegex strips the shown DPP name; $1 gives the order', () => {
    const { resolved } = run([record([dpp('1_RunLabel'), dpp('Other')])], cfgFor(NEW, { rules: [{ match: { dppRegex: '^(\\d+)_' }, order: '$1', stripMatch: true }] }));
    expect(get(resolved, '1_RunLabel')).toMatchObject({ label: 'RunLabel', order: 1 });
    expect(get(resolved, 'Other').label).toBe('Other');
  });

  it('$1 in label takes the rule\'s own capture groups', () => {
    const f = [pp('c', 'K', { label: 'Acme: Region' })];
    expect(rulesFor([{ match: { labelRegex: '^(\\w+): (\\w+)$' }, label: '$2 for $1' }], f).label).toBe('Region for Acme');
  });

  it('a group number the regex does not have stays as written; no regex means no substitution', () => {
    const f = [pp('c', 'K', { label: 'Acme' })];
    expect(rulesFor([{ match: { labelRegex: '^(A)' }, label: 'x$1-$5' }], f).label).toBe('xA-$5');
    expect(rulesFor([{ match: {}, label: 'Cost $1' }], f).label).toBe('Cost $1');
  });

  it('order may be a number or a capture that parses to one', () => {
    expect(rulesFor([{ match: {}, order: 7 }]).order).toBe(7);
    expect(rulesFor([{ match: {}, order: '12' }]).order).toBe(12);
    const f = [pp('c', 'K', { label: '[2] R' })];
    expect(rulesFor([{ match: { labelRegex: '^\\[(\\d+)\\]' }, order: '$1' }], f).order).toBe(2);
  });

  it('a capture that is not a number: order ignored with a console warning', () => {
    const f = [pp('c', 'K', { label: '[x] R' })];
    const r = rulesFor([{ match: { labelRegex: '^\\[(\\w+)\\]' }, order: '$1' }], f);
    expect(r.order).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('an invalid order is ignored and keeps an earlier valid one', () => {
    const r = rulesFor([{ match: {}, order: 3 }, { match: {}, order: 'abc' }]);
    expect(r.order).toBe(3);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('an invalid regex skips the whole rule with a console warning', () => {
    const r = rulesFor([{ match: { labelRegex: '([' }, hidden: true }, { match: {}, placeholder: 'fine' }]);
    expect(r.hidden).toBe(false);
    expect(r.placeholder).toBe('fine');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('an unknown selector skips the whole rule with a console warning', () => {
    expect(rulesFor([{ match: { labelRegx: '^K' }, hidden: true }]).hidden).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('a rule without match is skipped with a warning', () => {
    expect(rulesFor([{ hidden: true }]).hidden).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('warns once per distinct problem, however many fields or resolves', () => {
    const f = [pp('c', 'A'), pp('c', 'B'), pp('c', 'C')];
    const cfg = cfgFor(NEW, { rules: [{ match: {}, colour: 'red' }] });
    run([record(f)], cfg);
    run([record(f)], cfg);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('hidden wins over read-only', () => {
    const r = rulesFor([{ match: {}, readOnly: true }, { match: {}, hidden: true }]);
    expect(r).toMatchObject({ hidden: true, readOnly: false });
    const r2 = rulesFor([{ match: {}, hidden: true }, { match: {}, readOnly: true }]);
    expect(r2).toMatchObject({ hidden: true, readOnly: false });
  });

  it('same key in two components: key matches both; component targets one', () => {
    const f = [pp('c1', 'Dup', { componentName: 'One' }), pp('c2', 'Dup', { componentName: 'Two' })];
    const both = run([record(f)], cfgFor(NEW, { rules: [{ match: { key: 'Dup' }, hidden: true }] })).resolved;
    expect(both.map((x) => x.hidden)).toEqual([true, true]);
    const one = run([record(f)], cfgFor(NEW, { rules: [{ match: { key: 'Dup', component: 'Two' }, hidden: true }] })).resolved;
    expect(one.map((x) => x.hidden)).toEqual([false, true]);
  });

  it('a DPP and a property with the same name: separate selectors, no clash', () => {
    const f = [pp('c', 'Same', { label: 'Same' }), dpp('Same')];
    const a = run([record(f)], cfgFor(NEW, { rules: [{ match: { key: 'Same' }, hidden: true }] })).resolved;
    expect(a.map((x) => x.hidden)).toEqual([true, false]);
    const b = run([record(f)], cfgFor(NEW, { rules: [{ match: { dpp: 'Same' }, hidden: true }] })).resolved;
    expect(b.map((x) => x.hidden)).toEqual([false, true]);
    const c = run([record(f)], cfgFor(NEW, { rules: [{ match: { label: 'Same' }, hidden: true }] })).resolved;
    expect(c.map((x) => x.hidden)).toEqual([true, false]);
  });

  it('case sensitivity: sensitive by default, /pattern/i for insensitive', () => {
    const f = [pp('c', 'K', { label: 'Debug mode' })];
    expect(rulesFor([{ match: { labelRegex: '^debug' }, hidden: true }], f).hidden).toBe(false);
    expect(rulesFor([{ match: { labelRegex: '/^debug/i' }, hidden: true }], f).hidden).toBe(true);
  });

  it('rules work without a uiVersion bump (old look)', () => {
    const r = rulesFor([{ match: { key: 'K' }, required: false }], [pp('c', 'K')], OLD);
    expect(r.required).toBe(false);
  });
});

describe('old config paths as aliases', () => {
  const base = (cfgExtra: any, rules?: any[], v = OLD) => {
    const cfg = cfgFor(v, rules ? { rules } : undefined, cfgExtra);
    return run([record([pp('combined', 'TenantName', { label: 'Tenant Name' }), pp('combined', 'Other')])], cfg).resolved;
  };
  const aliasCfg = {
    form: {
      'processPropForm-combined': {
        TenantName: {
          label: 'Tenant',
          placeholder: 'ACME',
          inputMode: 'text',
          wrapClass: 'w',
          labelClass: 'l',
          inputClass: 'i',
          helperClass: 'h',
          errorClass: 'e',
          attrs: { maxLength: 3 },
        },
      },
      connectorForm: { TenantName: { validation: '^[A-Z]{3}$' } },
    },
  };

  it('apply label, placeholder, inputMode, the five classes, attrs and the connectorForm validation', () => {
    const [t, o] = base(aliasCfg);
    expect(t).toMatchObject({ label: 'Tenant', placeholder: 'ACME', inputMode: 'text', validation: '^[A-Z]{3}$', attrs: { maxLength: 3 } });
    expect(t.classes).toEqual({ wrapClass: 'w', labelClass: 'l', inputClass: 'i', helperClass: 'h', errorClass: 'e' });
    expect(o.label).toBe('Other');
  });

  it('apply to every property field with that key, in any component', () => {
    const f = [pp('c1', 'TenantName', { componentName: 'A' }), pp('c2', 'TenantName', { componentName: 'B' })];
    const r = run([record(f)], cfgFor(NEW, undefined, aliasCfg)).resolved;
    expect(r.map((x) => x.label)).toEqual(['Tenant', 'Tenant']);
  });

  it('never apply to a DPP of the same name', () => {
    const r = run([record([dpp('TenantName')])], cfgFor(NEW, undefined, aliasCfg)).resolved[0];
    expect(r.label).toBe('TenantName');
    expect(r.validation).toBeUndefined();
  });

  it('a new rule overrides the alias for the same attribute; other aliases still apply', () => {
    const [t] = base(aliasCfg, [{ match: { key: 'TenantName' }, label: 'From rule' }]);
    expect(t.label).toBe('From rule');
    expect(t.placeholder).toBe('ACME');
    expect(t.validation).toBe('^[A-Z]{3}$');
  });


  it('the old processPropForm validation is only the HTML pattern, never the checked validation', () => {
    const cfg = { form: { 'processPropForm-combined': { TenantName: { validation: '^x$' } } } };
    const [t, o] = base(cfg);
    expect(t.pattern).toBe('^x$');
    expect(t.validation).toBeUndefined();
    expect(o.pattern).toBeUndefined();
    // Save and readiness never check it
    expect(validateField(t, { text: 'not x', useDefault: false, touched: true })).toBe('');
    // alongside the connectorForm regex both are carried separately
    const both = base({ form: { ...cfg.form, connectorForm: { TenantName: { validation: '^[A-Z]+$' } } } })[0];
    expect(both).toMatchObject({ pattern: '^x$', validation: '^[A-Z]+$' });
    // a rule's validation is the checked regex and does not touch the pattern
    const withRule = base(cfg, [{ match: { key: 'TenantName' }, validation: '^y$' }])[0];
    expect(withRule).toMatchObject({ pattern: '^x$', validation: '^y$' });
    // never for a DPP
    expect(run([record([dpp('TenantName')])], cfgFor(NEW, undefined, cfg)).resolved[0].pattern).toBeUndefined();
  });

  it('an invalid connectorForm regex is skipped with a warning, as today', () => {
    const [t] = base({ form: { connectorForm: { TenantName: { validation: '([' } } } });
    expect(t.validation).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
