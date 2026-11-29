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

/** Label of the source line of a component card (new look, `showSource`). */
export const SOURCE_COMPONENT_LABEL = 'Process Property component';

/** Label of the source line of the dynamic section. */
export const SOURCE_DYNAMIC_LABEL = 'Dynamic process properties';

/** Suffix of a source line whose values come from the shared single-install record. */
export const SOURCE_SHARED_SUFFIX = 'shared by single-install packs';

/** "used by 1 process" or "used by N processes". */
export function usedByProcesses(count: number): string {
  return `used by ${count} ${count === 1 ? 'process' : 'processes'}`;
}

/**
 * The source line of a card: `<label> · used by N processes`, with the single-install suffix where
 * it applies. Undefined when there is nothing to say.
 */
export function sourceLine(label: string, processCount: number, shared: boolean): string | undefined {
  const parts: string[] = [];
  if (processCount > 0) parts.push(usedByProcesses(processCount));
  if (shared) parts.push(SOURCE_SHARED_SUFFIX);
  return parts.length > 0 ? `${label} \u00b7 ${parts.join(', ')}` : undefined;
}
