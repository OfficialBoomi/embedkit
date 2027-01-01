import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent } from '@testing-library/react';

vi.mock('../../../context/pluginContext', async () => {
  const { ctx } = await import('./ctx');
  return { usePlugin: () => ctx };
});

import { mount } from './harness';
import { NEW, OLD, cfgFor, record } from '../../processProperties/fixtures';
import { resetWarnings } from '../../../processProperties';

beforeEach(() => resetWarnings());

// A connection with: a field that has its own value, fields that use the platform default and hold no value,
// a secret that uses the default, and a field from an older server (no `useDefault`).
type F = { id: string; value?: string; useDefault?: boolean; usesEncryption?: boolean; encryptedValueSet?: boolean };
type Conn = { id: string; name: string; field: F[] };
type Built = { connections: { connection: Array<{ field: F[] }> } };

const conn = (): Conn => ({
  id: 'conn-1',
  name: 'Kafka',
  field: [
    { id: 'bootstrap_servers', value: 'broker:9092', useDefault: false },
    { id: 'service_principal', useDefault: true },
    { id: 'private_certificate', useDefault: true },
    { id: 'password', useDefault: true, usesEncryption: true },
    { id: 'consumer_group' },
  ],
});
const rec = (c: Conn = conn()) => record([], { connections: { connection: [c] } });
const sentFields = (out: { combinedEdited: unknown[] }): F[] => (out.combinedEdited[0] as Built).connections.connection[0].field;
const marker = (container: HTMLElement, id: string) =>
  container.querySelector(`label[for="connectionForm-conn-1-${id}"] .boomi-form-required`);
const input = (container: HTMLElement, id: string) =>
  container.querySelector(`input[name="${id}"]`) as HTMLInputElement;

describe('connection fields that keep the platform default', () => {
  it('shows no required marker and a placeholder on a blank field that uses the default', () => {
    const { container } = mount([rec()], cfgFor(NEW));
    expect(marker(container, 'service_principal')).toBeNull();
    expect(marker(container, 'private_certificate')).toBeNull();
    expect(marker(container, 'password')).toBeNull();
    expect(input(container, 'service_principal').placeholder).toBe('Uses the default');
  });

  it('keeps a field with its own value, and a field from an older server, required', () => {
    const { container } = mount([rec()], cfgFor(NEW));
    expect(marker(container, 'bootstrap_servers')).not.toBeNull();
    expect(marker(container, 'consumer_group')).not.toBeNull();
    expect(input(container, 'bootstrap_servers').placeholder).toBe('');
    expect(input(container, 'consumer_group').placeholder).toBe('');
  });

  it('lets Save pass with those fields empty, and sends them back exactly as they came', () => {
    const { build } = mount([rec({ ...conn(), field: conn().field.filter((f) => f.id !== 'consumer_group') })], cfgFor(NEW));
    const out = build()!;
    expect(out).not.toBeNull();
    expect(out.connectionChanged).toBe(false);
    const sent = sentFields(out);
    for (const id of ['service_principal', 'private_certificate', 'password']) {
      const f = sent.find((x) => x.id === id);
      expect(f?.useDefault).toBe(true);
      expect(f?.value).toBeUndefined();
    }
  });

  it('still blocks Save on an empty field that must be filled, with the same message', () => {
    const { build, container } = mount([rec()], cfgFor(NEW));
    expect(build()).toBeNull();
    expect(container.querySelector('p.boomi-form-error')!.textContent).toBe('is required.');
    expect(container.querySelectorAll('p.boomi-form-error')).toHaveLength(1);
  });

  it('does not flag a blank default field on blur, but still flags a blank required one', () => {
    const { container } = mount([rec()], cfgFor(NEW));
    fireEvent.blur(input(container, 'service_principal'));
    expect(container.querySelector('p.boomi-form-error')).toBeNull();
    fireEvent.blur(input(container, 'consumer_group'));
    expect(container.querySelector('p.boomi-form-error')!.textContent).toBe('is required.');
  });

  it('skips a configured pattern while the field is blank, and applies it once a value is typed', () => {
    const cfg = { ...cfgFor(NEW), form: { connectorForm: { service_principal: { validation: '^[a-z]+$' } } } };
    const c = { ...conn(), field: conn().field.filter((f) => f.id !== 'consumer_group') };
    const { build, container } = mount([rec(c)], cfg);
    expect(build()).not.toBeNull();
    fireEvent.change(input(container, 'service_principal'), { target: { value: 'ABC' } });
    expect(build()).toBeNull();
    expect(container.querySelector('p.boomi-form-error')!.textContent).toBe('is invalid.');
  });

  it('treats a typed value as an override, and clearing it as a return to the default', () => {
    const c = { ...conn(), field: conn().field.filter((f) => f.id !== 'consumer_group') };
    const { build, container } = mount([rec(c)], cfgFor(NEW));
    fireEvent.change(input(container, 'service_principal'), { target: { value: 'kafka' } });
    let out = build()!;
    expect(out.connectionChanged).toBe(true);
    expect(sentFields(out).find((f) => f.id === 'service_principal')).toMatchObject({ value: 'kafka', useDefault: false });
    fireEvent.change(input(container, 'service_principal'), { target: { value: '' } });
    out = build()!;
    expect(out).not.toBeNull();
    expect(out.connectionChanged).toBe(false);
    expect(sentFields(out).find((f) => f.id === 'service_principal')).toMatchObject({ useDefault: true });
  });

  it('keeps a secret that is already stored required to be left untouched, not blanked', () => {
    const c = {
      ...conn(),
      field: [{ id: 'password', encryptedValueSet: true, usesEncryption: true, useDefault: false }],
    };
    const { build, container } = mount([rec(c)], cfgFor(NEW));
    expect(marker(container, 'password')).not.toBeNull();
    const out = build()!;
    expect(out).not.toBeNull();
    expect(out.connectionChanged).toBe(false);
  });

  it('behaves the same in the old look', () => {
    const { container, build } = mount(
      [rec({ ...conn(), field: conn().field.filter((f) => f.id !== 'consumer_group') })],
      cfgFor(OLD)
    );
    expect(marker(container, 'service_principal')).toBeNull();
    expect(build()).not.toBeNull();
  });
});
