/**
 * @file options.test.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 */
import { describe, it, expect } from 'vitest';
import { resolveOptions } from '../../processProperties/options';
import { UI_VERSIONS } from '../../utils/ui-version';
import { COMPONENT_KEY, NEW, OLD, cfgFor } from './fixtures';

describe('resolveOptions', () => {
  it('uses 1.10.0 as the settings release', () => {
    expect(UI_VERSIONS.SETTINGS).toBe('1.10.0');
  });

  it('gives the old look defaults without uiVersion or below 1.10.0', () => {
    for (const cfg of [{}, cfgFor(undefined), cfgFor(OLD)]) {
      const o = resolveOptions(cfg, COMPONENT_KEY);
      expect(o).toMatchObject({
        newLook: false,
        helpText: 'none',
        showDynamic: false,
        showSingleInstallDynamic: false,
        showSource: false,
        groups: {},
      });
      expect(o.title).toBeUndefined();
    }
  });

  it('gives the new look defaults at 1.10.0 and later', () => {
    for (const v of [NEW, '1.11.0', '2.0.0']) {
      expect(resolveOptions(cfgFor(v), COMPONENT_KEY)).toMatchObject({
        newLook: true,
        helpText: 'below',
        showDynamic: true,
        showSingleInstallDynamic: false,
        showSource: false,
      });
    }
  });

  it('lets an explicit option win in both looks', () => {
    const asNew = resolveOptions(cfgFor(NEW, { helpText: 'popover', showDynamic: false, showSingleInstallDynamic: true, showSource: true }), COMPONENT_KEY);
    expect(asNew).toMatchObject({ newLook: true, helpText: 'popover', showDynamic: false, showSingleInstallDynamic: true, showSource: true });
    const asOld = resolveOptions(cfgFor(OLD, { helpText: 'below', showDynamic: true }), COMPONENT_KEY);
    expect(asOld).toMatchObject({ newLook: false, helpText: 'below', showDynamic: true });
    expect(resolveOptions(cfgFor(OLD, { helpText: 'none' }), COMPONENT_KEY).helpText).toBe('none');
    expect(resolveOptions(cfgFor(NEW, { helpText: 'none' }), COMPONENT_KEY).helpText).toBe('none');
  });

  it('passes title and groups through', () => {
    const o = resolveOptions(cfgFor(OLD, { title: 'Settings', groups: { 'Order Entry': { title: 'Entry Fields' } } }), COMPONENT_KEY);
    expect(o.title).toBe('Settings');
    expect(o.groups).toEqual({ 'Order Entry': { title: 'Entry Fields' } });
  });

  it('ignores an unusable helpText value and falls back to the default', () => {
    expect(resolveOptions(cfgFor(NEW, { helpText: 'sideways' }), COMPONENT_KEY).helpText).toBe('below');
  });
});
