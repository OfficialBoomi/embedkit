/**
 * @file state.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * The per-field form state: what a field shows when the form opens, and how a typed
 * text becomes the value sent to the server.
 */
import { localDayToStoredDate, storedDateToLocalDay } from './dates';
import type { FieldState, FormState, ResolvedField } from './types';

/** A secret is shown empty: the stored value is never put in the box. */
const isSecretInput = (f: ResolvedField): boolean => f.input === 'secret';

/**
 * Whether the Use default toggle starts on. Only for a field that has the toggle: on when the
 * record says `useDefault: true`, or says nothing and carries no value (a fresh install).
 */
export function initialUseDefault(f: ResolvedField): boolean {
  if (!f.showUseDefault) return false;
  const { useDefault, value, secretStored } = f.field;
  if (useDefault !== undefined) return useDefault === true;
  return !(typeof value === 'string' && value !== '') && secretStored !== true;
}

/** The text a field shows when the form opens. A date shows its local day; a secret shows nothing. */
export function initialText(f: ResolvedField, timeZone?: string): string {
  if (isSecretInput(f)) return '';
  const value = f.field.value ?? '';
  return f.input === 'date' ? storedDateToLocalDay(value, timeZone) : value;
}

/** The state of one field when the form opens (what "unchanged" means). */
export function initialFieldState(f: ResolvedField, timeZone?: string): FieldState {
  return { text: initialText(f, timeZone), useDefault: initialUseDefault(f), touched: false };
}

/** The state of every field when the form opens, by `uid`. */
export function initialFormState(fields: ResolvedField[], timeZone?: string): FormState {
  const out: FormState = {};
  for (const f of fields) out[f.uid] = initialFieldState(f, timeZone);
  return out;
}

/**
 * The value to send for a typed text: a date becomes its local midnight in UTC
 * (`YYYY-MM-DDTHH:MM:SSZ`), a checkbox stays 'true' or 'false', everything else is sent as typed.
 */
export function toWireValue(f: ResolvedField, text: string, timeZone?: string): string {
  if (f.input === 'date') return localDayToStoredDate(text, timeZone);
  return text;
}
