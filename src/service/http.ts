import { useMemo } from 'react';
import { usePlugin } from '../context/pluginContext';
import AuthManager from '../security/authManager';
import logger from '../logger.service';
import { getSessionMessage, isServerTokenRejection, noteSessionCode, TOKEN_REJECTED_CODE } from '../utils/sessionError';
import { ENVIRONMENT_OUT_OF_SCOPE_CODE, ENVIRONMENT_OUT_OF_SCOPE_MESSAGE } from '../utils/scopeError';

// The two constants now live in `utils/scopeError`; callers that import them from here keep working.
export { ENVIRONMENT_OUT_OF_SCOPE_CODE, ENVIRONMENT_OUT_OF_SCOPE_MESSAGE };

const auth = AuthManager.get();

export type HttpOptions = {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  params?: Record<string, string | number | boolean | null | undefined>;
};

/**
 * Error thrown for a failed request. `message` is the same text callers have always
 * received. `status` is the HTTP status, or 0 when no response was received at all
 * (network failure, blocked by CORS, connection dropped).
 */
export class HttpError extends Error {
  readonly status: number;
  readonly body: unknown;
  /**
   * Set for session errors (see `utils/sessionError`), for example `TOKEN_REJECTED`, and for
   * `ENVIRONMENT_OUT_OF_SCOPE` (a request outside the session's environment scope; the session stays valid).
   */
  readonly code?: string;

  constructor(message: string, status: number, body?: unknown, code?: string) {
    super(message);
    Object.setPrototypeOf(this, HttpError.prototype);
    this.status = status;
    this.body = body;
    if (code) this.code = code;
  }
}

export type HttpClient = {
  get:  <T = unknown>(path: string, opts?: HttpOptions) => Promise<T>;
  post: <T = unknown>(path: string, body?: unknown, opts?: HttpOptions) => Promise<T>;
  put:  <T = unknown>(path: string, body?: unknown, opts?: HttpOptions) => Promise<T>;
  del:  <T = unknown>(path: string, opts?: HttpOptions) => Promise<T>;
};

/** Reads a response: its JSON on success, otherwise an `HttpError` carrying the status, body and any known code. */
export async function readJsonOrThrow(res: Response) {
  const txt = await res.text().catch(() => '');
  if (!res.ok) {
    let msg = txt || `HTTP ${res.status}`;
    let body: unknown = txt;
    try {
      const data = JSON.parse(txt);
      body = data;
      if (typeof data?.error === 'string') {
        msg = data.error;
      }
      if (Array.isArray(data?.issues) && data.issues.length > 0) {
        const issueMsg = data.issues.map((i: any) => i.message).filter(Boolean).join('; ');
        if (issueMsg) msg = issueMsg;
      }
    } catch {} // not JSON: use the raw text as-is
    // The server's own "Invalid or expired token" text becomes the shared session message;
    // the original text stays in `body`.
    if (isServerTokenRejection(res.status, msg)) {
      noteSessionCode(TOKEN_REJECTED_CODE);
      throw new HttpError(getSessionMessage(), res.status, body, TOKEN_REJECTED_CODE);
    }
    // The server refused a request outside the session's environment scope. Not a session problem: the
    // session stays valid, so this never starts the session-ended flow. Screens that sort errors by status
    // (Map Fields, `utils/mapErrors`) check the same code, so they do not show it as a session error either.
    if (res.status === 403 && (body as { code?: unknown } | null)?.code === ENVIRONMENT_OUT_OF_SCOPE_CODE) {
      const text = (body as { error?: unknown }).error;
      const message = typeof text === 'string' && text.trim() ? text.trim() : ENVIRONMENT_OUT_OF_SCOPE_MESSAGE;
      throw new HttpError(message, res.status, body, ENVIRONMENT_OUT_OF_SCOPE_CODE);
    }
    // `body.code` carries server codes such as MAP_DEFAULTS_PENDING.
    throw new HttpError(msg, res.status, body);
  }
  try { return txt ? JSON.parse(txt) : null; }
  catch { throw new Error('Malformed JSON'); }
}

export function useHttp(): HttpClient {
  const { serverApi } = usePlugin();

  /**
   * Sends a request and turns a fetch network failure into an HttpError with status 0.
   * Aborts and every other error pass through unchanged.
   */
  async function send(call: () => Promise<Response>): Promise<Response> {
    try {
      return await call();
    } catch (e) {
      if (e instanceof TypeError) throw new HttpError(e.message, 0);
      throw e;
    }
  }

  function buildUrl(
    path: string,
    params?: Record<string, string | number | boolean | null | undefined>
  ) {
    const u = new URL(path, 'http://x');
    const merged = new URLSearchParams(u.search);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v === undefined || v === null) continue;
        merged.set(k, String(v));
      }
    }
    const q = merged.toString();
    const final = `${u.pathname}${q ? `?${q}` : ''}`;
    logger.debug(`[useHttp.buildUrl] ${path} +`, params, '→', final);
    return final;
  }

  async function ensureAuth() {
    await AuthManager.get().ensureReady();
  }

  return useMemo(
    () => ({
      get: async <T>(path: string, opts?: HttpOptions) => {
        await ensureAuth();
        return readJsonOrThrow(
          await send(() => serverApi.get(buildUrl(path, opts?.params), {
            signal: opts?.signal,
            headers: opts?.headers,
          }))
        );
      },

      post: async <T>(path: string, body?: unknown, opts?: HttpOptions) => {
        await ensureAuth();
        return readJsonOrThrow(
          await send(() => serverApi.post(buildUrl(path, opts?.params), body, {
            signal: opts?.signal,
            headers: opts?.headers,
          }))
        );
      },

      put: async <T>(path: string, body?: unknown, opts?: HttpOptions) => {
        await ensureAuth();
        return readJsonOrThrow(
          await send(() => serverApi.put(buildUrl(path, opts?.params), body, {
            signal: opts?.signal,
            headers: opts?.headers,
          }))
        );
      },

      del: async <T>(path: string, opts?: HttpOptions) => {
        await ensureAuth();
        return readJsonOrThrow(
          await send(() => serverApi.del(buildUrl(path, opts?.params), {
            signal: opts?.signal,
            headers: opts?.headers,
          }))
        );
      },
    }),
    [serverApi]
  );
}
