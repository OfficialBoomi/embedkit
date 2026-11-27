/**
 * @file legacyServer.test.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Records from an older server always get the old look, whatever uiVersion asked for.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { buildFields } from '../../processProperties/fieldModel';
import { forceLegacyLook, resolveOptions } from '../../processProperties/options';
import { resolveFields, resolveSettings } from '../../processProperties/resolver';
import { resetWarnings } from '../../processProperties/warn';
import { COMPONENT_KEY, NEW, OLD, cfgFor, dpp, legacyRecord, pp, record } from './fixtures';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

const legacy = () =>
  legacyRecord([
    { key: 'A', value: '1', dataType: 'NUMBER', allowedValues: [{ value: 'x' }] },
    { key: 'D', value: '', dataType: 'DATE' },
  ]);

function expectOldLook(result: ReturnType<typeof resolveSettings>['result']) {
  expect(result.options.newLook).toBe(false);
  for (const f of result.fields) {
    expect(f.input).toBe('text');
    expect(f.showUseDefault).toBe(false);
    expect(f.required).toBe(true);
    expect(f.helpTextMode).toBe('none');
  }
  expect(result.records[0].cards.map((c) => c.kind)).toEqual(['properties']);
}

describe('older server', () => {
  it('resolveSettings keeps the old look with one warning when the new look was asked for', () => {
    const { result, built, options } = resolveSettings([legacy()], cfgFor(NEW), COMPONENT_KEY);
    expect(built.legacyServer).toBe(true);
    expect(options).toMatchObject({ newLook: false, legacyServer: true });
    expectOldLook(result);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('older server');
  });

  it('no warning when the old look was what the config asked for', () => {
    expectOldLook(resolveSettings([legacy()], cfgFor(OLD), COMPONENT_KEY).result);
    expectOldLook(resolveSettings([legacy()], {}, COMPONENT_KEY).result);
    expect(warn).not.toHaveBeenCalled();
  });

  it('resolveOptions with legacyServer gives the old defaults, explicit options still win', () => {
    expect(resolveOptions(cfgFor(NEW), COMPONENT_KEY, { legacyServer: true })).toMatchObject({ newLook: false, helpText: 'none', showDynamic: false });
    expect(resolveOptions(cfgFor(NEW, { helpText: 'below', showDynamic: true }), COMPONENT_KEY, { legacyServer: true })).toMatchObject({
      newLook: false,
      helpText: 'below',
      showDynamic: true,
    });
  });

  it('resolveFields is a safety net: fields from an older server force the old look even when the caller forgot', () => {
    const cfg = cfgFor(NEW);
    const built = buildFields([legacy()]);
    const forgot = resolveOptions(cfg, COMPONENT_KEY); // new look, no legacyServer flag
    expect(forgot.newLook).toBe(true);
    const result = resolveFields(built.fields, { config: cfg, options: forgot });
    expectOldLook(result);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('the safety net keeps explicit options and does not warn again', () => {
    const cfg = cfgFor(NEW, { helpText: 'popover', showDynamic: true });
    const built = buildFields([legacy()]);
    const result = resolveFields(built.fields, { config: cfg, options: resolveOptions(cfg, COMPONENT_KEY) });
    expect(result.options).toMatchObject({ newLook: false, helpText: 'popover', showDynamic: true });
    resolveFields(built.fields, { config: cfg, options: resolveOptions(cfg, COMPONENT_KEY) });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('one older record among newer ones puts every record in the old look', () => {
    const { result } = resolveSettings([record([pp('c', 'A', { dataType: 'BOOLEAN' }), dpp('D')]), legacy()], cfgFor(NEW), COMPONENT_KEY);
    expect(result.options.newLook).toBe(false);
    expect(result.fields.every((f) => f.input === 'text' && !f.showUseDefault)).toBe(true);
    expect(result.fields.find((f) => f.kind === 'dynamicProcessProperty')!.visible).toBe(false);
  });

  it('newer records are unaffected', () => {
    const { result, options } = resolveSettings([record([pp('c', 'A', { dataType: 'BOOLEAN' })])], cfgFor(NEW), COMPONENT_KEY);
    expect(options.newLook).toBe(true);
    expect(result.fields[0].input).toBe('checkbox');
    expect(warn).not.toHaveBeenCalled();
  });

  it('forceLegacyLook leaves old-look options alone', () => {
    const o = resolveOptions(cfgFor(OLD), COMPONENT_KEY);
    expect(forceLegacyLook(o, cfgFor(OLD))).toMatchObject({ newLook: false, legacyServer: true });
    expect(warn).not.toHaveBeenCalled();
  });
});
