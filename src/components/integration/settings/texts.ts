/**
 * @file texts.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Fixed texts of the settings form pieces. The texts that come from the settings logic core
 * (stored secret note, "Uses the default", "Set by the process", the shared warning) live in
 * `src/processProperties/constants.ts`.
 */

/** Label of the Use default toggle. */
export const USE_DEFAULT_LABEL = 'Use default';

/** Select entry that opens the free text box of a field that allows its own value. */
export const OTHER_VALUE_LABEL = 'Other value';

/** Placeholder of the free text box next to the select. */
export const OTHER_VALUE_PLACEHOLDER = 'Your own value';

/** Soft warning under a value that is not in the allowed list. */
export const CUSTOM_VALUE_WARNING = 'Not one of the listed values. It will be saved, but the process may not expect it.';

/** Notice on a field whose stored values differ between the processes that use it. */
export const DIFFERS_NOTICE = 'This value differs between processes. A change here applies to all of them.';

/** Accessible name of the "?" button of a field. */
export const helpButtonLabel = (fieldLabel: string): string => `Help for ${fieldLabel}`;

/** Accessible names of the eye button of a secret box. */
export const SHOW_TYPED_LABEL = 'Show what you typed';
export const HIDE_TYPED_LABEL = 'Hide what you typed';

/** Shown in place of the box when Use default is on over a stored secret. */
export const SECRET_USES_DEFAULT_TEXT = 'Uses the default (the stored secret is removed on Save)';

/** Accessible name of a Use default checkbox. */
export const useDefaultLabel = (fieldLabel: string): string => `${USE_DEFAULT_LABEL} for ${fieldLabel}`;
