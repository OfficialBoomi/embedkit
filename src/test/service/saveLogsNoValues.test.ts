/**
 * The save and the map browse calls log counts only: the records they carry hold typed secrets (a process
 * property edit, a connection credential), which must never reach a log. The HTTP client and the logger are replaced.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn() }));
const log = vi.hoisted(() => ({ log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() }));

vi.mock('../../service/http', () => ({ useHttp: () => http }));
vi.mock('../../logger.service', () => ({ default: log }));

import { useEnvironmentExtensionsService } from '../../service/environmentExtensions.service';
import { useMapExtensionsService } from '../../service/mapExtensions.service';

const SECRET = 'typed-secret-value-123';
const record = {
  id: 'r1',
  environmentId: 'env-1',
  extensionGroupId: 'g1',
  connections: { connection: [{ id: 'conn-1', field: [{ id: 'password', value: SECRET }] }] },
  processProperties: { ProcessProperty: [{ id: 'combined', ProcessPropertyValue: [{ key: 'ApiKey', value: SECRET }] }] },
  fields: [
    { id: 'pp:comp:ApiKey', kind: 'processProperty', key: 'ApiKey', edit: { value: SECRET }, processIds: ['p1'] },
    { id: 'pp:comp:Region', kind: 'processProperty', key: 'Region', processIds: ['p1'] },
  ],
};

const logged = () => JSON.stringify(log.debug.mock.calls);

beforeEach(() => {
  http.post.mockReset().mockResolvedValue({});
  log.debug.mockReset();
});

describe('save and map browse logs', () => {
  it('the save logs counts and no value, key or name', async () => {
    await useEnvironmentExtensionsService().updateEnvironmentExtensions({
      originals: [record as never, record as never],
      combinedEdited: [record as never],
    });
    expect(log.debug).toHaveBeenCalledTimes(1);
    expect(log.debug.mock.calls[0][1]).toEqual({ originals: 2, combinedEdited: 1, fieldsWithEdit: 1 });
    expect(logged()).not.toContain(SECRET);
    expect(logged()).not.toContain('ApiKey');
    expect(logged()).not.toContain('conn-1');
    // the request itself still carries everything
    expect(JSON.stringify(http.post.mock.calls[0][1])).toContain(SECRET);
  });

  it('the map browse logs counts and no value, key or name', async () => {
    await useMapExtensionsService().mapFunctionBrowse({
      originals: [record as never],
      updated: [record as never, record as never],
      integrationPackInstanceId: 'ipi-1',
      environmentId: 'env-1',
      isSingleInstall: false,
    });
    expect(log.debug.mock.calls[0][1]).toEqual({ originals: 1, updated: 2, isSingleInstall: false });
    expect(logged()).not.toContain(SECRET);
    expect(logged()).not.toContain('ApiKey');
    expect(logged()).not.toContain('conn-1');
    expect(JSON.stringify(http.post.mock.calls[0][1])).toContain(SECRET);
  });
});
