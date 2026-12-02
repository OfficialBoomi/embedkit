/**
 * @file types.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Types shared by the process property settings modules. These modules are pure
 * (no React, no DOM): the form and the screens are built on the types below.
 *
 * Flow: loaded records -> buildFields (ModelField) -> resolveFields (ResolvedField, cards)
 * -> the form keeps a FormState -> isReady / buildSaveBody.
 */
import type { PropertyField } from '../types/ui';
import type {
  ProcessPropertiesConfig,
  ProcessPropertyHelpTextMode,
  ProcessPropertyRuleAttributes,
} from '../types/process-properties.config';

export type { PropertyField, ProcessPropertiesConfig, ProcessPropertyHelpTextMode };

/** Where a field's value comes from. Same names as the wire contract. */
export type FieldKind = 'processProperty' | 'dynamicProcessProperty';

/** One value of a process property group, as the merged record carries it. */
export type RecordPropertyValue = {
  key?: string;
  label?: string;
  value?: string;
  useDefault?: boolean;
  encryptedValueSet?: boolean;
  usesEncryption?: boolean;
  dataType?: string;
  allowedValues?: Array<{ label?: string; value?: string }>;
  helpText?: string;
  defaultValue?: string;
  [extra: string]: unknown;
};

/** A process property group (a component) of a record. */
export type RecordPropertyGroup = {
  id?: string;
  name?: string;
  ProcessPropertyValue?: RecordPropertyValue[];
  [extra: string]: unknown;
};

/**
 * A merged per-environment record as the screens hold it. Structural on purpose: the SDK's
 * `EnvExtMinimal` is assignable to it. `fields` is absent on an older server.
 */
export type ExtensionRecord = {
  id?: string;
  environmentId?: string;
  extensionGroupId?: string;
  connections?: any;
  processProperties?: { ProcessProperty?: RecordPropertyGroup[] };
  fields?: PropertyField[];
  [extra: string]: unknown;
};

/**
 * One field of the model: a `PropertyField` from the server (or derived from the old merged
 * group), tied to the record it came from.
 */
export type ModelField = PropertyField & {
  /** Unique across records: `<recordIndex>:<id>`. Key of the form state. */
  uid: string;
  /** Index of the record in the list given to `buildFields`. */
  recordIndex: number;
  /** True when derived from the old merged group because the record carried no `fields`. */
  legacy?: boolean;
  /** Process properties: position of the key in the record's old merged group (what 1.9.1 shows first). */
  mergedIndex?: number;
  /** Process properties: the value the old merged group shows for the key (not for a secret). */
  mergedValue?: string;
};

export type BuildFieldsContext = {
  /** Component name used for a derived group that has none. Default 'Process Properties'. */
  defaultComponentName?: string;
};

export type BuiltFields = {
  /** Every field of every record, in record order. */
  fields: ModelField[];
  /**
   * True when at least one record carried no `fields` (an older server). The screens then keep
   * the old look and today's save, and warn on the console if the new look was asked for.
   */
  legacyServer: boolean;
};

/** Options after defaults: what the look and the config say. */
export type ResolvedOptions = {
  /** `uiVersion` of the component is at or after the settings release. */
  newLook: boolean;
  helpText: ProcessPropertyHelpTextMode;
  showDynamic: boolean;
  showSingleInstallDynamic: boolean;
  showSource: boolean;
  /** Where the label sits in the new look. Always 'top' in the old look. */
  labelPosition: 'top' | 'left';
  title?: string;
  groups: Record<string, { title?: string }>;
  /** The old look is forced because the records came from an older server. */
  legacyServer?: boolean;
};

/** What kind of input to render. */
export type InputKind = 'text' | 'number' | 'checkbox' | 'date' | 'secret' | 'select';

export type SelectOption = { label: string; value: string };

/** The class and attribute overrides for one field's input. */
export type FieldClasses = {
  wrapClass?: string;
  labelClass?: string;
  inputClass?: string;
  helperClass?: string;
  errorClass?: string;
};

/** One field, fully decided: everything the form needs. */
export type ResolvedField = {
  /** Same as `field.uid`. */
  uid: string;
  recordIndex: number;
  kind: FieldKind;
  /** The model field this was resolved from (loaded values, ids, flags). */
  field: ModelField;
  /** The text to show as the label (rules and strip applied; falls back to the key, or the DPP name). */
  label: string;
  /** Help text after stripping, or undefined when there is none. */
  helpText?: string;
  /** How to show the help text for this field. */
  helpTextMode: ProcessPropertyHelpTextMode;
  /** A rule hides the field (its stored value stays and is sent unchanged). Hidden wins over read-only. */
  hidden: boolean;
  /** Shown but not editable. False when `hidden`. */
  readOnly: boolean;
  /** On screen: not hidden and, for a DPP, allowed by `showDynamic` and `showSingleInstallDynamic`. */
  visible: boolean;
  /** The user must give a value. Always false for a hidden, read-only or not shown field. */
  required: boolean;
  /** Show the Use default toggle (new look, process property, editable, not required). */
  showUseDefault: boolean;
  input: InputKind;
  /** Select options (labels shown, values saved). Empty unless `input` is 'select'. */
  selectOptions: SelectOption[];
  /** Select: also offer an "Other value" entry. */
  allowCustom: boolean;
  placeholder?: string;
  /** Regex (plain pattern text) the value must match; only set when it compiles. */
  validation?: string;
  /**
   * HTML `pattern` attribute from the old `form['processPropForm-combined'][key].validation`
   * config path. Set on the input only; Save and readiness never check it.
   */
  pattern?: string;
  inputMode?: ProcessPropertyRuleAttributes['inputMode'];
  classes: FieldClasses;
  attrs?: ProcessPropertyRuleAttributes['attrs'];
  /** Position inside a card, when a rule set a valid one. */
  order?: number;
  /**
   * Old look only: the fields of the components that share this key, folded into this one box
   * (first seen first). Saving a change here edits every one of them. Absent when nothing was folded.
   */
  foldedFields?: ModelField[];
  /**
   * Names of the components that share this key, first seen first (a name that is missing falls
   * back to the component id). Set only on a folded field; the form shows a shared icon with
   * `sharedPropertyTooltip(sharedComponents)`.
   */
  sharedComponents?: string[];
};

/** A group of fields shown together. */
export type ResolvedCard = {
  /** Unique across records: `<recordIndex>:<componentId>`, `<recordIndex>:properties` or `<recordIndex>:dynamic`. */
  id: string;
  recordIndex: number;
  /**
   * `component`: one component of the new look. `properties`: the single card of the old look.
   * `dynamic`: the dynamic process property section.
   */
  kind: 'component' | 'properties' | 'dynamic';
  title: string;
  /** Where the values come from (process ids). Only set when `options.showSource` is on in the new look. */
  source?: string;
  /** Visible fields only, in display order. */
  fields: ResolvedField[];
  /** The dynamic section must carry the fixed shared warning (it holds single-install, shared fields). */
  sharedWarning: boolean;
};

export type ResolvedRecord = {
  recordIndex: number;
  /** Cards in display order; the dynamic section, when shown, is last. Cards with no visible field are dropped. */
  cards: ResolvedCard[];
};

export type ResolveResult = {
  options: ResolvedOptions;
  /** Every field of every record (hidden ones too), in model order. */
  fields: ResolvedField[];
  /** One entry per record index that has fields. */
  records: ResolvedRecord[];
  /** Some dynamic section carries the fixed shared warning. */
  sharedWarning: boolean;
};

export type ResolveInput = {
  /**
   * The whole boomiConfig. Read: `processProperties` (rules), and for the old config paths
   * `form['processPropForm-combined'][key]` and `form.connectorForm[key].validation`.
   */
  config: any;
  options: ResolvedOptions;
  /** The integration pack's name, for the `pack` selector. */
  packName?: string;
  /** Heading of the old look's single card when `options.title` is not set. Default 'Process Properties'. */
  defaultTitle?: string;
};

/** What the user has done to one field. */
export type FieldState = {
  /**
   * Current text. Date: the picked day `YYYY-MM-DD`. Checkbox: 'true' or 'false' ('' = not set).
   * Select: the chosen value. Secret: only what the user typed ('' when untouched).
   */
  text: string;
  /** The Use default toggle. Always false when the field has no toggle. */
  useDefault: boolean;
  /** The user has edited the field (informational; changes are found by comparing with the loaded state). */
  touched: boolean;
};

/** Field state by `uid`. */
export type FormState = Record<string, FieldState>;

/** A field that blocks Save or "not configured". */
export type MissingField = { uid: string; label: string; reason: 'required' };

export type PropertyRef = { componentId: string; key: string };

/** The record sent in `combinedEdited`. */
export type SaveRecord = {
  id?: string;
  environmentId?: string;
  extensionGroupId?: string;
  connections?: any;
  processProperties?: { ProcessProperty?: RecordPropertyGroup[] };
  /** New server only: the loaded fields, with `edit` set only on changed ones. */
  fields?: PropertyField[];
};

export type SaveBody = {
  combinedEdited: SaveRecord[];
  /** Some property or DPP was changed (the properties part only). */
  hasChanges: boolean;
  /** Always false here; the caller sets it from the connections. */
  connectionChanged: boolean;
  updatedProperties: PropertyRef[];
  updatedDynamicPropertyNames: string[];
};
