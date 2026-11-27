import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';

vi.mock('../../../context/pluginContext', async () => {
  const { ctx } = await import('./ctx');
  return { usePlugin: () => ctx };
});

import { mount, connection, editOf } from './harness';
import { NEW, cfgFor, dpp, pp, record } from '../../processProperties/fixtures';
import { resetWarnings } from '../../../processProperties';

beforeEach(() => resetWarnings());

const withConnection = (fields: any[]) => record(fields, { connections: { connection: [connection()] } });

describe('validateAndBuild', () => {
  const fields = () => [
    pp('c1', 'a', { id: 'pp:c1:a', label: 'Tenant', componentName: 'Orders', value: 'x', useDefault: false }),
    dpp('DPP_Run'),
  ];

  it('reports no change on an untouched form', () => {
    const { build } = mount([withConnection(fields())], cfgFor(NEW));
    const out = build()!;
    expect(out.hasChanges).toBe(false);
    expect(out.connectionChanged).toBe(false);
    expect(out.updatedProperties).toEqual([]);
    expect(out.updatedDynamicPropertyNames).toEqual([]);
    expect(out.combinedEdited).toHaveLength(1);
  });

  it('lists a changed property and a changed dynamic property, not the connection', () => {
    const { build } = mount([withConnection(fields())], cfgFor(NEW));
    fireEvent.change(screen.getByLabelText('Tenant'), { target: { value: 'y' } });
    fireEvent.change(screen.getByLabelText('DPP_Run'), { target: { value: 'nightly' } });
    const out = build()!;
    expect(out.hasChanges).toBe(true);
    expect(out.connectionChanged).toBe(false);
    expect(out.updatedProperties).toEqual([{ componentId: 'c1', key: 'a' }]);
    expect(out.updatedDynamicPropertyNames).toEqual(['DPP_Run']);
    expect(editOf(out, 'pp:c1:a')).toEqual({ value: 'y' });
  });

  it('flags a changed connection field, but not an untouched stored connection secret', () => {
    const { build, container } = mount([withConnection(fields())], cfgFor(NEW));
    expect(build()!.connectionChanged).toBe(false);
    fireEvent.change(container.querySelector('input[name="url"]')!, { target: { value: 'https://other.test' } });
    const out = build()!;
    expect(out.connectionChanged).toBe(true);
    expect(out.hasChanges).toBe(true);
    expect(out.updatedProperties).toEqual([]);
    const sent = (out.combinedEdited[0] as any).connections.connection[0].field;
    expect(sent.map((f: any) => [f.id, f.value])).toEqual([['url', 'https://other.test'], ['password', '']]);
  });

  it('flags a retyped connection secret', () => {
    const { build, container } = mount([withConnection(fields())], cfgFor(NEW));
    fireEvent.change(container.querySelector('input[name="password"]')!, { target: { value: 'new-secret' } });
    expect(build()!.connectionChanged).toBe(true);
  });

  it('returns null and shows errors when a required field is empty; validateAndSubmit follows', () => {
    const cfg = cfgFor(NEW, { rules: [{ match: { key: 'a' }, required: true }] });
    const r = record([pp('c1', 'a', { label: 'Tenant' })]);
    const { build, submit, container } = mount([r], cfg);
    expect(build()).toBeNull();
    expect(submit()).toBeNull();
    expect(container.querySelector('p.boomi-form-error')!.textContent).toBe('is required.');
    fireEvent.change(screen.getByLabelText(/^Tenant/), { target: { value: 'v' } });
    expect(container.querySelector('p.boomi-form-error')).toBeNull();
    expect(submit()).toHaveLength(1);
  });

  it('blocks on an invalid value from a rule regex and clears the error while editing', () => {
    const cfg = cfgFor(NEW, { rules: [{ match: { key: 'a' }, validation: '^[0-9]+$' }] });
    const r = record([pp('c1', 'a', { label: 'Tenant', value: 'abc', useDefault: false })]);
    const { build, container } = mount([r], cfg);
    const box = screen.getByLabelText('Tenant');
    fireEvent.blur(box);
    expect(container.querySelector('p.boomi-form-error')!.textContent).toBe('is invalid.');
    fireEvent.change(box, { target: { value: '12' } });
    expect(container.querySelector('p.boomi-form-error')).toBeNull();
    expect(build()).not.toBeNull();
  });

  it('shows only "is required." on blur of an empty required field with a pattern, both on submit', () => {
    const cfg = cfgFor(NEW, { rules: [{ match: { key: 'a' }, required: true, validation: '^[0-9]+$' }] });
    const { build, container } = mount([record([pp('c1', 'a', { label: 'Tenant' })])], cfg);
    fireEvent.blur(screen.getByLabelText(/^Tenant/));
    expect(container.querySelector('p.boomi-form-error')!.textContent).toBe('is required.');
    expect(build()).toBeNull();
    expect(container.querySelector('p.boomi-form-error')!.textContent).toBe('is required. is invalid.');
  });

  it('keeps the old shape for a record of an older server', () => {
    const old = {
      id: 'rec-old',
      environmentId: 'env-1',
      extensionGroupId: 'grp-1',
      connections: { connection: [] },
      processProperties: { ProcessProperty: [{ id: 'combined', name: 'Process Properties', ProcessPropertyValue: [{ key: 'k', label: 'K', value: 'v' }] }] },
    };
    const { build } = mount([old], {});
    const out = build()!;
    expect(out.hasChanges).toBe(false);
    expect((out.combinedEdited[0] as any).processProperties.ProcessProperty[0].ProcessPropertyValue[0]).toEqual({ key: 'k', label: 'K', value: 'v', useDefault: false });
    fireEvent.change(screen.getByLabelText(/^K/), { target: { value: 'w' } });
    const changed = build()!;
    expect(changed.hasChanges).toBe(true);
    expect(changed.updatedProperties).toEqual([{ componentId: 'combined', key: 'k' }]);
  });
});

describe('property fields and the old form config', () => {
  const rec = () => record([pp('c1', 'k', { label: 'Platform label', value: 'x', useDefault: false })]);
  const alias = {
    wrapClass: 'alias-wrap',
    labelClass: 'alias-label',
    inputClass: 'alias-input',
    placeholder: 'alias placeholder',
    validation: '^x$',
    attrs: { 'data-alias': 'yes' },
  };

  it('applies the old config path when no rule sets the attribute', () => {
    const cfg = { ...cfgFor(NEW), form: { 'processPropForm-combined': { k: { label: 'Alias label', ...alias } } } };
    const { container } = mount([rec()], cfg);
    const box = screen.getByLabelText('Alias label') as HTMLInputElement;
    expect(box.placeholder).toBe('alias placeholder');
    expect(box.getAttribute('pattern')).toBe('^x$');
    expect(box.className).toContain('alias-input');
    expect(box.getAttribute('data-alias')).toBe('yes');
    expect(container.querySelector('.alias-wrap')).not.toBeNull();
    expect(container.querySelector('label.alias-label')).not.toBeNull();
  });

  it('lets a rule beat the old config path for the same attribute', () => {
    const cfg = {
      ...cfgFor(NEW, {
        rules: [{ match: { key: 'k' }, label: 'Rule label', placeholder: 'rule placeholder', inputClass: 'rule-input', attrs: { 'data-rule': 'yes' } }],
      }),
      form: { 'processPropForm-combined': { k: { label: 'Alias label', ...alias } } },
    };
    mount([rec()], cfg);
    expect(screen.queryByLabelText('Alias label')).toBeNull();
    const box = screen.getByLabelText('Rule label') as HTMLInputElement;
    expect(box.placeholder).toBe('rule placeholder');
    expect(box.className).toContain('rule-input');
    expect(box.className).not.toContain('alias-input');
    expect(box.getAttribute('data-rule')).toBe('yes');
    expect(box.getAttribute('data-alias')).toBeNull();
    // Attributes the rule does not set still come from the old path.
    expect(box.getAttribute('pattern')).toBe('^x$');
  });
});
