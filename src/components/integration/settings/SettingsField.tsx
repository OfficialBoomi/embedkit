/**
 * @file SettingsField.tsx
 * @component SettingsField
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * @description
 * One process property or dynamic process property of the settings form. It draws what the
 * settings logic core decided (`ResolvedField`) and reports what the user does. It keeps no
 * state. Without a "?" button, notice or toggle, the old look renders the same markup as the
 * shared `Input` (label, control, helper, error) so existing styles keep working.
 */
import React from 'react';
import {
  SECRET_STORED_NOTE,
  SECRET_STORED_PLACEHOLDER,
  SET_BY_PROCESS_TEXT,
  sharedPropertyTooltip,
  USES_DEFAULT_TEXT,
  initialText,
  type FieldState,
  type ResolvedField,
} from '../../../processProperties';
import HelpPopover from './HelpPopover';
import SharedIcon from './SharedIcon';
import SecretInput from './SecretInput';
import { CheckboxInput, DateInput, SelectInput, TextInput } from './TypedInputs';
import { DIFFERS_NOTICE, SECRET_USES_DEFAULT_TEXT, USE_DEFAULT_LABEL, useDefaultLabel } from './texts';

export type SettingsFieldProps = {
  field: ResolvedField;
  /** What the user has done to the field. */
  state: FieldState;
  /** Error text of the field ('' when fine). */
  error: string;
  /** Unique id of the control; the label, help and error ids derive from it. */
  inputId: string;
  /** The `name` attribute of the control. */
  inputName: string;
  /** New look: control row with the Use default toggle, notices. Old look: today's markup. */
  newLook: boolean;
  /** New look: 'left' puts the label to the left of the input on wide screens. Default 'top'. */
  labelPosition?: 'top' | 'left';
  onText: (text: string) => void;
  onUseDefault: (on: boolean) => void;
  onBlur: () => void;
};

const SettingsField: React.FC<SettingsFieldProps> = ({
  field: f,
  state,
  error,
  inputId,
  inputName,
  newLook,
  labelPosition = 'top',
  onText,
  onUseDefault,
  onBlur,
}) => {
  const helperId = `${inputId}-help`;
  const errorId = `${inputId}-err`;
  const noteId = `${inputId}-note`;
  const labelId = `${inputId}-label`;
  const hasError = Boolean(error);
  const isDynamic = f.kind === 'dynamicProcessProperty';
  const secretStored = f.input === 'secret' && f.field.secretStored === true;
  const onDefault = f.showUseDefault && state.useDefault;
  const carried = initialText(f);
  const hasCarried = carried !== '';
  const differs = newLook && f.field.differs === true;

  // Help text: below the field, or in the popover next to the label.
  const showHelpBelow = f.helpTextMode === 'below' && Boolean(f.helpText);
  const popoverParagraphs: string[] = [];
  if (secretStored && !onDefault) popoverParagraphs.push(SECRET_STORED_NOTE);
  if (f.helpTextMode === 'popover' && f.helpText) popoverParagraphs.push(f.helpText);

  const describedBy =
    [showHelpBelow ? helperId : '', differs ? noteId : '', hasError ? errorId : ''].filter(Boolean).join(' ') || undefined;

  const inputClass = [
    'boomi-input w-full rounded-md p-2',
    f.readOnly ? 'boomi-input--readonly' : '',
    hasError ? 'boomi-input--error' : '',
    // New look: a width that fits the type (see the `--boomi-settings-input-max-width-*` variables).
    newLook ? `boomi-settings-input--${f.input}` : '',
    f.classes.inputClass ?? '',
  ]
    .join(' ')
    .trim();

  // What the control shows: the carried value while Use default is on, else the typed text.
  const shown = onDefault ? carried : state.text;
  const disabled = onDefault;

  let control: React.ReactNode;
  // The control is plain text (no input): the label has nothing to point at.
  let textOnly = false;
  const usesDefaultText = (text: string) => {
    textOnly = true;
    return (
      <span id={inputId} role="status" aria-labelledby={labelId} className="boomi-settings-usesdefault">
        {text}
      </span>
    );
  };
  const common = { id: inputId, name: inputName, required: f.required, invalid: hasError, describedBy, onBlur };
  const attrs = f.attrs as React.InputHTMLAttributes<HTMLInputElement> | undefined;

  if (f.input === 'secret' && onDefault && secretStored) {
    control = usesDefaultText(SECRET_USES_DEFAULT_TEXT);
  } else if (f.input === 'secret') {
    const placeholder = onDefault
      ? USES_DEFAULT_TEXT
      : f.placeholder ?? (secretStored ? SECRET_STORED_PLACEHOLDER : undefined);
    control = (
      <SecretInput
        {...common}
        required={f.required && !(secretStored && state.text.trim() === '')}
        ariaRequired={f.required}
        value={onDefault ? '' : state.text}
        onChange={onText}
        placeholder={placeholder}
        readOnly={f.readOnly}
        disabled={disabled}
        className={inputClass}
        pattern={f.pattern}
        inputMode={f.inputMode}
        attrs={attrs}
      />
    );
  } else if (onDefault && !hasCarried && (f.input === 'checkbox' || f.input === 'date' || f.input === 'select')) {
    control = usesDefaultText(USES_DEFAULT_TEXT);
  } else if (f.input === 'checkbox') {
    control = <CheckboxInput {...common} value={shown} onChange={onText} readOnly={f.readOnly} disabled={disabled} />;
  } else if (f.input === 'date') {
    control = (
      <DateInput
        {...common}
        className={inputClass}
        value={shown}
        onChange={onText}
        readOnly={f.readOnly}
        disabled={disabled}
        attrs={attrs}
      />
    );
  } else if (f.input === 'select') {
    control = (
      <SelectInput
        {...common}
        className={inputClass}
        options={f.selectOptions}
        value={shown}
        onChange={onText}
        allowCustom={f.allowCustom}
        readOnly={f.readOnly}
        disabled={disabled}
        attrs={attrs}
      />
    );
  } else {
    const placeholder = onDefault && !hasCarried ? USES_DEFAULT_TEXT : f.placeholder ?? (isDynamic ? SET_BY_PROCESS_TEXT : undefined);
    control = (
      <TextInput
        {...common}
        type={f.input === 'number' ? 'number' : 'text'}
        className={inputClass}
        value={shown}
        onChange={onText}
        placeholder={placeholder}
        pattern={f.pattern}
        inputMode={f.inputMode}
        readOnly={f.readOnly}
        disabled={disabled}
        attrs={attrs}
      />
    );
  }

  const labelEl = (
    <label id={newLook ? labelId : undefined} htmlFor={textOnly ? undefined : inputId} className={`boomi-form-label ${f.classes.labelClass ?? ''}`}>
      {f.label}
      {f.required && <span className="boomi-form-required">*</span>}
    </label>
  );
  const popover = <HelpPopover id={inputId} label={f.label} paragraphs={popoverParagraphs} />;
  const hasPopover = popoverParagraphs.length > 0;
  // Old look: one box that stands for the same key in several components.
  const sharedNames = f.sharedComponents && f.sharedComponents.length > 1 ? f.sharedComponents : null;
  const sharedIcon = sharedNames ? <SharedIcon id={inputId} text={sharedPropertyTooltip(sharedNames)} /> : null;

  const toggle = f.showUseDefault ? (
    <label className="boomi-settings-usedefault">
      <input
        type="checkbox"
        checked={state.useDefault}
        aria-label={useDefaultLabel(f.label)}
        onChange={(e) => onUseDefault(e.target.checked)}
      />
      {USE_DEFAULT_LABEL}
    </label>
  ) : null;

  return (
    <div
      className={[
        newLook ? 'boomi-settings-field' : '',
        newLook && labelPosition === 'left' ? 'boomi-settings-field--label-left' : '',
        f.classes.wrapClass ?? '',
      ]
        .join(' ')
        .trim()}
    >
      {hasPopover || sharedIcon || newLook ? (
        <div className="boomi-settings-labelrow">
          {labelEl}
          {sharedIcon}
          {popover}
        </div>
      ) : (
        labelEl
      )}

      {newLook ? (
        <div className="boomi-settings-control">
          {control}
          {toggle}
        </div>
      ) : (
        control
      )}

      {showHelpBelow && (
        <p id={helperId} className={`boomi-form-helper ${f.classes.helperClass ?? ''}`}>
          {f.helpText}
        </p>
      )}

      {differs && (
        <p id={noteId} className="boomi-settings-note boomi-settings-note--info" role="note">
          {DIFFERS_NOTICE}
        </p>
      )}

      {hasError && (
        <p id={errorId} className={`boomi-form-error ${f.classes.errorClass ?? ''}`}>
          {error}
        </p>
      )}
    </div>
  );
};

export default SettingsField;
