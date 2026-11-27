import { createRef } from 'react';
import { render, act } from '@testing-library/react';
import ConnectorForm, { type ConnectorFormRef, type ConnectorFormSubmit } from '../../../components/integration/ConnectorForm';
import { ctx } from './ctx';
import { COMPONENT_KEY } from '../../processProperties/fixtures';

export { ctx };

/** A connection with one plain field and one stored secret. */
export const connection = (id = 'conn-1') => ({
  id,
  name: 'Source REST',
  field: [
    { id: 'url', value: 'https://example.test' },
    { id: 'password', encryptedValueSet: true, usesEncryption: true, value: '' },
  ],
});

/** Renders the form with a plugin config and returns the ref helpers. */
export function mount(records: any[], boomiConfig: any, props: Record<string, unknown> = {}) {
  ctx.boomiConfig = boomiConfig;
  const ref = createRef<ConnectorFormRef>();
  const view = render(
    <ConnectorForm
      ref={ref}
      extensions={records as any}
      onAuthConnection={() => {}}
      componentKey={COMPONENT_KEY}
      {...(props as any)}
    />
  );
  const build = (): ConnectorFormSubmit | null => {
    let out: ConnectorFormSubmit | null = null;
    act(() => {
      out = ref.current!.validateAndBuild();
    });
    return out;
  };
  const submit = () => {
    let out: any = null;
    act(() => {
      out = ref.current!.validateAndSubmit();
    });
    return out;
  };
  return { ref, view, build, submit, container: view.container };
}

/** The `edit` carried by the field with this id in a built record, or undefined. */
export function editOf(submit: ConnectorFormSubmit, fieldId: string) {
  for (const rec of submit.combinedEdited as any[]) {
    const f = (rec.fields ?? []).find((x: any) => x.id === fieldId);
    if (f) return f.edit;
  }
  return undefined;
}
