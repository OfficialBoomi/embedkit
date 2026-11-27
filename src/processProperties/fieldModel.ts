/**
 * @file fieldModel.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 */
import { DEFAULT_PROPERTIES_TITLE } from './constants';
import type {
  BuildFieldsContext,
  BuiltFields,
  ExtensionRecord,
  ModelField,
  RecordPropertyValue,
} from './types';

/** The text the platform returns in place of a stored secret. */
export const PASSWORD_MASK = '[[HIDDEN]]';

const nonEmpty = (s: unknown): s is string => typeof s === 'string' && s.length > 0;

/** Unique id of a field across records: the form state is keyed by it. */
export const fieldUid = (recordIndex: number, id: string): string => `${recordIndex}:${id}`;

/** True when the value is a secret: type PASSWORD, stored encrypted, or the platform's mask. */
function isSecretValue(v: RecordPropertyValue): boolean {
  return (
    String(v.dataType ?? '').toUpperCase() === 'PASSWORD' ||
    v.usesEncryption === true ||
    v.encryptedValueSet === true ||
    v.value === PASSWORD_MASK
  );
}

/** Derives the fields of one record from its old merged group (a record from an older server). */
function deriveLegacyFields(
  record: ExtensionRecord,
  recordIndex: number,
  defaultComponentName: string
): ModelField[] {
  const out: ModelField[] = [];
  const seen = new Set<string>();
  for (const group of record.processProperties?.ProcessProperty ?? []) {
    // A group without an id is skipped, as the form has always done.
    if (!nonEmpty(group?.id)) continue;
    const componentId = group.id;
    for (const v of group?.ProcessPropertyValue ?? []) {
      if (!nonEmpty(v?.key)) continue;
      const id = `pp:${componentId}:${v.key}`;
      if (seen.has(id)) continue;
      seen.add(id);

      const secret = isSecretValue(v);
      const field: ModelField = {
        uid: fieldUid(recordIndex, id),
        recordIndex,
        legacy: true,
        id,
        kind: 'processProperty',
        componentId,
        componentName: nonEmpty(group?.name) ? group.name : defaultComponentName,
        key: v.key,
        processIds: [],
      };
      if (v.label !== undefined) field.label = v.label;
      if (secret) field.dataType = 'PASSWORD';
      else if (nonEmpty(v.dataType)) field.dataType = v.dataType;
      if (Array.isArray(v.allowedValues) && v.allowedValues.length > 0) field.allowedValues = v.allowedValues;
      if (nonEmpty(v.helpText)) field.helpText = v.helpText;
      if (v.useDefault !== undefined) field.useDefault = v.useDefault;
      if (secret) {
        if (v.encryptedValueSet === true || nonEmpty(v.value)) field.secretStored = true;
      } else if (nonEmpty(v.value)) {
        field.value = v.value;
      }
      out.push(field);
    }
  }
  return out;
}

/**
 * Where the old merged group of a record puts each key and what it shows there: 1.9.1's order and
 * value, which the old look keeps when it folds a key shared by several components.
 */
function mergedGroupIndex(record: ExtensionRecord): Map<string, { index: number; value?: string }> {
  const out = new Map<string, { index: number; value?: string }>();
  for (const group of record.processProperties?.ProcessProperty ?? []) {
    for (const v of group?.ProcessPropertyValue ?? []) {
      if (!nonEmpty(v?.key) || out.has(v.key)) continue;
      out.set(v.key, {
        index: out.size,
        ...(isSecretValue(v) ? {} : { value: typeof v.value === 'string' ? v.value : '' }),
      });
    }
  }
  return out;
}

/**
 * A loaded field can carry the `edit` of a save (the form is re-seeded with the records it just
 * saved). The model shows the edited state and never keeps the `edit` itself, so the next save
 * starts clean: `{ value }` gives that value with Use default off; `{ useDefault: true }` gives
 * Use default on and keeps the carried value. A secret never carries its value: a typed one means a
 * secret is stored, going back to the default means none is.
 */
function applyLoadedEdit(field: ModelField): ModelField {
  const { edit, ...rest } = field;
  if (!edit || typeof edit !== 'object') return rest;
  const e = edit as { value?: unknown; useDefault?: unknown };
  const secret = String(rest.dataType ?? '').toUpperCase() === 'PASSWORD' || rest.secretStored === true;
  if (typeof e.value === 'string') {
    if (secret) {
      if (e.value !== '') rest.secretStored = true;
    } else {
      rest.value = e.value;
    }
    if (rest.kind === 'processProperty') rest.useDefault = false;
  } else if (e.useDefault === true && rest.kind === 'processProperty') {
    rest.useDefault = true;
    if (secret) rest.secretStored = false;
  }
  return rest;
}

/**
 * Builds the field model from the merged records. A record with `fields` (a newer server) uses
 * them as they are. A record without (an older server) gets process property fields derived
 * from its old merged group, so the same resolver and save planner run for both; the result then
 * says `legacyServer: true`.
 *
 * Every field carries kind, ids, component, key or DPP name, label, data type, allowed values,
 * help text, value, use default, secret stored, process ids, differs and shared, plus a `uid`
 * unique across the records.
 */
export function buildFields(records: ExtensionRecord[] | undefined | null, ctx: BuildFieldsContext = {}): BuiltFields {
  const defaultName = ctx.defaultComponentName || DEFAULT_PROPERTIES_TITLE;
  const fields: ModelField[] = [];
  let legacyServer = false;
  (records ?? []).forEach((record, recordIndex) => {
    if (!record) return;
    if (Array.isArray(record.fields)) {
      const mergedGroup = mergedGroupIndex(record);
      for (const f of record.fields) {
        if (!f || !nonEmpty(f.id)) continue;
        const model: ModelField = { ...f, processIds: Array.isArray(f.processIds) ? f.processIds : [], uid: fieldUid(recordIndex, f.id), recordIndex };
        const merged = f.kind === 'processProperty' && nonEmpty(f.key) ? mergedGroup.get(f.key) : undefined;
        if (merged) {
          model.mergedIndex = merged.index;
          if (merged.value !== undefined) model.mergedValue = merged.value;
        }
        fields.push(applyLoadedEdit(model));
      }
    } else {
      legacyServer = true;
      fields.push(...deriveLegacyFields(record, recordIndex, defaultName));
    }
  });
  return { fields, legacyServer };
}
