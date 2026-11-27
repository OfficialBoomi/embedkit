/**
 * @file SecretInput.tsx
 * @component SecretInput
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * @description
 * A password box with an eye button. The box holds only what the user typed, so the eye can
 * never reveal a stored secret: a stored secret is an empty box with a placeholder.
 */
import React, { useState } from 'react';
import { AiOutlineEye, AiOutlineEyeInvisible } from 'react-icons/ai';
import { HIDE_TYPED_LABEL, SHOW_TYPED_LABEL } from './texts';

export type SecretInputProps = {
  id: string;
  name: string;
  /** What the user typed ('' when untouched). */
  value: string;
  onChange: (text: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  required?: boolean;
  /** Announced as required without the HTML `required` attribute (which would match :invalid). */
  ariaRequired?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  className: string;
  pattern?: string;
  inputMode?: React.InputHTMLAttributes<HTMLInputElement>['inputMode'];
  attrs?: React.InputHTMLAttributes<HTMLInputElement>;
};

const SecretInput: React.FC<SecretInputProps> = ({
  id,
  name,
  value,
  onChange,
  onBlur,
  placeholder,
  required,
  ariaRequired,
  readOnly,
  disabled,
  invalid,
  describedBy,
  className,
  pattern,
  inputMode,
  attrs,
}) => {
  const [shown, setShown] = useState(false);
  return (
    <div className="boomi-settings-secret">
      <input
        id={id}
        name={name}
        type={shown ? 'text' : 'password'}
        autoComplete="new-password"
        required={required}
        aria-required={ariaRequired || undefined}
        readOnly={readOnly}
        disabled={disabled}
        placeholder={placeholder}
        pattern={pattern}
        inputMode={inputMode}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={className}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        {...(attrs || {})}
      />
      <button
        type="button"
        className="boomi-settings-eye"
        aria-label={shown ? HIDE_TYPED_LABEL : SHOW_TYPED_LABEL}
        disabled={disabled}
        onClick={() => setShown((v) => !v)}
      >
        {shown ? <AiOutlineEyeInvisible aria-hidden="true" /> : <AiOutlineEye aria-hidden="true" />}
      </button>
    </div>
  );
};

export default SecretInput;
