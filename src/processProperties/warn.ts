/**
 * @file warn.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Console warnings for configuration problems, once per distinct problem.
 */

const warned = new Set<string>();

/** Warns on the console once per distinct message. */
export function warnOnce(message: string): void {
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(`[EmbedKit] processProperties: ${message}`);
}

/** Forgets the warnings already given (for tests). */
export function resetWarnings(): void {
  warned.clear();
}
