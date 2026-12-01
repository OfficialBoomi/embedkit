/**
 * @file httpEnvironmentScope.test.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 */
import { describe, it, expect } from 'vitest';
import {
  ENVIRONMENT_OUT_OF_SCOPE_CODE,
  ENVIRONMENT_OUT_OF_SCOPE_MESSAGE,
  HttpError,
  readJsonOrThrow,
} from '../../service/http';
import { isSessionError } from '../../utils/sessionError';

const reply = (status: number, body: unknown) =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const caught = async (res: Response): Promise<HttpError> => {
  try {
    await readJsonOrThrow(res);
  } catch (e) {
    return e as HttpError;
  }
  throw new Error('expected a rejection');
};

describe('a request outside the session environment scope', () => {
  it('becomes an HttpError with the code and the server text', async () => {
    const e = await caught(reply(403, { error: 'This environment is not available in this session.', code: ENVIRONMENT_OUT_OF_SCOPE_CODE }));
    expect(e).toBeInstanceOf(HttpError);
    expect(e.status).toBe(403);
    expect(e.code).toBe(ENVIRONMENT_OUT_OF_SCOPE_CODE);
    expect(e.message).toBe('This environment is not available in this session.');
  });

  it('falls back to the built-in text when the server sends none', async () => {
    for (const body of [{ error: '', code: ENVIRONMENT_OUT_OF_SCOPE_CODE }, { code: ENVIRONMENT_OUT_OF_SCOPE_CODE }]) {
      const e = await caught(reply(403, body));
      expect(e.message).toBe(ENVIRONMENT_OUT_OF_SCOPE_MESSAGE);
      expect(e.code).toBe(ENVIRONMENT_OUT_OF_SCOPE_CODE);
    }
  });

  it('only a 403 carries the code; the same body on another status does not', async () => {
    const e = await caught(reply(502, { error: 'x', code: ENVIRONMENT_OUT_OF_SCOPE_CODE }));
    expect(e.code).toBeUndefined();
  });

  it('a non-JSON 403 keeps no code', async () => {
    const e = await caught(new Response('Forbidden', { status: 403 }));
    expect(e.code).toBeUndefined();
    expect(e.message).toBe('Forbidden');
  });

  it('the token rejection on a 401 is unchanged', async () => {
    const e = await caught(new Response('Invalid or expired token', { status: 401 }));
    expect(e.code).toBe('TOKEN_REJECTED');
    expect(isSessionError(e)).toBe(true);
  });

  it('is never treated as an ended session', async () => {
    const e = await caught(reply(403, { error: 'This environment is not available in this session.', code: ENVIRONMENT_OUT_OF_SCOPE_CODE }));
    expect(isSessionError(e)).toBe(false);
  });

  it('other 403s keep no code, as before', async () => {
    const e = await caught(reply(403, { error: 'Origin not allowed' }));
    expect(e.code).toBeUndefined();
    expect(e.message).toBe('Origin not allowed');
  });

  it('a success still returns the JSON', async () => {
    await expect(readJsonOrThrow(reply(200, { ok: true }))).resolves.toEqual({ ok: true });
  });
});
