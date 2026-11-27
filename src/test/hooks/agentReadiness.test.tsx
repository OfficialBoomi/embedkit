/**
 * "Configured" for an agent (and any pack): connections as before; process properties and dynamic process
 * properties through the settings core, with the panel's config and component key. Hidden and read-only fields
 * never make an agent "not configured"; a dynamic property counts only when a rule requires it; with no rules in
 * the previous look the answer is today's.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { hasAllEnvExtValues } from '../../hooks/environment-extensions/environmentExtensionsService';
import { resetWarnings } from '../../processProperties/warn';
import { COMPONENT_KEY, NEW, OLD, cfgFor, dpp, legacyRecord, pp, record } from '../processProperties/fixtures';

const fetchExtensions = vi.hoisted(() => vi.fn());
const plugin = vi.hoisted(() => ({ boomiConfig: {} as Record<string, unknown> }));

vi.mock('../../context/pluginContext', () => ({ usePlugin: () => ({ boomiConfig: plugin.boomiConfig }) }));
vi.mock('../../service/environmentExtensions.service', () => ({
  useEnvironmentExtensionsService: () => ({ fetchEnvironmentExtensions: fetchExtensions }),
}));

import { useAgentReady } from '../../hooks/agent/useAgentReady';

beforeEach(() => {
  resetWarnings();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  fetchExtensions.mockReset();
});

const settings = (boomiConfig: unknown, packName?: string) => ({ settings: { boomiConfig, componentKey: COMPONENT_KEY, packName } });
const req = (match: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ rules: [{ match, required: true, ...extra }] });

describe('hasAllEnvExtValues with the settings core', () => {
  it('previous look, no rules: every process property needs a value, as today', () => {
    const empty = legacyRecord([{ key: 'A', value: '1' }, { key: 'B' }]);
    const full = legacyRecord([{ key: 'A', value: '1' }, { key: 'B', value: 'x' }]);
    expect(hasAllEnvExtValues([empty as never])).toBe(false);
    expect(hasAllEnvExtValues([full as never])).toBe(true);
    expect(hasAllEnvExtValues([empty as never], settings(cfgFor(OLD)))).toBe(false);
    expect(hasAllEnvExtValues([full as never], settings(cfgFor(OLD)))).toBe(true);
    const fresh = record([pp('c', 'A', { value: '1' }), pp('c', 'B')]);
    expect(hasAllEnvExtValues([fresh as never], settings(cfgFor(OLD)))).toBe(false);
  });

  it('new look: nothing is required unless a rule says so', () => {
    const r = record([pp('c', 'A'), pp('c', 'B', { value: '1' }), dpp('DPP_X')]);
    expect(hasAllEnvExtValues([r as never], settings(cfgFor(NEW)))).toBe(true);
    expect(hasAllEnvExtValues([r as never], settings(cfgFor(NEW, req({ key: 'A' }))))).toBe(false);
    expect(hasAllEnvExtValues([r as never], settings(cfgFor(NEW, req({ key: 'B' }))))).toBe(true);
    expect(hasAllEnvExtValues([r as never], settings(cfgFor(NEW, req({}))))).toBe(false);
  });

  it('a dynamic property counts only when required, and only when shown', () => {
    const r = record([pp('c', 'A', { value: '1' }), dpp('DPP_X')]);
    expect(hasAllEnvExtValues([r as never], settings(cfgFor(NEW)))).toBe(true);
    expect(hasAllEnvExtValues([r as never], settings(cfgFor(NEW, req({ dpp: 'DPP_X' }))))).toBe(false);
    const filled = record([pp('c', 'A', { value: '1' }), dpp('DPP_X', { value: 'v' })]);
    expect(hasAllEnvExtValues([filled as never], settings(cfgFor(NEW, req({ dpp: 'DPP_X' }))))).toBe(true);
    // previous look: dynamic properties are not shown, so a rule on one cannot block
    expect(hasAllEnvExtValues([r as never], settings(cfgFor(OLD, req({ dpp: 'DPP_X' }))))).toBe(true);
    // ...unless the option shows them
    expect(hasAllEnvExtValues([r as never], settings(cfgFor(OLD, { ...req({ dpp: 'DPP_X' }), showDynamic: true })))).toBe(false);
  });

  it('a hidden or read-only field never makes it not configured, even when required and empty', () => {
    const r = record([pp('c', 'A'), pp('c', 'B', { value: '1' })]);
    const hidden = cfgFor(NEW, { rules: [{ match: { key: 'A' }, required: true, hidden: true }] });
    const readOnly = cfgFor(NEW, { rules: [{ match: { key: 'A' }, required: true, readOnly: true }] });
    expect(hasAllEnvExtValues([r as never], settings(hidden))).toBe(true);
    expect(hasAllEnvExtValues([r as never], settings(readOnly))).toBe(true);
    // old look: a field hidden by a rule is not required either
    const oldHidden = cfgFor(OLD, { rules: [{ match: { key: 'A' }, hidden: true }] });
    expect(hasAllEnvExtValues([r as never], settings(oldHidden))).toBe(true);
  });

  it('a stored secret and a field on its default count as filled when required', () => {
    const r = record([pp('c', 'S', { dataType: 'PASSWORD', secretStored: true }), pp('c', 'A', { useDefault: true })]);
    expect(hasAllEnvExtValues([r as never], settings(cfgFor(NEW, req({}))))).toBe(false);
    const r2 = record([pp('c', 'S', { dataType: 'PASSWORD', secretStored: true })]);
    expect(hasAllEnvExtValues([r2 as never], settings(cfgFor(NEW, req({}))))).toBe(true);
  });

  it('the pack name reaches the pack selector', () => {
    const r = record([pp('c', 'A')]);
    const cfg = cfgFor(NEW, req({ pack: 'Pack One', key: 'A' }));
    expect(hasAllEnvExtValues([r as never], settings(cfg, 'Pack One'))).toBe(false);
    expect(hasAllEnvExtValues([r as never], settings(cfg, 'Pack Two'))).toBe(true);
  });

  it('connections are checked as before', () => {
    const r = record([pp('c', 'A', { value: '1' })], {
      connections: { connection: [{ id: 'conn-1', field: [{ id: 'host', value: '' }] }] } as never,
    });
    expect(hasAllEnvExtValues([r as never], settings(cfgFor(NEW)))).toBe(false);
    const ok = record([pp('c', 'A')], {
      connections: { connection: [{ id: 'conn-1', field: [{ id: 'host', value: 'h' }] }] } as never,
    });
    expect(hasAllEnvExtValues([ok as never], settings(cfgFor(NEW)))).toBe(true);
  });

  it('an older server (no fields) keeps the previous look even when the new one was asked for', () => {
    const r = legacyRecord([{ key: 'A', value: '1' }, { key: 'B' }]);
    expect(hasAllEnvExtValues([r as never], settings(cfgFor(NEW)))).toBe(false);
  });

  it('with no records it is true', () => {
    expect(hasAllEnvExtValues([], settings(cfgFor(NEW)))).toBe(true);
    expect(hasAllEnvExtValues(null)).toBe(true);
  });
});

describe('useAgentReady', () => {
  const ready = async (combined: unknown[], config: Record<string, unknown>, opts: Record<string, unknown> = {}) => {
    plugin.boomiConfig = config;
    fetchExtensions.mockResolvedValue({ result: [{ id: 'raw' }], combined });
    const { result } = renderHook(() => useAgentReady('ipi-1', 'env-1', false, { componentKey: COMPONENT_KEY, ...opts }));
    await act(async () => {
      await result.current.fetchStatus();
    });
    return result.current.configured;
  };

  it('is configured in the new look with nothing required', async () => {
    expect(await ready([record([pp('c', 'A'), dpp('D')])], cfgFor(NEW))).toBe(true);
  });

  it('is not configured while a required field has no value', async () => {
    expect(await ready([record([pp('c', 'A')])], cfgFor(NEW, req({ key: 'A' })))).toBe(false);
  });

  it('is not configured while a required dynamic property is empty, and is once it has a value', async () => {
    expect(await ready([record([dpp('D')])], cfgFor(NEW, req({ dpp: 'D' })))).toBe(false);
    expect(await ready([record([dpp('D', { value: 'v' })])], cfgFor(NEW, req({ dpp: 'D' })))).toBe(true);
  });

  it('ignores hidden and read-only fields', async () => {
    const cfg = cfgFor(NEW, { rules: [{ match: { key: 'A' }, required: true, hidden: true }, { match: { key: 'B' }, required: true, readOnly: true }] });
    expect(await ready([record([pp('c', 'A'), pp('c', 'B')])], cfg)).toBe(true);
  });

  it('keeps today\'s answer in the previous look with no rules', async () => {
    expect(await ready([legacyRecord([{ key: 'A', value: '1' }, { key: 'B' }])], cfgFor(OLD))).toBe(false);
    expect(await ready([legacyRecord([{ key: 'A', value: '1' }])], cfgFor(OLD))).toBe(true);
  });

  it('uses the component key it is given: another key stays in the previous look', async () => {
    const r = record([pp('c', 'A')]);
    expect(await ready([r], cfgFor(NEW), { componentKey: 'someOtherKey' })).toBe(false);
  });

  it('is not configured when there are no records', async () => {
    plugin.boomiConfig = cfgFor(NEW);
    fetchExtensions.mockResolvedValue({ result: [], combined: [] });
    const { result } = renderHook(() => useAgentReady('ipi-1', 'env-1', false, { componentKey: COMPONENT_KEY }));
    await act(async () => {
      await result.current.fetchStatus();
    });
    expect(result.current.configured).toBe(false);
  });

  it('gives the pack name to the pack selector', async () => {
    const cfg = cfgFor(NEW, req({ pack: 'Pack One', key: 'A' }));
    expect(await ready([record([pp('c', 'A')])], cfg, { packName: 'Pack One' })).toBe(false);
    expect(await ready([record([pp('c', 'A')])], cfg, { packName: 'Other' })).toBe(true);
  });
});
