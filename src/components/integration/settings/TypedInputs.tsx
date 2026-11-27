/**
 * @file TypedInputs.tsx
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * @description
 * Presentational inputs of the settings form: text or number box, checkbox, date and select
 * (with an optional "Other value" entry). They hold no form state; the caller passes the text and
 * gets the new text back. A date works on `YYYY-MM-DD` text only, a checkbox on 'true' or 'false'.
 */
import React, { useState } from 'react';
import type { SelectOption } from '../../../processProperties';
import { CUSTOM_VALUE_WARNING, OTHER_VALUE_LABEL, OTHER_VALUE_PLACEHOLDER } from './texts';

type InputAttrs = React.InputHTMLAttributes<HTMLInputElement>;

type Common = {
  id: string;
  name: string;
  /** Full class list of the control (`boomi-input ...`). */
  className: string;
  disabled?: boolean;
  readOnly?: boolean;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  onBlur?: () => void;
};

export type TextInputProps = Common & {
  type: 'text' | 'number';
  value: string;
  onChange: (text: string) => void;
  placeholder?: string;
  pattern?: string;
  inputMode?: InputAttrs['inputMode'];
  attrs?: InputAttrs;
};

export const TextInput: React.FC<TextInputProps> = ({
  id,
  name,
  type,
  className,
  value,
  onChange,
  onBlur,
  placeholder,
  pattern,
  inputMode,
  attrs,
  disabled,
  readOnly,
  required,
  invalid,
  describedBy,
}) => (
  <input
    id={id}
    name={name}
    type={type}
    required={required}
    readOnly={readOnly}
    disabled={disabled}
    placeholder={placeholder}
    pattern={pattern}
    inputMode={inputMode}
    onBlur={onBlur}
    aria-invalid={invalid || undefined}
    aria-describedby={describedBy}
    className={className}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    {...(attrs || {})}
  />
);

export type CheckboxInputProps = Omit<Common, 'className'> & {
  /** 'true' means ticked; anything else is not. */
  value: string;
  onChange: (text: 'true' | 'false') => void;
};

export const CheckboxInput: React.FC<CheckboxInputProps> = ({
  id,
  name,
  value,
  onChange,
  onBlur,
  disabled,
  readOnly,
  required,
  invalid,
  describedBy,
}) => (
  <input
    id={id}
    name={name}
    type="checkbox"
    className="boomi-settings-checkbox"
    checked={value === 'true'}
    disabled={disabled || readOnly}
    required={required}
    onBlur={onBlur}
    aria-invalid={invalid || undefined}
    aria-describedby={describedBy}
    onChange={(e) => onChange(e.target.checked ? 'true' : 'false')}
  />
);

export type DateInputProps = Common & {
  /** The picked local day, `YYYY-MM-DD`, or ''. */
  value: string;
  onChange: (day: string) => void;
  attrs?: InputAttrs;
};

export const DateInput: React.FC<DateInputProps> = ({
  id,
  name,
  className,
  value,
  onChange,
  onBlur,
  attrs,
  disabled,
  readOnly,
  required,
  invalid,
  describedBy,
}) => (
  <input
    id={id}
    name={name}
    type="date"
    required={required}
    disabled={disabled || readOnly}
    onBlur={onBlur}
    aria-invalid={invalid || undefined}
    aria-describedby={describedBy}
    className={className}
    value={value}
    onChange={(e) => onChange(e.target.value)}
    {...(attrs || {})}
  />
);

const OTHER = '__boomi_other__';

export type SelectInputProps = Common & {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  /** Also offer the "Other value" entry with a free text box and a soft warning. */
  allowCustom: boolean;
  attrs?: InputAttrs;
};

/** A strict list (labels shown, values saved), optionally with an "Other value" entry. */
export const SelectInput: React.FC<SelectInputProps> = ({
  id,
  name,
  className,
  options,
  value,
  onChange,
  onBlur,
  allowCustom,
  attrs,
  disabled,
  readOnly,
  required,
  invalid,
  describedBy,
}) => {
  const known = options.some((o) => o.value === value);
  const [custom, setCustom] = useState<boolean>(allowCustom && value !== '' && !known);
  const [customText, setCustomText] = useState<string>(known ? '' : value);
  const showCustom = allowCustom && custom;
  const selectValue = showCustom ? OTHER : value;

  return (
    <>
      <select
        id={id}
        name={name}
        required={required}
        disabled={disabled || readOnly}
        onBlur={onBlur}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={className}
        value={selectValue}
        onChange={(e) => {
          const next = e.target.value;
          if (next === OTHER) {
            setCustom(true);
            return;
          }
          setCustom(false);
          onChange(next);
        }}
      >
        {value === '' && !showCustom && <option value="" disabled hidden />}
        {!known && value !== '' && !showCustom && <option value={value}>{value}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {allowCustom && <option value={OTHER}>{OTHER_VALUE_LABEL}</option>}
      </select>
      {showCustom && (
        <>
          <input
            type="text"
            className={className}
            aria-label={OTHER_VALUE_PLACEHOLDER}
            placeholder={OTHER_VALUE_PLACEHOLDER}
            value={customText}
            disabled={disabled || readOnly}
            onBlur={onBlur}
            onChange={(e) => {
              setCustomText(e.target.value);
              onChange(e.target.value);
            }}
            {...(attrs || {})}
          />
          <p className="boomi-settings-note" role="note">
            {CUSTOM_VALUE_WARNING}
          </p>
        </>
      )}
    </>
  );
};
