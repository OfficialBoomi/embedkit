/**
 * @file readiness.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 */
import { initialFormState } from './state';
import type { FieldState, FormState, MissingField, ResolvedField } from './types';

/**
 * True when the field has a usable value: a typed value, a stored secret left untouched, or the
 * Use default toggle on.
 */
export function isFieldFilled(f: ResolvedField, state: FieldState | undefined): boolean {
  if (f.showUseDefault && state?.useDefault === true) return true;
  const text = (state?.text ?? '').trim();
  if (text !== '') return true;
  if (f.input === 'secret' && f.field.secretStored === true) return true;
  return false;
}

/**
 * The visible, required fields that have no value. A hidden, read-only or not shown field is never
 * listed; a DPP is listed only when a rule requires it.
 */
export function missingRequired(fields: ResolvedField[], values: FormState): MissingField[] {
  const out: MissingField[] = [];
  for (const f of fields) {
    if (!f.visible || f.hidden || f.readOnly || !f.required) continue;
    if (!isFieldFilled(f, values[f.uid])) out.push({ uid: f.uid, label: f.label, reason: 'required' });
  }
  return out;
}

/**
 * Ready when every visible, required field has a value: a stored secret counts as filled, a field
 * on its default counts as filled, and DPPs count only when required. In the old look every process
 * property is required, so this gives the same answer as today's check of the loaded records.
 */
export function isReady(fields: ResolvedField[], values: FormState): boolean {
  return missingRequired(fields, values).length === 0;
}

/**
 * Readiness of the records as they were loaded (no form open): what the agent panel and the
 * "not configured" markers use.
 */
export function isReadyAsLoaded(fields: ResolvedField[], timeZone?: string): boolean {
  return isReady(fields, initialFormState(fields, timeZone));
}

/**
 * The error text of one field as the form shows it: 'is required.', 'is invalid.', both joined by a
 * space, or '' when fine. Same words as today. Hidden, read-only and not shown fields, a field on
 * its default and an untouched stored secret are never in error. With `onBlur` an empty required
 * field gets only 'is required.' (as the form shows on blur today); Save gets both messages. The pattern is tested on a
 * non-empty value, or on an empty one when the field is required.
 */
export function validateField(
  f: ResolvedField,
  state: FieldState | undefined,
  opts: { onBlur?: boolean } = {}
): string {
  if (!f.visible || f.hidden || f.readOnly) return '';
  if (f.showUseDefault && state?.useDefault === true) return '';
  const text = state?.text ?? '';
  const untouchedSecret = f.input === 'secret' && f.field.secretStored === true && text.trim() === '';
  if (untouchedSecret) return '';

  const messages: string[] = [];
  if (f.required && text.trim() === '') {
    messages.push('is required.');
    // On blur only the required message shows, as today; Save adds the pattern message too.
    if (opts.onBlur) return messages[0];
  }
  if (f.validation && (text !== '' || f.required)) {
    try {
      if (!new RegExp(f.validation).test(text)) messages.push('is invalid.');
    } catch {
      // The resolver only passes a pattern that compiles; nothing to do otherwise.
    }
  }
  return messages.join(' ');
}

/** Errors of every field that has one, by `uid`. Empty when the form can be saved. */
export function validateAll(fields: ResolvedField[], values: FormState): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fields) {
    const message = validateField(f, values[f.uid]);
    if (message) out[f.uid] = message;
  }
  return out;
}
