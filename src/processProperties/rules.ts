/**
 * @file rules.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * The rule engine: compiles `processProperties.rules`, matches them against a field's
 * original values and collects what they say. Works on any field kind.
 */
import type { ProcessPropertyHelpTextMode } from '../types/process-properties.config';
import { isHelpTextMode } from './options';
import { warnOnce } from './warn';

/** Selectors a rule's `match` may use. */
export const MATCH_SELECTORS = [
  'label',
  'labelRegex',
  'helpTextRegex',
  'component',
  'componentRegex',
  'key',
  'dpp',
  'dppRegex',
  'type',
  'pack',
] as const;

/** Attributes a rule may set. */
export const RULE_ATTRIBUTES = [
  'label',
  'hidden',
  'readOnly',
  'required',
  'order',
  'validation',
  'placeholder',
  'stripMatch',
  'helpText',
  'allowCustom',
  'inputMode',
  'wrapClass',
  'labelClass',
  'inputClass',
  'helperClass',
  'errorClass',
  'attrs',
] as const;

const BOOLEAN_ATTRS = ['hidden', 'readOnly', 'required', 'stripMatch', 'allowCustom'];
const STRING_ATTRS = ['label', 'placeholder', 'inputMode', 'wrapClass', 'labelClass', 'inputClass', 'helperClass', 'errorClass'];

/** Attribute values after checking, as rules and old config aliases set them. */
export type CollectedAttrs = {
  label?: string;
  hidden?: boolean;
  readOnly?: boolean;
  required?: boolean;
  order?: number;
  validation?: string;
  /** From the old processPropForm config path only: the HTML pattern attribute. */
  pattern?: string;
  placeholder?: string;
  helpText?: ProcessPropertyHelpTextMode;
  allowCustom?: boolean;
  inputMode?: any;
  wrapClass?: string;
  labelClass?: string;
  inputClass?: string;
  helperClass?: string;
  errorClass?: string;
  attrs?: Record<string, any>;
};

/** What a field looks like to a rule: always the platform's original values. */
export type MatchTarget = {
  isDynamic: boolean;
  /** Label of a process property (its key when it has none); undefined for a DPP. */
  label?: string;
  helpText?: string;
  componentName?: string;
  key?: string;
  /** First spelling of a DPP's name. */
  dppName?: string;
  /** Data type in upper case, '' when unknown. */
  type: string;
  packName?: string;
};

type RegexSelector = 'labelRegex' | 'helpTextRegex' | 'dppRegex' | 'componentRegex';
const CAPTURE_ORDER: RegexSelector[] = ['labelRegex', 'dppRegex', 'helpTextRegex', 'componentRegex'];

export type CompiledRule = {
  index: number;
  match: {
    label?: string;
    labelRegex?: RegExp;
    helpTextRegex?: RegExp;
    component?: string;
    componentRegex?: RegExp;
    key?: string;
    dpp?: string;
    dppRegex?: RegExp;
    type?: string;
    pack?: string;
  };
  /** Raw attributes that passed checking, in the rule's own order. */
  attrs: Record<string, unknown>;
  stripMatch: boolean;
};

/**
 * Compiles a regex written as plain pattern text or as `/pattern/flags`. Case-sensitive unless
 * the flags say otherwise. The `g` and `y` flags are dropped (they make a regex stateful).
 * Throws on an invalid pattern.
 */
export function compileRegex(source: string): RegExp {
  const m = /^\/([\s\S]*)\/([a-z]*)$/.exec(source);
  if (m) return new RegExp(m[1], m[2].replace(/[gy]/g, ''));
  return new RegExp(source);
}

function isPlainObject(v: unknown): v is Record<string, any> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Checks and compiles the rules. A rule whose `match` is unusable (unknown selector, wrong
 * type, invalid regex) is skipped whole with a console warning, so a typo never makes a rule
 * apply more widely than intended. An unknown or wrongly typed attribute is skipped on its own.
 */
export function compileRules(rules: unknown): CompiledRule[] {
  if (rules === undefined || rules === null) return [];
  if (!Array.isArray(rules)) {
    warnOnce('"rules" must be an array; ignoring it.');
    return [];
  }
  const out: CompiledRule[] = [];
  rules.forEach((rule, index) => {
    const tag = `rule ${index}`;
    if (!isPlainObject(rule) || !isPlainObject(rule.match)) {
      warnOnce(`${tag} has no "match" object; skipping the rule.`);
      return;
    }
    const match: CompiledRule['match'] = {};
    for (const [name, raw] of Object.entries(rule.match)) {
      if (raw === undefined) continue;
      if (!(MATCH_SELECTORS as readonly string[]).includes(name)) {
        warnOnce(`${tag}: unknown selector "${name}"; skipping the rule.`);
        return;
      }
      if (typeof raw !== 'string') {
        warnOnce(`${tag}: selector "${name}" must be a string; skipping the rule.`);
        return;
      }
      if (name.endsWith('Regex')) {
        try {
          (match as any)[name] = compileRegex(raw);
        } catch {
          warnOnce(`${tag}: invalid regex for "${name}": ${raw}; skipping the rule.`);
          return;
        }
      } else {
        (match as any)[name] = raw;
      }
    }
    const attrs: Record<string, unknown> = {};
    for (const [name, raw] of Object.entries(rule)) {
      if (name === 'match' || raw === undefined) continue;
      const bad = checkAttribute(tag, name, raw);
      if (!bad) attrs[name] = raw;
    }
    out.push({ index, match, attrs, stripMatch: attrs.stripMatch === true });
  });
  return out;
}

/** Warns and returns true when the attribute cannot be used. */
function checkAttribute(tag: string, name: string, raw: unknown): boolean {
  if (!(RULE_ATTRIBUTES as readonly string[]).includes(name)) {
    warnOnce(`${tag}: unknown attribute "${name}"; skipping it.`);
    return true;
  }
  if (BOOLEAN_ATTRS.includes(name) && typeof raw !== 'boolean') {
    warnOnce(`${tag}: attribute "${name}" must be true or false; skipping it.`);
    return true;
  }
  if (STRING_ATTRS.includes(name) && typeof raw !== 'string') {
    warnOnce(`${tag}: attribute "${name}" must be a string; skipping it.`);
    return true;
  }
  if (name === 'helpText' && !isHelpTextMode(raw)) {
    warnOnce(`${tag}: attribute "helpText" must be 'below', 'popover' or 'none'; skipping it.`);
    return true;
  }
  if (name === 'attrs' && !isPlainObject(raw)) {
    warnOnce(`${tag}: attribute "attrs" must be an object; skipping it.`);
    return true;
  }
  if (name === 'order' && typeof raw !== 'number' && typeof raw !== 'string') {
    warnOnce(`${tag}: attribute "order" must be a number or text; skipping it.`);
    return true;
  }
  if (name === 'validation') {
    if (typeof raw !== 'string') {
      warnOnce(`${tag}: attribute "validation" must be a string; skipping it.`);
      return true;
    }
    try {
      new RegExp(raw);
    } catch {
      warnOnce(`${tag}: invalid regex for "validation": ${raw}; skipping it.`);
      return true;
    }
  }
  return false;
}

/** True when `validation` compiles. Warns once and returns false otherwise. */
export function isUsableValidation(source: unknown, where: string): source is string {
  if (typeof source !== 'string' || source === '') return false;
  try {
    new RegExp(source);
    return true;
  } catch {
    warnOnce(`${where}: invalid regex for "validation": ${source}; skipping it.`);
    return false;
  }
}

export type RuleHit = {
  rule: CompiledRule;
  /** Groups captured by the rule's own regex (index 0 is the whole match); undefined without a regex. */
  captures?: Array<string | undefined>;
};

/** Tests one compiled rule against a field's original values. All selectors are AND-ed. */
export function matchRule(rule: CompiledRule, t: MatchTarget): RuleHit | null {
  const m = rule.match;
  const results: Partial<Record<RegexSelector, RegExpExecArray>> = {};

  if (m.label !== undefined && (t.isDynamic || t.label !== m.label)) return null;
  if (m.component !== undefined && (t.isDynamic || t.componentName !== m.component)) return null;
  if (m.key !== undefined && (t.isDynamic || t.key !== m.key)) return null;
  if (m.type !== undefined && (t.isDynamic || t.type !== m.type.toUpperCase())) return null;
  if (m.dpp !== undefined && (!t.isDynamic || t.dppName === undefined || t.dppName.toLowerCase() !== m.dpp.toLowerCase())) {
    return null;
  }
  if (m.pack !== undefined && t.packName !== m.pack) return null;

  const regexAgainst: Array<[RegexSelector, string | undefined, boolean]> = [
    ['labelRegex', t.label, !t.isDynamic],
    ['helpTextRegex', t.helpText, true],
    ['componentRegex', t.componentName, !t.isDynamic],
    ['dppRegex', t.dppName, t.isDynamic],
  ];
  for (const [name, text, allowed] of regexAgainst) {
    const re = m[name];
    if (!re) continue;
    if (!allowed || text === undefined) return null;
    const hit = re.exec(text);
    if (!hit) return null;
    results[name] = hit;
  }

  for (const name of CAPTURE_ORDER) {
    if (m[name]) return { rule, captures: Array.from(results[name] as ArrayLike<string | undefined>) };
  }
  return { rule };
}

/**
 * Replaces `$1`, `$2`... in the text with the rule's captured groups. Without a regex in the
 * rule, or for a group the regex does not have, the text stays as written.
 */
export function substituteCaptures(text: string, captures?: Array<string | undefined>): string {
  if (!captures) return text;
  return text.replace(/\$(\d+)/g, (whole, n: string) => {
    const i = Number(n);
    return i < captures.length ? captures[i] ?? '' : whole;
  });
}

/** Reads `order`: a finite number, or text (after `$n` substitution) that parses to one. */
export function readOrder(raw: unknown, captures: Array<string | undefined> | undefined, tag: string): number | undefined {
  if (typeof raw === 'number') {
    if (Number.isFinite(raw)) return raw;
  } else if (typeof raw === 'string') {
    const text = substituteCaptures(raw, captures).trim();
    const n = text === '' ? NaN : Number(text);
    if (Number.isFinite(n)) return n;
    warnOnce(`${tag}: order "${raw}" gave "${text}", which is not a number; ignoring order.`);
    return undefined;
  }
  warnOnce(`${tag}: order "${String(raw)}" is not a number; ignoring order.`);
  return undefined;
}

/** Removes the first match of the regex from the text. Returns the text unchanged when it no longer matches. */
export function stripFirstMatch(text: string, re: RegExp): string {
  const m = re.exec(text);
  if (!m) return text;
  return text.slice(0, m.index) + text.slice(m.index + m[0].length);
}
