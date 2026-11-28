/**
 * `updateFromCombined` refreshes the map candidates after the update unless the caller says no map needs it
 * (`refreshMaps: false`, which a settings-only save passes). Partner code that passes no sixth argument keeps
 * today's behavior. The two services are replaced.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const updateEnvironmentExtensions = vi.hoisted(() => vi.fn());
const mapFunctionBrowse = vi.hoisted(() => vi.fn());

vi.mock('../../service/environmentExtensions.service', () => ({
  useEnvironmentExtensionsService: () => ({ updateEnvironmentExtensions }),
}));
vi.mock('../../service/mapExtensions.service', () => ({
  useMapExtensionsService: () => ({ mapFunctionBrowse }),
}));

import { useUpdateEnvironmentExtensions } from '../../hooks/environment-extensions/useUpdateEnvironmentExtensions';

/** Calls the function inside act, as a screen's click handler would. */
const call = async <T,>(fn: () => Promise<T>): Promise<T> => {
  let value: T | undefined;
  let failure: { error: unknown } | null = null;
  await act(async () => {
    try {
      value = await fn();
    } catch (error) {
      failure = { error };
    }
  });
  if (failure) throw (failure as { error: unknown }).error;
  return value as T;
};

const originals = [{ id: 'r1' }] as never[];
const edited = [{ id: 'r1' }] as never[];

beforeEach(() => {
  updateEnvironmentExtensions.mockReset().mockResolvedValue({ updatedExtensions: [] });
  mapFunctionBrowse.mockReset().mockResolvedValue({ failedCandidates: [], successCandidates: [] });
});

describe('updateFromCombined refreshMaps', () => {
  it('refreshes the maps when the option is not given', async () => {
    const { result } = renderHook(() => useUpdateEnvironmentExtensions());
    await call(() => result.current.updateFromCombined(originals, edited, 'env-1', 'ipi-1', false));
    expect(updateEnvironmentExtensions).toHaveBeenCalledTimes(1);
    expect(mapFunctionBrowse).toHaveBeenCalledTimes(1);
  });

  it('refreshes the maps when refreshMaps is true or the options are empty', async () => {
    const { result } = renderHook(() => useUpdateEnvironmentExtensions());
    await call(() => result.current.updateFromCombined(originals, edited, 'env-1', 'ipi-1', false, { refreshMaps: true }));
    await call(() => result.current.updateFromCombined(originals, edited, 'env-1', 'ipi-1', false, {}));
    expect(mapFunctionBrowse).toHaveBeenCalledTimes(2);
  });

  it('skips the map browse when refreshMaps is false, still updates, and returns the result', async () => {
    updateEnvironmentExtensions.mockResolvedValue({ updatedExtensions: ['x'] });
    const { result } = renderHook(() => useUpdateEnvironmentExtensions());
    const out = await call(() => result.current.updateFromCombined(originals, edited, 'env-1', 'ipi-1', true, { refreshMaps: false }));
    expect(updateEnvironmentExtensions).toHaveBeenCalledTimes(1);
    expect(mapFunctionBrowse).not.toHaveBeenCalled();
    expect(out).toEqual({ updatedExtensions: ['x'] });
  });

  it('a settings-only save works for a pack with no map runtime ("Atom attachment not found" is never hit)', async () => {
    mapFunctionBrowse.mockRejectedValue(new Error('Atom attachment not found'));
    const { result } = renderHook(() => useUpdateEnvironmentExtensions());
    await expect(
      call(() => result.current.updateFromCombined(originals, edited, 'env-1', 'ipi-1', false, { refreshMaps: false }))
    ).resolves.toBeDefined();
    await expect(call(() => result.current.updateFromCombined(originals, edited, 'env-1', 'ipi-1', false))).rejects.toThrow(
      'Atom attachment not found'
    );
  });

  it('does not run the map browse when the platform rejected the save, and returns the result unchanged', async () => {
    const rejected = { updated: 0, skipped: 0, failed: 1, failures: [{ error: 'Bad Request' }], updatedExtensions: {} };
    updateEnvironmentExtensions.mockResolvedValue(rejected);
    const { result } = renderHook(() => useUpdateEnvironmentExtensions());
    const out = await call(() => result.current.updateFromCombined(originals, edited, 'env-1', 'ipi-1', false));
    expect(out).toBe(rejected);
    expect(mapFunctionBrowse).not.toHaveBeenCalled();
    // a reply with failed 0 still runs it
    updateEnvironmentExtensions.mockResolvedValue({ updated: 1, skipped: 0, failed: 0, failures: [], updatedExtensions: {} });
    await call(() => result.current.updateFromCombined(originals, edited, 'env-1', 'ipi-1', false));
    expect(mapFunctionBrowse).toHaveBeenCalledTimes(1);
  });

  it('still rejects missing ids', async () => {
    const { result } = renderHook(() => useUpdateEnvironmentExtensions());
    await expect(call(() => result.current.updateFromCombined(originals, edited, '', 'ipi-1'))).rejects.toThrow('required');
  });
});
