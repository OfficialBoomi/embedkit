/**
 * @file resolver.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 */
import { DEFAULT_DYNAMIC_TITLE, DEFAULT_PROPERTIES_TITLE } from './constants';
import { buildFields } from './fieldModel';
import { forceLegacyLook, resolveOptions } from './options';
import {
  type CollectedAttrs,
  type MatchTarget,
  compileRules,
  isUsableValidation,
  matchRule,
  readOrder,
  stripFirstMatch,
  substituteCaptures,
} from './rules';
import type {
  BuiltFields,
  ExtensionRecord,
  InputKind,
  ModelField,
  ResolveInput,
  ResolveResult,
  ResolvedCard,
  ResolvedField,
  ResolvedOptions,
  ResolvedRecord,
  SelectOption,
} from './types';

/** Group id of the old merged view; the old config path is `form['processPropForm-combined']`. */
const OLD_FORM_NAME = 'processPropForm-combined';

const ALIAS_STRING_KEYS = ['label', 'placeholder', 'inputMode', 'wrapClass', 'labelClass', 'inputClass', 'helperClass', 'errorClass'] as const;

const nonEmpty = (s: unknown): s is string => typeof s === 'string' && s.length > 0;

const dataTypeOf = (f: ModelField): string => String(f.dataType ?? '').toUpperCase();

/** A password-type property, or one with a stored secret. */
export const isSecretField = (f: ModelField): boolean => dataTypeOf(f) === 'PASSWORD' || f.secretStored === true;

/** Today's config paths, read as the lowest-priority attributes of a process property key. */
function oldConfigAliases(config: any, field: ModelField, exempt: boolean): CollectedAttrs {
  const out: CollectedAttrs = {};
  if (field.kind !== 'processProperty' || !nonEmpty(field.key)) return out;
  const entry = config?.form?.[OLD_FORM_NAME]?.[field.key];
  if (entry && typeof entry === 'object') {
    for (const k of ALIAS_STRING_KEYS) {
      if (typeof entry[k] === 'string') (out as any)[k] = entry[k];
    }
    if (entry.attrs && typeof entry.attrs === 'object') out.attrs = entry.attrs;
    // Today this config value is only the HTML pattern attribute; Save never checks it.
    if (nonEmpty(entry.validation)) out.pattern = entry.validation;
  }
  const regex = config?.form?.connectorForm?.[field.key]?.validation;
  if (!exempt && isUsableValidation(regex, `form.connectorForm.${field.key}`)) out.validation = regex;
  return out;
}

function matchTarget(field: ModelField, packName: string | undefined): MatchTarget {
  const isDynamic = field.kind === 'dynamicProcessProperty';
  return {
    isDynamic,
    label: isDynamic ? undefined : nonEmpty(field.label) ? field.label : field.key,
    helpText: nonEmpty(field.helpText) ? field.helpText : undefined,
    componentName: isDynamic ? undefined : field.componentName,
    key: isDynamic ? undefined : field.key,
    dppName: isDynamic ? field.name : undefined,
    type: dataTypeOf(field) || (field.secretStored ? 'PASSWORD' : ''),
    packName,
  };
}

function inputKindOf(field: ModelField, newLook: boolean): InputKind {
  if (isSecretField(field)) return 'secret';
  if (!newLook) return 'text';
  if (Array.isArray(field.allowedValues) && field.allowedValues.length > 0) return 'select';
  switch (dataTypeOf(field)) {
    case 'BOOLEAN':
      return 'checkbox';
    case 'DATE':
      return 'date';
    case 'NUMBER':
      return 'number';
    default:
      return 'text';
  }
}

function selectOptionsOf(field: ModelField): SelectOption[] {
  const out: SelectOption[] = [];
  for (const a of field.allowedValues ?? []) {
    const value = a?.value ?? a?.label;
    if (value === undefined) continue;
    out.push({ label: a?.label ?? value, value });
  }
  return out;
}

function resolveOne(
  field: ModelField,
  options: ResolvedOptions,
  config: any,
  rules: ReturnType<typeof compileRules>,
  packName: string | undefined
): ResolvedField {
  const isDynamic = field.kind === 'dynamicProcessProperty';
  const target = matchTarget(field, packName);

  // Lowest priority: today's config paths. Then every matching rule, in order.
  // Old look: a property whose key holds accessToken or clientSecret was never required or checked
  // by a pattern. A rule can still say otherwise.
  const exempt = !options.newLook && !isDynamic && /accessToken|clientSecret/.test(field.key ?? '');
  const attrs: CollectedAttrs = oldConfigAliases(config, field, exempt);
  const strips: { label: RegExp[]; helpText: RegExp[]; dpp: RegExp[] } = { label: [], helpText: [], dpp: [] };

  for (const rule of rules) {
    const hit = matchRule(rule, target);
    if (!hit) continue;
    const tag = `rule ${rule.index}`;
    for (const [name, raw] of Object.entries(rule.attrs)) {
      switch (name) {
        case 'stripMatch':
          break;
        case 'label':
          attrs.label = substituteCaptures(raw as string, hit.captures);
          break;
        case 'order': {
          const n = readOrder(raw, hit.captures, tag);
          if (n !== undefined) attrs.order = n;
          break;
        }
        default:
          (attrs as any)[name] = raw;
      }
    }
    if (rule.stripMatch) {
      if (rule.match.labelRegex) strips.label.push(rule.match.labelRegex);
      if (rule.match.helpTextRegex) strips.helpText.push(rule.match.helpTextRegex);
      if (rule.match.dppRegex) strips.dpp.push(rule.match.dppRegex);
    }
  }

  // Display texts: strip from the originals, in rule order.
  const fallbackName = (isDynamic ? field.name : field.key) ?? '';
  let label = isDynamic ? field.name ?? '' : target.label ?? '';
  for (const re of isDynamic ? strips.dpp : strips.label) label = stripFirstMatch(label, re);
  label = label.trim();
  if (attrs.label !== undefined) label = attrs.label.trim();
  if (label === '') label = fallbackName;

  let helpText = target.helpText ?? '';
  for (const re of strips.helpText) helpText = stripFirstMatch(helpText, re);
  helpText = helpText.trim();

  const hidden = attrs.hidden === true;
  const readOnly = !hidden && attrs.readOnly === true;
  const dppAllowed = !isDynamic || (options.showDynamic && (!field.shared || options.showSingleInstallDynamic));
  const visible = !hidden && dppAllowed;
  const wantsRequired = attrs.required ?? (!isDynamic && !options.newLook && !exempt);
  const required = wantsRequired && visible && !readOnly;
  const showUseDefault = options.newLook && !isDynamic && !hidden && !readOnly && !required;

  const input = inputKindOf(field, options.newLook);
  const selectOptions = input === 'select' ? selectOptionsOf(field) : [];

  const classes: ResolvedField['classes'] = {};
  for (const k of ['wrapClass', 'labelClass', 'inputClass', 'helperClass', 'errorClass'] as const) {
    if (attrs[k] !== undefined) classes[k] = attrs[k];
  }

  return {
    uid: field.uid,
    recordIndex: field.recordIndex,
    kind: field.kind,
    field,
    label,
    ...(helpText !== '' ? { helpText } : {}),
    helpTextMode: attrs.helpText ?? options.helpText,
    hidden,
    readOnly,
    visible,
    required,
    showUseDefault,
    input,
    selectOptions,
    allowCustom: input === 'select' && attrs.allowCustom === true,
    ...(attrs.placeholder !== undefined ? { placeholder: attrs.placeholder } : {}),
    ...(attrs.validation !== undefined ? { validation: attrs.validation } : {}),
    ...(attrs.pattern !== undefined ? { pattern: attrs.pattern } : {}),
    ...(attrs.inputMode !== undefined ? { inputMode: attrs.inputMode } : {}),
    classes,
    ...(attrs.attrs !== undefined ? { attrs: attrs.attrs } : {}),
    ...(attrs.order !== undefined ? { order: attrs.order } : {}),
  };
}

/** Ordered fields first, lowest first; ties and fields without an order keep their model order. */
function sortFields(fields: ResolvedField[]): ResolvedField[] {
  return fields
    .map((f, i) => ({ f, i }))
    .sort((a, b) => {
      const ao = a.f.order;
      const bo = b.f.order;
      if (ao !== undefined && bo !== undefined) return ao !== bo ? ao - bo : a.i - b.i;
      if (ao !== undefined) return -1;
      if (bo !== undefined) return 1;
      return a.i - b.i;
    })
    .map((x) => x.f);
}

function sourceText(label: string, fields: ResolvedField[]): string | undefined {
  const ids: string[] = [];
  let shared = false;
  for (const f of fields) {
    for (const id of f.field.processIds) {
      if (id === '') shared = true;
      else if (!ids.includes(id)) ids.push(id);
    }
    if (f.field.shared) shared = true;
  }
  const parts: string[] = [];
  if (ids.length > 0) parts.push(`${ids.length === 1 ? 'process' : 'processes'} ${ids.join(', ')}`);
  if (shared) parts.push('shared by single-install packs');
  return parts.length > 0 ? `${label} · ${parts.join(', ')}` : undefined;
}

function makeCard(
  recordIndex: number,
  idPart: string,
  kind: ResolvedCard['kind'],
  title: string,
  fields: ResolvedField[],
  options: ResolvedOptions,
  sourceLabel: string
): ResolvedCard {
  const sorted = sortFields(fields);
  const source = options.newLook && options.showSource ? sourceText(sourceLabel, sorted) : undefined;
  return {
    id: `${recordIndex}:${idPart}`,
    recordIndex,
    kind,
    title,
    ...(source !== undefined ? { source } : {}),
    fields: sorted,
    sharedWarning: kind === 'dynamic' && sorted.some((f) => f.field.shared === true),
  };
}

function buildCards(recordIndex: number, fields: ResolvedField[], options: ResolvedOptions, defaultTitle: string): ResolvedCard[] {
  const cards: ResolvedCard[] = [];
  const props = fields.filter((f) => f.kind === 'processProperty' && f.visible);
  const dyns = fields.filter((f) => f.kind === 'dynamicProcessProperty' && f.visible);

  if (options.newLook) {
    const byComponent = new Map<string, ResolvedField[]>();
    for (const f of props) {
      const id = f.field.componentId ?? '';
      const list = byComponent.get(id);
      if (list) list.push(f);
      else byComponent.set(id, [f]);
    }
    for (const [componentId, list] of byComponent) {
      const name = list[0].field.componentName;
      const custom = name !== undefined ? options.groups[name]?.title : undefined;
      const title = nonEmpty(custom) ? custom : name || componentId;
      cards.push(makeCard(recordIndex, componentId, 'component', title, list, options, 'Process Property component'));
    }
  } else if (props.length > 0) {
    cards.push(makeCard(recordIndex, 'properties', 'properties', options.title ?? defaultTitle, props, options, 'Process Property components'));
  }

  if (dyns.length > 0) {
    cards.push(makeCard(recordIndex, 'dynamic', 'dynamic', DEFAULT_DYNAMIC_TITLE, dyns, options, 'Dynamic process properties'));
  }
  return cards;
}

/**
 * Decides every field in one pass, the same for the old and the new look.
 *
 * Order of application: today's config paths first (`form['processPropForm-combined'][key]` and
 * `form.connectorForm[key].validation`), then `processProperties.rules` in array order. For the
 * same attribute the later wins; different attributes combine. Matching always uses the
 * platform's original values.
 *
 * Then the defaults of the look (required: every process property in the old look, none in the
 * new look; a DPP never), hidden over read-only, hidden and read-only never required, the Use
 * default toggle (new look, process property, not required), DPP visibility, and the cards.
 */
export function resolveFields(fields: ModelField[], input: ResolveInput): ResolveResult {
  const { config, packName } = input;
  const hasLegacy = (fields ?? []).some((f) => f.legacy === true);
  const options = hasLegacy ? forceLegacyLook(input.options, config) : input.options;
  const rules = compileRules(config?.processProperties?.rules);
  const defaultTitle = input.defaultTitle || DEFAULT_PROPERTIES_TITLE;

  const resolved = (fields ?? []).map((f) => resolveOne(f, options, config, rules, packName));

  const indices: number[] = [];
  for (const f of resolved) if (!indices.includes(f.recordIndex)) indices.push(f.recordIndex);
  const records: ResolvedRecord[] = indices.map((recordIndex) => ({
    recordIndex,
    cards: buildCards(
      recordIndex,
      resolved.filter((f) => f.recordIndex === recordIndex),
      options,
      defaultTitle
    ),
  }));

  return {
    options,
    fields: resolved,
    records,
    sharedWarning: records.some((r) => r.cards.some((c) => c.sharedWarning)),
  };
}

/**
 * Everything in one call: builds the field model from the records, takes the options of the
 * component (forcing the old look when the records come from an older server, with one console
 * warning if the new look was asked for) and resolves the fields. Prefer this to calling the three
 * steps by hand.
 */
export function resolveSettings(
  records: ExtensionRecord[] | undefined | null,
  boomiConfig: any,
  componentKey: string,
  opts: { packName?: string; defaultTitle?: string; defaultComponentName?: string } = {}
): { built: BuiltFields; options: ResolvedOptions; result: ResolveResult } {
  const built = buildFields(records, { defaultComponentName: opts.defaultComponentName });
  const options = resolveOptions(boomiConfig, componentKey, { legacyServer: built.legacyServer });
  const result = resolveFields(built.fields, {
    config: boomiConfig,
    options,
    packName: opts.packName,
    defaultTitle: opts.defaultTitle,
  });
  return { built, options, result };
}
