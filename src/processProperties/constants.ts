/**
 * @file constants.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Fixed texts shared by the form and the screens.
 */

/** Placeholder of the box of a stored secret. A rule's `placeholder` overrides it. */
export const SECRET_STORED_PLACEHOLDER = 'Saved. Type to replace.';

/** First line of the popover next to the label of a stored secret. */
export const SECRET_STORED_NOTE =
  'A value is already saved for this field. Type a new value to replace it, or leave the box empty to keep the saved one.';

/** Fixed warning of the dynamic section when it shows single-install (shared) values. */
export const SHARED_DYNAMIC_WARNING =
  'These values are shared by every single-install integration in this environment. Changing one changes it for all of them.';

/** Shown in a property with Use default on and no value on the record. */
export const USES_DEFAULT_TEXT = 'Uses the default';

/** Shown in a dynamic property with no value on the record. */
export const SET_BY_PROCESS_TEXT = 'Set by the process';

/** Heading of the old look's single card when neither `title` nor the caller sets one. */
export const DEFAULT_PROPERTIES_TITLE = 'Process Properties';

/** Heading of the dynamic process property section. */
export const DEFAULT_DYNAMIC_TITLE = 'Dynamic Process Properties';

/** Name of the group the merged view puts every process property in. */
export const COMBINED_GROUP_ID = 'combined';

/** Tooltip of the shared icon on a box that stands for the same key in several components. */
export function sharedPropertyTooltip(componentNames: string[]): string {
  return `Shared property. Saving updates it in: ${componentNames.join(', ')}.`;
}
