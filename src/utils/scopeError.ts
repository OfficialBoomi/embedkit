/**
 * @file scopeError.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * @description
 * The server's refusal of a request that names an environment outside the session's environment list.
 * It is not a session problem: the session stays valid, so it is never shown as a session error.
 * Kept in its own small file so pure helpers (`mapErrors`) can use it without loading the HTTP client.
 */

/** Code of a request refused because it names an environment outside the session's environment scope. */
export const ENVIRONMENT_OUT_OF_SCOPE_CODE = 'ENVIRONMENT_OUT_OF_SCOPE';
/** Shown when the server's refusal carries no text of its own. */
export const ENVIRONMENT_OUT_OF_SCOPE_MESSAGE = 'This environment is not available in this session.';
