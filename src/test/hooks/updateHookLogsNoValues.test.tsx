/**
 * The update hook logs counts only. The platform's reply and the map browse results can repeat a newly typed
 * secret, so no log call (debug, warn or error) may contain a value, a key, a name or a session id. The two services
 * and the logger are replaced.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const updateEnvironmentExtensions = vi.hoisted(() => vi.fn());
const mapFunctionBrowse = vi.hoisted(() => vi.fn());
const log = vi.hoisted(() => ({ log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }));

vi.mock('../../logger.service', () => ({ default: log }));
vi.mock('../../service/environmentExtensions.service', () => ({
  useEnvironmentExtensionsService: () => ({ updateEnvironmentExtensions }),
}));
vi.mock('../../service/mapExtensions.service', () => ({
  useMapExtensionsService: () => ({ mapFunctionBrowse }),
}));
vi.mock('../../utils/browseSessionStore', () => ({
  TTL_MS: 1000,
  BrowseSessionStore: { upsert: vi.fn() },
}));

import { useUpdateEnvironmentExtensions } from '../../hooks/environment-extensions/useUpdateEnvironmentExtensions';

const SECRET = 'typed-secret-value-123';
const SESSION = 'session-token-abc';
const record = {
  id: 'r1',
  environmentId: 'env-1',
  connections: { connection: [{ id: 'conn-1', field: [{ id: 'password', value: SECRET }] }] },
  processProperties: { ProcessProperty: [{ id: 'combined', ProcessPropertyValue: [{ key: 'ApiKey', value: SECRET }] }] },
};
const candidate = { containerId: 'cont-1', connectionId: 'conn-1', connectionName: 'My Connection', paramName: 'ApiKey', sessionId: SESSION, mapId: 'm1' };

const everything = () => JSON.stringify([log.debug.mock.calls, log.warn.mock.calls, log.error.mock.calls]);
const expectClean = () => {
  const text = everything();
  for (const bad of [SECRET, SESSION, 'ApiKey', 'conn-1', 'My Connection']) expect(text).not.toContain(bad);
};

const run = async () => {
  const { result } = renderHook(() => useUpdateEnvironmentExtensions());
  let failure: unknown;
  await act(async () => {
    try {
      await result.current.updateFromCombined([record as never], [record as never], 'env-1', 'ipi-1', false);
    } catch (e) {
      failure = e;
    }
  });
  return failure;
};

beforeEach(() => {
  for (const m of [log.debug, log.warn, log.error]) m.mockReset();
  updateEnvironmentExtensions.mockReset().mockResolvedValue({
    updated: 1,
    skipped: 0,
    failed: 0,
    failures: [],
    updatedExtensions: record,
  });
});

describe('updateFromCombined logs', () => {
  it('logs the update reply as counts, and never the updated records', async () => {
    mapFunctionBrowse.mockReset().mockResolvedValue({ failedCandidates: [], successCandidates: [] });
    expect(await run()).toBeUndefined();
    expect(log.debug).toHaveBeenCalledWith('Batch update completed:', { updated: 1, skipped: 0, failed: 0 });
    expectClean();
  });

  it('logs successful map browse results as counts, with no candidate, session or name', async () => {
    mapFunctionBrowse.mockReset().mockResolvedValue({ failedCandidates: [], successCandidates: [candidate] });
    expect(await run()).toBeUndefined();
    expect(log.debug).toHaveBeenCalledWith('Map function browse completed:', { failedCandidates: 0, successCandidates: 1 });
    expectClean();
  });

  it('logs failed map browse candidates as a count', async () => {
    mapFunctionBrowse.mockReset().mockResolvedValue({ failedCandidates: [candidate], successCandidates: [candidate] });
    expect(await run()).toBeInstanceOf(Error);
    expect(log.warn).toHaveBeenCalledWith('Some Dynamic Browsing candidates failed to authenticate:', { count: 1 });
    expectClean();
  });
});
