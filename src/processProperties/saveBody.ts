/**
 * @file saveBody.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Builds the properties part of the save body (`combinedEdited`). Only fields the user changed
 * carry an `edit`; the server's planner writes only those. Connections are the caller's.
 */
import type { PropertyFieldEdit } from '../types/ui';
import { fieldUid } from './fieldModel';
import { initialFieldState, initialText, toWireValue } from './state';
import type {
  ExtensionRecord,
  FormState,
  PropertyRef,
  RecordPropertyGroup,
  ResolvedField,
  SaveBody,
  SaveRecord,
} from './types';

export type BuildSaveBodyInput = {
  /** The loaded merged records, as given to `buildFields`. */
  records: ExtensionRecord[];
  /** The resolved fields of all records. */
  fields: ResolvedField[];
  /** What the user did, by field `uid`. A field with no entry is unchanged. */
  state: FormState;
  /** Connections to send, by record index. Default: the record's own `connections`. */
  connections?: Array<any>;
  /** IANA time zone for dates (default: the browser's). */
  timeZone?: string;
};

/**
 * The change the user made to one field, or null when there is none.
 *
 * - Hidden, read-only and not shown fields are never edited.
 * - Use default switched on from off: `{ useDefault: true }`. Already on: nothing.
 * - Use default switched off (it was on when the form opened): the text in the box is written as
 *   the customer's own value, `{ value }`, typed or not. A box empty at open and still empty writes
 *   nothing; a box the user cleared writes `{ value: '' }`.
 * - Use default off when the form opened: only a changed text is written, `{ value }`; '' clears
 *   a non-secret property or a DPP.
 * - A secret is edited only by a non-empty typed value; an empty box means no change.
 * - A date is sent as local midnight in UTC; a date that is not a valid day is ignored.
 * - A select that allows custom values and gets a value outside its list: `{ value, allowCustom: true }`.
 */
export function fieldEdit(f: ResolvedField, state: FormState, timeZone?: string): PropertyFieldEdit | null {
  if (f.hidden || f.readOnly || !f.visible) return null;
  const initial = initialFieldState(f, timeZone);
  const current = state[f.uid] ?? initial;

  if (f.kind === 'processProperty' && f.showUseDefault && current.useDefault) {
    return initial.useDefault ? null : { useDefault: true };
  }

  const text = current.text ?? '';
  if (f.input === 'secret') {
    return text.trim() !== '' ? { value: text } : null;
  }
  if (initial.useDefault) {
    // Use default was on when the form opened and is now off: the box is the customer's own value,
    // typed or not. A box that was empty at open and is still empty writes nothing; one the user
    // cleared writes '' like any cleared field.
    if (text === '' && initial.text === '') return null;
  } else if (text === initial.text) {
    return null;
  }
  const value = toWireValue(f, text, timeZone);
  if (f.input === 'date' && text !== '' && value === '') return null;
  // A value outside the allowed list, permitted by a rule, is marked so the platform accepts it.
  if (f.input === 'select' && f.allowCustom && value !== '' && !f.selectOptions.some((o) => o.value === value)) {
    return { value, allowCustom: true };
  }
  return { value };
}

/** The properties part of the save body, for both servers. */
export function buildSaveBody(input: BuildSaveBodyInput): SaveBody {
  const { records, fields, state, timeZone } = input;

  const editsByUid = new Map<string, PropertyFieldEdit>();
  const updatedProperties: PropertyRef[] = [];
  const updatedDynamicPropertyNames: string[] = [];
  for (const f of fields) {
    const edit = fieldEdit(f, state, timeZone);
    if (!edit) continue;
    // A folded box (old look, a key held by several components) edits every one of them.
    const targets = f.foldedFields && f.foldedFields.length > 0 ? f.foldedFields : [f.field];
    for (const t of targets) editsByUid.set(t.uid, edit);
    if (f.kind === 'processProperty') {
      for (const t of targets) {
        const componentId = t.componentId ?? '';
        const key = t.key ?? '';
        if (!updatedProperties.some((p) => p.componentId === componentId && p.key === key)) {
          updatedProperties.push({ componentId, key });
        }
      }
    } else {
      const name = f.field.name ?? '';
      if (!updatedDynamicPropertyNames.some((n) => n.toLowerCase() === name.toLowerCase())) {
        updatedDynamicPropertyNames.push(name);
      }
    }
  }

  const combinedEdited: SaveRecord[] = records.map((record, recordIndex) => {
    const connections = input.connections?.[recordIndex] ?? record.connections;
    const head = {
      id: record.id,
      environmentId: record.environmentId,
      extensionGroupId: record.extensionGroupId,
      connections,
    };

    if (Array.isArray(record.fields)) {
      return {
        ...head,
        processProperties: record.processProperties,
        fields: record.fields.map((loaded) => {
          const { edit: _discarded, ...rest } = loaded;
          const edit = editsByUid.get(fieldUid(recordIndex, loaded.id));
          return edit ? { ...rest, edit } : rest;
        }),
      };
    }

    // Older server: today's group, every value from the form with useDefault false, except that an
    // untouched value (and so an untouched stored secret) keeps the loaded value.
    const byUid = new Map(fields.filter((f) => f.recordIndex === recordIndex).map((f) => [f.uid, f] as const));
    const groups: RecordPropertyGroup[] = (record.processProperties?.ProcessProperty ?? []).map((prop) => {
      const propId = prop.id;
      if (!propId) return prop;
      const values = (prop.ProcessPropertyValue ?? []).map((val) => {
        const k = val.key;
        if (!k) return val;
        const rf = byUid.get(fieldUid(recordIndex, `pp:${propId}:${k}`));
        const current = rf ? state[rf.uid] : undefined;
        let value = val.value ?? '';
        const editable = rf && !rf.hidden && !rf.readOnly && rf.visible;
        if (rf && editable && current && current.text !== initialText(rf, timeZone)) {
          value = toWireValue(rf, current.text, timeZone);
        }
        return { ...val, value, useDefault: false };
      });
      return { ...prop, ProcessPropertyValue: values };
    });
    return { ...head, processProperties: { ProcessProperty: groups } };
  });

  return {
    combinedEdited,
    hasChanges: editsByUid.size > 0,
    connectionChanged: false,
    updatedProperties,
    updatedDynamicPropertyNames,
  };
}
