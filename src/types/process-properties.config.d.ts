/**
 * @file process-properties.config.d.ts
 * @typedef ProcessPropertiesConfig
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * @description
 * Configuration for process property and dynamic process property (DPP) settings.
 * It lives at the top level of boomiConfig as `processProperties`. Every option is
 * off until configured; an explicit option always wins over the `uiVersion` default.
 *
 * Rules are applied in array order. Every rule whose `match` fits a field applies;
 * different attributes combine, and for the same attribute the later rule wins.
 * Matching always uses the platform's original label, help text, component name and
 * DPP name, never a value changed by an earlier rule.
 *
 * A regex string may be written as `/pattern/flags`; otherwise it is case-sensitive.
 */
import type { InputHTMLAttributes } from 'react';

/** How help text is shown: under the field, in a "?" popover, or not at all. */
export type ProcessPropertyHelpTextMode = 'below' | 'popover' | 'none';

/** Which fields a rule applies to. Every selector is optional and they are AND-ed. An empty `match` applies to every field. */
export type ProcessPropertyRuleMatch = {
  /** Exact label (case-sensitive). Process properties only. */
  label?: string;
  /** Regex on the platform's label. Process properties only. */
  labelRegex?: string;
  /** Regex on the platform's help text. */
  helpTextRegex?: string;
  /** Exact component name (case-sensitive). Process properties only. */
  component?: string;
  /** Regex on the component name. Process properties only. */
  componentRegex?: string;
  /** Exact key (the property's id inside its component). Never matches a DPP. */
  key?: string;
  /** Exact DPP name, compared without case. Never matches a process property. */
  dpp?: string;
  /** Regex on the DPP name. Never matches a process property. */
  dppRegex?: string;
  /** Data type: STRING, NUMBER, BOOLEAN, DATE or PASSWORD (compared without case). Never matches a DPP. */
  type?: string;
  /** The integration pack's name, exact. */
  pack?: string;
};

/** What a rule does to the fields it matches. Every attribute is optional. */
export type ProcessPropertyRuleAttributes = {
  /** Replaces the shown label. `$1`, `$2`... take the groups captured by the rule's own regex. */
  label?: string;
  /** Hides the field. Its stored value is sent unchanged and it never blocks Save. Wins over `readOnly`. */
  hidden?: boolean;
  /** Shows the field but does not let the user change it. */
  readOnly?: boolean;
  /** The user must give their own value. Hidden and read-only fields are never required. */
  required?: boolean;
  /** Position inside a card: a number, or text such as `'$1'` that captures a number. Ordered fields come first, lowest first. */
  order?: number | string;
  /** Regex (plain pattern text) the value must match. */
  validation?: string;
  placeholder?: string;
  /** Removes the matched text from the text the rule's own regex matched (label, help text or DPP name). */
  stripMatch?: boolean;
  /** Help text display for this field. */
  helpText?: ProcessPropertyHelpTextMode;
  /** For fields with allowed values: also offer an "Other value" entry. */
  allowCustom?: boolean;
  inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode'];
  wrapClass?: string;
  labelClass?: string;
  inputClass?: string;
  helperClass?: string;
  errorClass?: string;
  /** Extra attributes spread onto the input element. */
  attrs?: Omit<
    InputHTMLAttributes<HTMLInputElement>,
    | 'id'
    | 'name'
    | 'type'
    | 'required'
    | 'readOnly'
    | 'value'
    | 'defaultValue'
    | 'onChange'
    | 'onBlur'
    | 'className'
    | 'placeholder'
    | 'pattern'
    | 'inputMode'
    | 'aria-invalid'
    | 'aria-describedby'
  >;
};

/** One rule: `match` picks the fields, the other keys are the attributes applied to them. */
export type ProcessPropertyRule = { match: ProcessPropertyRuleMatch } & ProcessPropertyRuleAttributes;

export type ProcessPropertiesConfig = {
  /** Rules, applied in array order. */
  rules?: ProcessPropertyRule[];
  /** Help text display for every field. Default: 'below' with the new look, 'none' with the old look. */
  helpText?: ProcessPropertyHelpTextMode;
  /** Show dynamic process properties. Default: on with the new look, off with the old look. */
  showDynamic?: boolean;
  /** Also show dynamic process properties of single-install packs (shared by every single-install pack in the environment). Default false. */
  showSingleInstallDynamic?: boolean;
  /** Show the line on each new-look card that says where its values come from. Default false. */
  showSource?: boolean;
  /**
   * New look: where the label sits, for every field on the Connections & Settings form (connection fields
   * and process properties). `'top'` puts it above the input (default); `'left'` puts it to the left of the
   * input on wide screens (the Use default toggle stays in its column on the right) and falls back to the
   * top on small screens. The old look ignores it.
   */
  labelPosition?: 'top' | 'left';
  /** Old look: heading of the single card. */
  title?: string;
  /** New look: per component (by component name) card options. */
  groups?: Record<string, { title?: string }>;
};
