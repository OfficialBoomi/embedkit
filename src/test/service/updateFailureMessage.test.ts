/**
 * The text a failed save shows: the platform's reason made readable, shown once.
 */
import { describe, expect, it } from 'vitest';
import { updateFailureMessage } from '../../hooks/environment-extensions/environmentExtensionsService';

const RAW =
  "Value 'xx' for the process property 'null' (Key:Region) is not a valid value for: " +
  'com.boomi.model.processproperty.ValuePair@163c2425[ key=<null> label=United States value=us ],' +
  'com.boomi.model.processproperty.ValuePair@44a64f2d[ key=<null> label=Europe value=eu ],' +
  '...[ key=<null> label=Asia Pacific value=apac ]';

const failed = (...errors: string[]) => ({ failed: errors.length, failures: errors.map((error) => ({ error })) });

describe('updateFailureMessage', () => {
  it('is null when nothing failed', () => {
    expect(updateFailureMessage(null)).toBeNull();
    expect(updateFailureMessage({ failed: 0, failures: [] })).toBeNull();
  });

  it('turns the not-a-valid-value text into one clean line, once for two records', () => {
    expect(updateFailureMessage(failed(RAW, RAW))).toBe(
      "Value 'xx' is not allowed for Region. Allowed values: United States (us), Europe (eu), Asia Pacific (apac)."
    );
  });

  it('uses the property name when it has one', () => {
    const raw = RAW.replace("'null' (Key:Region)", "'Sales Region' (Key:Region)");
    expect(updateFailureMessage(failed(raw))).toMatch(/^Value 'xx' is not allowed for Sales Region\. /);
  });

  it('ends after the subject when the allowed values cannot be read', () => {
    const raw = "Value 'xx' for the process property '' (Key:Region) is not a valid value for: something unreadable";
    expect(updateFailureMessage(failed(raw))).toBe("Value 'xx' is not allowed for Region.");
  });

  it('strips class names with hash codes from another message, collapses whitespace, and keeps the rest', () => {
    const raw = 'Bad   Request:\n  invalid com.boomi.model.Thing@1a2b3c  here';
    expect(updateFailureMessage(failed(raw))).toBe('Bad Request: invalid here');
  });

  it('shows a plain reason as it is, and different reasons separately', () => {
    expect(updateFailureMessage(failed('Bad Request', 'Bad Request', 'Forbidden'))).toBe('Bad Request; Forbidden');
  });

  it('caps a long reason at about 300 characters with an ellipsis', () => {
    const out = updateFailureMessage(failed('x'.repeat(1000)))!;
    expect(out.length).toBeLessThanOrEqual(300);
    expect(out.endsWith('...')).toBe(true);
  });

  it('falls back to the standard message when no failure carries a reason', () => {
    expect(updateFailureMessage({ failed: 2, failures: [] })).toBe('Failed to update environment extensions');
    expect(updateFailureMessage(failed('  '))).toBe('Failed to update environment extensions');
  });
});
