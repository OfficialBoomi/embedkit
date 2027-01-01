/**
 * @file ConnectorForm.tsx
 * @component ConnectorForm
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * @description
 * A forwardRef functional component that renders input fields for each connection and
 * process property in the provided Boomi `EnvExtMinimal` (combined per-environment view).
 * It manages internal state for form values, validation errors, and tracks encrypted
 * field modifications. Exposes `validateAndSubmit` and `validateAndBuild` on the ref for
 * external validation and form submission.
 *
 * Connections are drawn and validated as always. Process properties and dynamic process
 * properties come from the settings logic core (`src/processProperties`): the old look (one
 * card, text boxes) is the default, and the new look (one card per component, typed inputs,
 * Use default) is chosen by `components[componentKey].uiVersion`.
 */

import {
  useImperativeHandle,
  forwardRef,
  useMemo,
  useState,
  useEffect,
} from 'react';
import React from 'react';
import { AiOutlineLock } from 'react-icons/ai';
import { usePlugin } from '../../context/pluginContext';
import { UIFieldError, EnvExtMinimal } from '@boomi/embedkit-sdk';
import AjaxLoader from '../ui/AjaxLoader';
import Input from '../ui/Input';
import labelMaker from '../../utils/labelMaker';
import Button from '../ui/Button';
import Notification from '../ui/Notification';
import logger from '../../logger.service';
import {
  DEFAULT_PROPERTIES_TITLE,
  buildSaveBody,
  initialFieldState,
  initialFormState,
  resolveSettings,
  validateAll,
  validateField,
  type FieldState,
  type FormState,
  type ResolvedField,
} from '../../processProperties';
import SettingsCard from './settings/SettingsCard';
import SettingsField from './settings/SettingsField';

/**
 * @type ConnectorFormSubmit
 *
 * @description
 * What `validateAndBuild` returns once the form is valid: the records to save plus what changed.
 */
export type ConnectorFormSubmit = {
  combinedEdited: EnvExtMinimal[];
  /** A connection or a setting changed. */
  hasChanges: boolean;
  /** Some connection field value differs from the loaded one (an untouched stored secret is not a change). */
  connectionChanged: boolean;
  updatedProperties: Array<{ componentId: string; key: string }>;
  updatedDynamicPropertyNames: string[];
};

/**
 * @type ConnectorFormRef
 *
 * @description
 * Type for the forwarded ref methods exposed by the ConnectorForm component.
 */
export type ConnectorFormRef = {
  validateAndSubmit: () => EnvExtMinimal[] | null;
  validateAndBuild: () => ConnectorFormSubmit | null;
};

type EncryptedTracking = Record<string, Record<string, boolean>>;

interface ConnectorFormProps {
  extensions: EnvExtMinimal[];
  onAuthConnection: (connectionId: string, fieldId: string) => void;
  authBusy?: Record<string, boolean>;
  authConnected?: Record<string, boolean>;
  authMessage?: Record<string, string | null>;
  propertiesName?: string;
  /** Key of the component whose `uiVersion` decides the look of the settings. */
  componentKey?: string;
  /** The integration pack's name, for the `pack` rule selector. */
  packName?: string;
}

const STORED_PLACEHOLDER = '••••• (stored)';

/** Shown in an empty connection field that keeps the platform default. */
const USES_DEFAULT_PLACEHOLDER = 'Uses the default';

/**
 * A connection field that arrives using the platform default and holds no value of its own is optional:
 * the customer may leave it empty and it keeps its default, as with "Use Default?" on Boomi's own screen.
 * A field without `useDefault: true` (an older server, or a real override) stays required.
 */
const keepsDefault = (field: { useDefault?: boolean; value?: string; encryptedValueSet?: boolean }): boolean =>
  field.useDefault === true && !field.encryptedValueSet && !(field.value ?? '').trim();

const safeId = (s: string): string => s.replace(/[^a-zA-Z0-9_-]/g, '_');

const ConnectorForm = forwardRef<ConnectorFormRef, ConnectorFormProps>(
  ({ extensions, onAuthConnection, authBusy, authConnected, authMessage, propertiesName, componentKey, packName }, ref) => {
    const { boomiConfig } = usePlugin();
    const [formValues, setFormValues] = useState<Record<string, Record<string, string>>>({});
    const [formErrors, setFormErrors] = useState<Record<string, Record<string, string>>>({});
    const [encryptedTouched, setEncryptedTouched] = useState<EncryptedTracking>({});
    const [connectionErrors, setConnectionErrors] = useState<Record<string, string>>({});
    const [isTokenSet, setTokenSet] = useState<boolean>(false);
    const [fieldState, setFieldState] = useState<FormState>({});
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const processPropertiesName = propertiesName || DEFAULT_PROPERTIES_TITLE;

    // Process properties and dynamic process properties: decided by the settings core.
    const settings = useMemo(
      () =>
        resolveSettings(extensions, boomiConfig, componentKey ?? '', {
          packName,
          defaultTitle: processPropertiesName,
        }),
      [extensions, boomiConfig, componentKey, packName, processPropertiesName]
    );
    const settingsFields = settings.result.fields;
    const newLook = settings.result.options.newLook;
    // `processProperties.labelPosition: 'left'` also lines up the connection fields with the settings fields.
    const leftModifier = newLook && settings.result.options.labelPosition === 'left' ? ' boomi-connector-field--label-left' : '';

    useEffect(() => {
      const newFormValues: Record<string, Record<string, string>> = {};
      const newFormErrors: Record<string, Record<string, string>> = {};
      const newEncryptedTouched: Record<string, Record<string, boolean>> = {};
      const newConnectionErrors: Record<string, string> = {};

      extensions.forEach((extension) => {
        const connections = extension.connections?.connection ?? [];
        connections.forEach((conn) => {
          const connId = conn.id;
          if (!connId) return;

          newFormValues[connId] = {};
          newFormErrors[connId] = {};
          newEncryptedTouched[connId] = {};

          let anyFieldHasError = false;
          let firstConnErrorMsg: string | undefined;

          const connUi = (conn as any).__ui as UIFieldError | undefined;
          if (connUi?.message?.trim()) {
            anyFieldHasError = true;
            firstConnErrorMsg = connUi.message.trim();
          }

          (conn.field ?? []).forEach((field) => {
            const ui = (field as any).__ui as UIFieldError | undefined;

            const uiMsg = typeof ui?.message === 'string' ? ui.message.trim() : '';
            const hasUiError = Boolean(ui?.invalid) || Boolean(uiMsg);
            if (hasUiError) {
              anyFieldHasError = true;
              if (!firstConnErrorMsg) firstConnErrorMsg = uiMsg || 'Validation Error.';
            }

            const fieldId =
              (field as any).id ??
              (field as any)['@id'] ??
              (field as any).name ??
              (field as any)['@name'];

            if (!fieldId) return;

            const defaultValue = field.encryptedValueSet ? STORED_PLACEHOLDER : field.value ?? '';
            newFormValues[connId][fieldId] = defaultValue;
            const fieldErr = hasUiError ? (uiMsg || 'Validation Error.') : '';
            newFormErrors[connId][fieldId] = fieldErr;
            newEncryptedTouched[connId][fieldId] = false;

            const skipClientSecretValidation = fieldId.includes('accessToken');

            if (skipClientSecretValidation && defaultValue !== '') {
              setTokenSet(true);
            }
          });

          newConnectionErrors[connId] = anyFieldHasError
            ? (firstConnErrorMsg ?? 'Validation Error.')
            : '';
        });
      });

      setFormValues(newFormValues);
      setFormErrors(newFormErrors);
      setEncryptedTouched(newEncryptedTouched);
      setConnectionErrors(newConnectionErrors);
      setFieldState(initialFormState(settingsFields));
      setFieldErrors({});
      // The settings fields follow `extensions`; the form state is rebuilt only when the records change.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [extensions]);

    /** What the user has done to a settings field; a field with no entry is unchanged. */
    const stateOf = (f: ResolvedField): FieldState => fieldState[f.uid] ?? initialFieldState(f);

    const effectiveState = (): FormState => ({ ...initialFormState(settingsFields), ...fieldState });

    /** True when this connection field may stay empty and keep its platform default. */
    const isOptional = (groupId: string, fieldId: string): boolean => {
      for (const ext of extensions) {
        for (const conn of ext.connections?.connection ?? []) {
          if (conn.id !== groupId) continue;
          const found = (conn.field ?? []).find((f) => f.id === fieldId);
          if (found) return keepsDefault(found);
        }
      }
      return false;
    };

    const validateAndBuild = (): ConnectorFormSubmit | null => {
      let isValid = true;
      const newErrors: Record<string, Record<string, string>> = {};

      for (const groupId in formValues) {
        for (const fieldId in formValues[groupId]) {
          const value = formValues[groupId][fieldId];
          const errorMessage: string[] = [];

          const isEncrypted = extensions.some((ext) =>
            ext.connections?.connection?.some(
              (conn) =>
                conn.id === groupId &&
                (conn.field ?? []).some(
                  (field) => field.id === fieldId && field.encryptedValueSet
                )
            )
          );

          const wasEncryptedAndUntouched =
            isEncrypted &&
            value === STORED_PLACEHOLDER &&
            !encryptedTouched[groupId]?.[fieldId];

          const skipClientSecretValidation = fieldId.includes('accessToken');
          const optionalAndEmpty = !value.trim() && isOptional(groupId, fieldId);

          if (skipClientSecretValidation && isEncrypted && encryptedTouched[groupId]?.[fieldId]) {
            setTokenSet(true);
          }

          if (
            !skipClientSecretValidation &&
            !value.trim() &&
            !wasEncryptedAndUntouched &&
            !optionalAndEmpty
          ) {
            isValid = false;
            errorMessage.push('is required.');
          }

          const regex = boomiConfig?.form?.connectorForm?.[fieldId]?.validation;
          if (regex && !wasEncryptedAndUntouched && !skipClientSecretValidation && !optionalAndEmpty) {
            try {
              const regexObj = new RegExp(regex);
              if (!regexObj.test(value)) {
                isValid = false;
                errorMessage.push('is invalid.');
              }
            } catch (e) {
              logger.warn(`Invalid regex for ${fieldId}: ${regex}`);
            }
          }

          if (errorMessage.length) {
            if (!newErrors[groupId]) newErrors[groupId] = {};
            newErrors[groupId][fieldId] = errorMessage.join(' ');
          }
        }
      }

      const state = effectiveState();
      const propertyErrors = validateAll(settingsFields, state);

      setFormErrors(newErrors);
      setFieldErrors(propertyErrors);
      if (!isValid || Object.keys(propertyErrors).length > 0) return null;

      let connectionChanged = false;
      const connectionsByRecord: Array<{ connection: any[] }> = extensions.map((extension) => {
        const updatedConnections =
          (extension.connections?.connection ?? []).map((conn) => {
            const connId = conn.id;
            if (!connId) return conn;

            const updatedFields =
              (conn.field ?? []).map((field) => {
                const fieldId = field.id;
                if (!fieldId) return field;

                const userModified = encryptedTouched[connId]?.[fieldId];
                const currentValue = formValues[connId]?.[fieldId] ?? '';

                // An empty field that keeps the platform default is sent back exactly as it came.
                if (keepsDefault(field) && !currentValue.trim()) return field;

                const shouldSubmitValue =
                  !field.encryptedValueSet || userModified;

                const value = shouldSubmitValue
                  ? currentValue
                  : field.value ?? '';

                // An untouched stored secret is not a change; any other value is compared with the loaded one.
                const changed = field.encryptedValueSet
                  ? Boolean(userModified) && currentValue !== STORED_PLACEHOLDER
                  : currentValue !== (field.value ?? '');
                if (changed) connectionChanged = true;

                return { ...field, value, useDefault: false };
              });

            return { ...conn, field: updatedFields };
          });
        return { connection: updatedConnections };
      });

      const body = buildSaveBody({
        records: extensions as any,
        fields: settingsFields,
        state,
        connections: connectionsByRecord,
      });

      return {
        combinedEdited: body.combinedEdited as unknown as EnvExtMinimal[],
        hasChanges: connectionChanged || body.hasChanges,
        connectionChanged,
        updatedProperties: body.updatedProperties,
        updatedDynamicPropertyNames: body.updatedDynamicPropertyNames,
      };
    };

    useImperativeHandle(ref, () => ({
      validateAndSubmit: () => validateAndBuild()?.combinedEdited ?? null,
      validateAndBuild,
    }));

    const handleFieldChange = (groupId: string, fieldId: string, value: string) => {
      setFormValues((prev) => ({
        ...prev,
        [groupId]: {
          ...prev[groupId],
          [fieldId]: value,
        },
      }));

      setFormErrors((prev) => ({
        ...prev,
        [groupId]: {
          ...prev[groupId],
          [fieldId]: '',
        },
      }));

      if (value !== STORED_PLACEHOLDER) {
        setEncryptedTouched((prev) => ({
          ...prev,
          [groupId]: {
            ...(prev[groupId] ?? {}),
            [fieldId]: true,
          },
        }));
      }
    };

    const handleFieldBlur = (groupId: string, fieldId: string, value: string) => {
      const regex = boomiConfig?.form?.connectorForm?.[fieldId]?.validation;
      let errorMessage = '';

      const isEncrypted = extensions.some((ext) =>
        ext.connections?.connection?.some(
          (conn) =>
            conn.id === groupId &&
            (conn.field ?? []).some(
              (field) => field.id === fieldId && field.encryptedValueSet
            )
        )
      );

      const wasEncryptedAndUntouched =
        isEncrypted && value === STORED_PLACEHOLDER && !encryptedTouched[groupId]?.[fieldId];

      const skipClientSecretValidation =
        fieldId.includes('clientSecret') || fieldId.includes('accessToken');

      const optionalAndEmpty = !value.trim() && isOptional(groupId, fieldId);

      if (!skipClientSecretValidation && !value.trim() && !wasEncryptedAndUntouched && !optionalAndEmpty) {
        errorMessage = 'is required.';
      } else if (regex && !wasEncryptedAndUntouched && !skipClientSecretValidation && !optionalAndEmpty) {
        try {
          const regexObj = new RegExp(regex);
          if (!regexObj.test(value)) {
            errorMessage = 'is invalid.';
          }
        } catch {}
      }

      setFormErrors((prev) => ({
        ...prev,
        [groupId]: {
          ...prev[groupId],
          [fieldId]: errorMessage,
        },
      }));
    };

    /** Settings field edits: the error clears while the user edits; it is judged again on blur and on submit. */
    const clearFieldError = (uid: string) =>
      setFieldErrors((prev) => {
        if (!(uid in prev)) return prev;
        const { [uid]: _gone, ...rest } = prev;
        return rest;
      });

    const handleSettingsChange = (f: ResolvedField, patch: Partial<FieldState>) => {
      setFieldState((prev) => ({
        ...prev,
        [f.uid]: { ...(prev[f.uid] ?? initialFieldState(f)), ...patch, touched: true },
      }));
      clearFieldError(f.uid);
    };

    const handleSettingsBlur = (f: ResolvedField) => {
      const message = validateField(f, stateOf(f), { onBlur: true });
      setFieldErrors((prev) => {
        if (message) return { ...prev, [f.uid]: message };
        if (!(f.uid in prev)) return prev;
        const { [f.uid]: _gone, ...rest } = prev;
        return rest;
      });
    };

    /**
     * Ids of the settings controls. The old look keeps today's ids (`processPropForm-combined-<key>`);
     * it has one box per key, so they stay unique. The form keys everything by the box's uid; the
     * core applies an edit to every component folded into the box.
     */
    const controlNames = (f: ResolvedField): { id: string; name: string } => {
      if (newLook) {
        return { id: `boomi-pp-${safeId(f.uid)}`, name: (f.kind === 'processProperty' ? f.field.key : f.field.name) ?? f.uid };
      }
      if (f.kind !== 'processProperty') {
        const name = f.field.name ?? f.uid;
        return { id: `processPropForm-dynamic-${name}`, name };
      }
      const key = f.field.key ?? '';
      const group = f.field.legacy ? f.field.componentId ?? 'combined' : 'combined';
      return { id: `processPropForm-${group}-${key}`, name: key };
    };

    return (
      <div className="boomi-connector">
        {extensions.map((extension, extIndex) => {
          const connections = extension.connections?.connection ?? [];
          const cards = settings.result.records.find((r) => r.recordIndex === extIndex)?.cards ?? [];

          return (
            <div key={extIndex} className="boomi-connector-group">
              {connections.map((connection, connIndex) => {
                const connId = connection.id;
                if (!connId) return null;
                const connErrorMsg = connectionErrors?.[connId] || '';
                const connErrorId = `conn-error-${(extension.environmentId || 'env')}-${connId}`
                  .replace(/[^a-zA-Z0-9_-]/g, '_');

                return (
                  <React.Fragment key={connId}>
                    <div
                      key={`conn-${connIndex}`}
                      className={[
                        'boomi-connector-section',
                        connErrorMsg ? 'boomi-connector-section--error' : '',
                      ].join(' ').trim()}
                      data-connid={connId}
                      aria-invalid={connErrorMsg ? true : undefined}
                      aria-describedby={connErrorMsg ? connErrorId : undefined}
                    >
                      <h3
                        className={[
                          'boomi-connector-heading',
                          connErrorMsg ? 'boomi-connector-heading--error' : '',
                        ].join(' ').trim()}
                      >
                        {connection.name || connId}
                      </h3>

                      {(connection.field ?? []).map((field, fieldIndex) => {
                        const fieldId = field.id;
                        if (!fieldId) return null;

                        const isClientSecret = fieldId.includes('clientSecret');
                        const isAccessToken = fieldId.includes('accessToken');

                        const value = formValues?.[connId]?.[fieldId] ?? '';
                        const fieldErr = formErrors?.[connId]?.[fieldId] ?? '';
                        const effectiveError = connErrorMsg ? '' : fieldErr;

                        const labelText = labelMaker(fieldId) || fieldId;
                        const fieldType = field.usesEncryption || isClientSecret ? 'password' : 'text';

                        const key = `${connId}:${fieldId}`;
                        const busy = !!authBusy?.[key];
                        const connected = !!authConnected?.[key];
                        const message = authMessage?.[key] ?? null;
                        const isConnected = connected || isTokenSet;

                        return (
                          <React.Fragment key={fieldId}>
                            {isAccessToken ? (
                              <div
                                key={`field-${fieldIndex}`}
                                className={`boomi-connector-field flex flex-col items-start space-y-2${leftModifier}${leftModifier ? ' boomi-connector-field--action' : ''}`}
                              >
                                {busy ? (
                                  <div className="mt-2" aria-live="polite">
                                    <AjaxLoader message={message ?? 'Authorizing…'} inline align="start" />
                                  </div>
                                ) : (
                                  <>
                                    {isConnected ? (
                                      <Notification
                                        type="Success"
                                        message={message ?? 'Connection is authenticated.'}
                                      />
                                    ) : (
                                      <Notification
                                        type="Warning"
                                        message={message ?? 'Connection is not authenticated.'}
                                      />
                                    )}

                                    <Button
                                      toggle={false}
                                      primary={!isConnected}
                                      showIcon
                                      label={isConnected ? 'Re-Authenticate' : 'Authenticate'}
                                      isLoading={busy}
                                      disabled={busy}
                                      icon={<AiOutlineLock className="w-5 h-5" />}
                                      buttonClass={isConnected ? 'boomi-btn-success' : undefined}
                                      onClick={() => onAuthConnection(connId, fieldId)}
                                    />
                                  </>
                                )}
                              </div>
                            ) : (
                              <div key={`field-${fieldIndex}`} className={`boomi-connector-field${leftModifier}`}>
                                <Input
                                  type={fieldType}
                                  formName={`connectionForm-${connId}`}
                                  inputName={fieldId}
                                  label={labelText}
                                  required={!isClientSecret && !keepsDefault(field)}
                                  placeholder={keepsDefault(field) ? USES_DEFAULT_PLACEHOLDER : undefined}
                                  value={value}
                                  error={effectiveError}
                                  readOnly={false}
                                  onChange={(e) => handleFieldChange(connId, fieldId, e.target.value)}
                                  onBlur={(e) => handleFieldBlur(connId, fieldId, e.target.value)}
                                />
                              </div>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>

                    {connErrorMsg && (
                      <p
                        id={connErrorId}
                        className="boomi-form-error"
                        role="alert"
                        aria-live="polite"
                      >
                        {connErrorMsg}
                      </p>
                    )}
                  </React.Fragment>
                );
              })}

              {cards.map((card) => (
                <SettingsCard key={card.id} card={card} newLook={newLook}>
                  {card.fields.map((f) => {
                    const names = controlNames(f);
                    return (
                      <div key={f.uid} className="boomi-connector-field">
                        <SettingsField
                          field={f}
                          state={stateOf(f)}
                          error={fieldErrors[f.uid] ?? ''}
                          inputId={names.id}
                          inputName={names.name}
                          newLook={newLook}
                          labelPosition={settings.result.options.labelPosition}
                          onText={(text) => handleSettingsChange(f, { text })}
                          onUseDefault={(useDefault) => handleSettingsChange(f, { useDefault })}
                          onBlur={() => handleSettingsBlur(f)}
                        />
                      </div>
                    );
                  })}
                </SettingsCard>
              ))}
            </div>
          );
        })}
      </div>
    );
  }
);

ConnectorForm.displayName = 'ConnectorForm';
export default ConnectorForm;
