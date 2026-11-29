/**
 * @file readiness.test.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { hasAllEnvExtValues } from '../../hooks/environment-extensions/environmentExtensionsService';
import { isFieldFilled, isReady, isReadyAsLoaded, missingRequired, validateAll, validateField } from '../../processProperties/readiness';
import { initialFormState } from '../../processProperties/state';
import { resetWarnings } from '../../processProperties/warn';
import { NEW, OLD, cfgFor, dpp, get, legacyRecord, pp, record, run } from './fixtures';

beforeEach(() => {
  resetWarnings();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

type V = { key: string; value?: string; secret?: boolean };

/** The same properties as an older server's record and as a newer server's record. */
function bothRecords(values: V[]) {
  const group = values.map((v) => ({
    key: v.key,
    ...(v.value !== undefined ? { value: v.value } : {}),
    ...(v.secret ? { usesEncryption: true, encryptedValueSet: true } : {}),
  }));
  const legacy = legacyRecord(group);
  const fresh = record(
    values.map((v) =>
      pp('combined', v.key, {
        componentName: 'Process Properties',
        ...(v.secret ? { dataType: 'PASSWORD', secretStored: true } : v.value ? { value: v.value } : {}),
      })
    ),
    { processProperties: legacy.processProperties }
  );
  return { legacy, fresh };
}

describe('readiness, old look equals today', () => {
  const cases: Array<[string, V[]]> = [
    ['all filled', [{ key: 'A', value: '1' }, { key: 'B', value: 'x' }]],
    ['one empty string', [{ key: 'A', value: '1' }, { key: 'B', value: '' }]],
    ['one missing value', [{ key: 'A', value: '1' }, { key: 'B' }]],
    ['whitespace only', [{ key: 'A', value: '   ' }]],
    ['stored secret and a value', [{ key: 'A', value: '1' }, { key: 'S', value: '[[HIDDEN]]', secret: true }]],
    ['one value', [{ key: 'A', value: '0' }]],
  ];
  for (const [name, values] of cases) {
    it(name, () => {
      const { legacy, fresh } = bothRecords(values);
      const today = hasAllEnvExtValues([legacy as any]);
      expect(isReadyAsLoaded(run([legacy], cfgFor(OLD)).resolved)).toBe(today);
      expect(isReadyAsLoaded(run([fresh], cfgFor(OLD)).resolved)).toBe(today);
    });
  }

  it('a record on its default with a value is ready; on its default with no value is not (old look)', () => {
    const ready = run([record([pp('c', 'A', { value: '5', useDefault: true })])], cfgFor(OLD)).resolved;
    expect(isReadyAsLoaded(ready)).toBe(true);
    const notReady = run([record([pp('c', 'A', { useDefault: true })])], cfgFor(OLD)).resolved;
    expect(isReadyAsLoaded(notReady)).toBe(false);
  });
});

describe('isReady', () => {
  it('new look: nothing required, so ready', () => {
    const { resolved } = run([record([pp('c', 'A'), dpp('D')])], cfgFor(NEW));
    expect(isReadyAsLoaded(resolved)).toBe(true);
  });

  it('a required field needs a value; a typed value fills it', () => {
    const { resolved } = run([record([pp('c', 'A')])], cfgFor(NEW, { rules: [{ match: { key: 'A' }, required: true }] }));
    const state = initialFormState(resolved);
    expect(isReady(resolved, state)).toBe(false);
    expect(missingRequired(resolved, state)).toEqual([{ uid: '0:pp:c:A', label: 'A', reason: 'required' }]);
    state['0:pp:c:A'] = { text: 'v', useDefault: false, touched: true };
    expect(isReady(resolved, state)).toBe(true);
    state['0:pp:c:A'] = { text: '  ', useDefault: false, touched: true };
    expect(isReady(resolved, state)).toBe(false);
  });

  it('a required field takes the record value; a required one on default with no value is not ready', () => {
    const rules = { rules: [{ match: {}, required: true }] };
    expect(isReadyAsLoaded(run([record([pp('c', 'A', { value: '5', useDefault: true })])], cfgFor(NEW, rules)).resolved)).toBe(true);
    expect(isReadyAsLoaded(run([record([pp('c', 'A', { useDefault: true })])], cfgFor(NEW, rules)).resolved)).toBe(false);
  });

  it('a stored secret counts as filled; typing also fills a secret that is not stored', () => {
    const rules = { rules: [{ match: {}, required: true }] };
    expect(isReadyAsLoaded(run([record([pp('c', 'S', { dataType: 'PASSWORD', secretStored: true })])], cfgFor(OLD, rules)).resolved)).toBe(true);
    const { resolved } = run([record([pp('c', 'S', { dataType: 'PASSWORD' })])], cfgFor(OLD));
    const state = initialFormState(resolved);
    expect(isReady(resolved, state)).toBe(false);
    state['0:pp:c:S'].text = 'new';
    expect(isReady(resolved, state)).toBe(true);
  });

  it('a field on its default counts as filled', () => {
    const { resolved } = run([record([pp('c', 'A')])], cfgFor(NEW));
    const f = resolved[0];
    expect(f.showUseDefault).toBe(true);
    expect(isFieldFilled(f, { text: '', useDefault: true, touched: false })).toBe(true);
    expect(isFieldFilled(f, { text: '', useDefault: false, touched: false })).toBe(false);
  });

  it('a DPP counts only when a rule requires it', () => {
    const none = run([record([dpp('D')])], cfgFor(NEW)).resolved;
    expect(isReadyAsLoaded(none)).toBe(true);
    const req = run([record([dpp('D')])], cfgFor(NEW, { rules: [{ match: { dpp: 'D' }, required: true }] })).resolved;
    expect(isReadyAsLoaded(req)).toBe(false);
    const filled = run([record([dpp('D', { value: 'x' })])], cfgFor(NEW, { rules: [{ match: { dpp: 'D' }, required: true }] })).resolved;
    expect(isReadyAsLoaded(filled)).toBe(true);
  });

  it('a hidden or read-only required field, empty, never blocks', () => {
    for (const attr of [{ hidden: true }, { readOnly: true }]) {
      const { resolved } = run([record([pp('c', 'A')])], cfgFor(OLD, { rules: [{ match: {}, ...attr }] }));
      expect(isReadyAsLoaded(resolved)).toBe(true);
    }
  });

  it('a DPP that is not shown never blocks, even when a rule requires it', () => {
    const { resolved } = run([record([dpp('D')])], cfgFor(OLD, { rules: [{ match: {}, required: true }] }));
    expect(isReadyAsLoaded(resolved)).toBe(true);
  });
});

describe('legacy group without an id', () => {
  it('never blocks readiness', () => {
    const rec = legacyRecord([{ key: 'A', value: '1' }]);
    rec.processProperties!.ProcessProperty!.push({ name: 'no id', ProcessPropertyValue: [{ key: 'Z', value: '' }] });
    expect(isReadyAsLoaded(run([rec], cfgFor(OLD)).resolved)).toBe(true);
  });
});

describe('spaces in a secret box', () => {
  it('are no value: a stored secret stays filled and unflagged, a required unstored one is missing', () => {
    const stored = get(run([record([pp('c', 'S', { dataType: 'PASSWORD', secretStored: true })])], cfgFor(NEW, { rules: [{ match: {}, required: true }] })).resolved, 'S');
    const spaces = { text: '   ', useDefault: false, touched: true };
    expect(isFieldFilled(stored, spaces)).toBe(true);
    expect(validateField(stored, spaces)).toBe('');
    const bare = get(run([record([pp('c', 'S', { dataType: 'PASSWORD' })])], cfgFor(NEW, { rules: [{ match: {}, required: true }] })).resolved, 'S');
    expect(isFieldFilled(bare, spaces)).toBe(false);
    expect(validateField(bare, spaces)).toBe('is required.');
  });
});

describe('validateField', () => {
  const field = (extra: any, v = OLD, rec = [pp('c', 'A')]) => get(run([record(rec)], cfgFor(v, { rules: [{ match: {}, ...extra }] })).resolved, 'A');

  it('says what today says: is required. and is invalid.', () => {
    const f = field({ validation: '^[0-9]+$' });
    expect(validateField(f, { text: '', useDefault: false, touched: true })).toBe('is required. is invalid.');
    expect(validateField(f, { text: 'ab', useDefault: false, touched: true })).toBe('is invalid.');
    expect(validateField(f, { text: '12', useDefault: false, touched: true })).toBe('');
  });

  it('tests the pattern on an empty optional field only when it is not empty', () => {
    const f = field({ required: false, validation: '^[0-9]+$' }, NEW);
    expect(validateField(f, { text: '', useDefault: false, touched: false })).toBe('');
    expect(validateField(f, { text: 'x', useDefault: false, touched: true })).toBe('is invalid.');
  });

  it('never flags hidden, read-only, on default, or an untouched stored secret', () => {
    expect(validateField(field({ hidden: true }), { text: '', useDefault: false, touched: false })).toBe('');
    expect(validateField(field({ readOnly: true }), { text: '', useDefault: false, touched: false })).toBe('');
    const opt = field({ validation: '^x$' }, NEW);
    expect(validateField(opt, { text: 'bad', useDefault: true, touched: true })).toBe('');
    const secret = get(run([record([pp('c', 'A', { dataType: 'PASSWORD', secretStored: true })])], cfgFor(OLD)).resolved, 'A');
    expect(validateField(secret, { text: '', useDefault: false, touched: false })).toBe('');
  });

  it('validateAll collects by uid', () => {
    const { resolved } = run([record([pp('c', 'A'), pp('c', 'B', { value: 'ok' })])], cfgFor(OLD));
    expect(validateAll(resolved, initialFormState(resolved))).toEqual({ '0:pp:c:A': 'is required.' });
  });
});

describe('validateField on blur', () => {
  const field = (extra: any = {}) => get(run([record([pp('c', 'A')])], cfgFor(OLD, { rules: [{ match: {}, validation: '^[0-9]+$', ...extra }] })).resolved, 'A');
  const empty = { text: '', useDefault: false, touched: true };

  it('shows only "is required." for an empty required field; Save shows both', () => {
    expect(validateField(field(), empty, { onBlur: true })).toBe('is required.');
    expect(validateField(field(), empty)).toBe('is required. is invalid.');
    expect(validateField(field(), empty, { onBlur: false })).toBe('is required. is invalid.');
  });

  it('a filled value is checked the same on blur and on Save', () => {
    const bad = { text: 'x', useDefault: false, touched: true };
    expect(validateField(field(), bad, { onBlur: true })).toBe('is invalid.');
    expect(validateField(field(), bad)).toBe('is invalid.');
    expect(validateField(field(), { text: '12', useDefault: false, touched: true }, { onBlur: true })).toBe('');
  });

  it('an empty optional field is fine on blur', () => {
    expect(validateField(field({ required: false }), empty, { onBlur: true })).toBe('');
  });
});

describe('old look: accessToken and clientSecret keys', () => {
  const cfgOld = { form: { connectorForm: { my_accessToken: { validation: '^x$' }, clientSecret_2: { validation: '^x$' }, Plain: { validation: '^x$' } } } };
  const recs = () => [record([pp('c', 'my_accessToken'), pp('c', 'clientSecret_2'), pp('c', 'Plain')])];
  const empty = { text: '', useDefault: false, touched: true };

  it('are not required and skip the connectorForm regex, on blur and on Save', () => {
    const { resolved } = run(recs(), cfgFor(OLD, undefined, cfgOld));
    for (const key of ['my_accessToken', 'clientSecret_2']) {
      const f = get(resolved, key);
      expect(f).toMatchObject({ required: false, visible: true });
      expect(f.validation).toBeUndefined();
      expect(validateField(f, empty)).toBe('');
      expect(validateField(f, empty, { onBlur: true })).toBe('');
      expect(validateField(f, { text: 'bad', useDefault: false, touched: true })).toBe('');
    }
    const plain = get(resolved, 'Plain');
    expect(plain).toMatchObject({ required: true, validation: '^x$' });
  });

  it('do not block readiness in the old look', () => {
    const { resolved } = run([record([pp('c', 'my_accessToken')])], cfgFor(OLD));
    expect(isReadyAsLoaded(resolved)).toBe(true);
  });

  it('are untouched in the new look: rules decide', () => {
    const { resolved } = run(recs(), cfgFor(NEW, { rules: [{ match: { key: 'my_accessToken' }, required: true }] }, cfgOld));
    expect(get(resolved, 'my_accessToken').required).toBe(true);
    expect(get(resolved, 'my_accessToken').validation).toBe('^x$');
    expect(get(resolved, 'clientSecret_2').validation).toBe('^x$');
  });

  it('a rule can still require one in the old look', () => {
    const { resolved } = run(recs(), cfgFor(OLD, { rules: [{ match: { key: 'my_accessToken' }, required: true }] }));
    expect(get(resolved, 'my_accessToken').required).toBe(true);
  });
});
