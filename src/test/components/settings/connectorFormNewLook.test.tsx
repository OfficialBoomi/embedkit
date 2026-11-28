import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';

vi.mock('../../../context/pluginContext', async () => {
  const { ctx } = await import('./ctx');
  return { usePlugin: () => ctx };
});

import { mount, editOf } from './harness';
import { NEW, cfgFor, dpp, pp, record } from '../../processProperties/fixtures';
import { resetWarnings, storedDateToLocalDay, localDayToStoredDate } from '../../../processProperties';

beforeEach(() => resetWarnings());

const REGION = [
  { label: 'United States', value: 'us' },
  { label: 'Europe', value: 'eu' },
];

describe('new look: cards', () => {
  const rec = record([
    pp('c1', 'a', { label: 'Tenant', componentName: 'Orders', value: 'x', processIds: ['p1'] }),
    pp('c2', 'b', { label: 'Retries', componentName: 'Billing', processIds: ['p2'] }),
  ]);

  it('draws one card per component with the component name as title and no source line', () => {
    const { container } = mount([rec], cfgFor(NEW));
    const titles = Array.from(container.querySelectorAll('.boomi-settings-card .boomi-connector-heading')).map((h) => h.textContent);
    expect(titles).toEqual(['Orders', 'Billing']);
    expect(container.querySelector('.boomi-settings-source')).toBeNull();
  });

  it('uses a configured card title and shows the source line only with showSource', () => {
    const cfg = cfgFor(NEW, { groups: { Orders: { title: 'Order settings' } }, showSource: true });
    const { container } = mount([rec], cfg);
    const titles = Array.from(container.querySelectorAll('.boomi-settings-card .boomi-connector-heading')).map((h) => h.textContent);
    expect(titles).toEqual(['Order settings', 'Billing']);
    const sources = Array.from(container.querySelectorAll('.boomi-settings-source')).map((s) => s.textContent);
    expect(sources).toEqual(['Process Property component · used by 1 process', 'Process Property component · used by 1 process']);
    expect(sources.join(' ')).not.toMatch(/p1|p2/);
  });

  it('shows the dynamic section source line as a count of processes', () => {
    const r = record([dpp('DPP_Run', { processIds: ['p1', 'p2'] })]);
    const { container } = mount([r], cfgFor(NEW, { showSource: true }));
    const text = container.querySelector('.boomi-settings-source')!.textContent!;
    expect(text).toBe('Dynamic process properties · used by 2 processes');
    expect(text).not.toMatch(/p1|p2/);
  });

  it('requires nothing unless a rule says so', () => {
    const { container, build } = mount([rec], cfgFor(NEW));
    expect(container.querySelector('.boomi-form-required')).toBeNull();
    expect(build()).not.toBeNull();
  });

  it('shows help text below the field by default', () => {
    const r = record([pp('c1', 'a', { label: 'Tenant', helpText: 'Your tenant name.' })]);
    const { container } = mount([r], cfgFor(NEW));
    expect(container.querySelector('p.boomi-form-helper')!.textContent).toBe('Your tenant name.');
  });
});

describe('new look: typed inputs', () => {
  it('uses a number input for NUMBER', () => {
    const r = record([pp('c1', 'n', { label: 'Batch', dataType: 'NUMBER', value: '250', useDefault: false })]);
    mount([r], cfgFor(NEW));
    const box = screen.getByLabelText('Batch') as HTMLInputElement;
    expect(box.type).toBe('number');
    expect(box.value).toBe('250');
  });

  it('uses a checkbox for BOOLEAN and saves true or false', () => {
    const r = record([pp('c1', 'f', { id: 'pp:c1:f', label: 'Enabled', dataType: 'BOOLEAN', value: 'true', useDefault: false })]);
    const { build } = mount([r], cfgFor(NEW));
    const box = screen.getByLabelText('Enabled') as HTMLInputElement;
    expect(box.type).toBe('checkbox');
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    expect(box.checked).toBe(false);
    expect(editOf(build()!, 'pp:c1:f')).toEqual({ value: 'false' });
    fireEvent.click(box);
    expect(build()!.hasChanges).toBe(false);
  });

  it('shows a date as its local day and saves a picked day as local midnight in UTC', () => {
    const stored = '2026-03-15T12:00:00Z';
    const r = record([pp('c1', 'd', { id: 'pp:c1:d', label: 'Start', dataType: 'DATE', value: stored, useDefault: false })]);
    const { build } = mount([r], cfgFor(NEW));
    const box = screen.getByLabelText('Start') as HTMLInputElement;
    expect(box.type).toBe('date');
    expect(box.value).toBe(storedDateToLocalDay(stored));
    expect(build()!.hasChanges).toBe(false);
    fireEvent.change(box, { target: { value: '2026-04-02' } });
    expect(editOf(build()!, 'pp:c1:d')).toEqual({ value: localDayToStoredDate('2026-04-02') });
  });

  it('draws a strict select: labels shown, values saved, no Other value', () => {
    const r = record([
      pp('c1', 'r', { id: 'pp:c1:r', label: 'Region', allowedValues: REGION, value: 'us', useDefault: false }),
    ]);
    const { build } = mount([r], cfgFor(NEW));
    const select = screen.getByLabelText('Region') as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['United States', 'Europe']);
    expect(select.value).toBe('us');
    fireEvent.change(select, { target: { value: 'eu' } });
    expect(editOf(build()!, 'pp:c1:r')).toEqual({ value: 'eu' });
  });

  it('adds an Other value entry with a soft warning when allowCustom is set', () => {
    const r = record([
      pp('c1', 'r', { id: 'pp:c1:r', label: 'Region', allowedValues: REGION, value: 'us', useDefault: false }),
    ]);
    const cfg = cfgFor(NEW, { rules: [{ match: { key: 'r' }, allowCustom: true }] });
    const { build } = mount([r], cfg);
    const select = screen.getByLabelText('Region') as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.textContent)).toEqual(['United States', 'Europe', 'Other value']);
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.change(select, { target: { value: '__boomi_other__' } });
    expect(screen.getByRole('note').textContent).toContain('Not one of the listed values');
    fireEvent.change(screen.getByLabelText('Your own value'), { target: { value: 'apac' } });
    expect(editOf(build()!, 'pp:c1:r')).toEqual({ value: 'apac', allowCustom: true });
    // A listed value stays a plain value.
    fireEvent.change(select, { target: { value: 'eu' } });
    expect(editOf(build()!, 'pp:c1:r')).toEqual({ value: 'eu' });
  });

  it('opens a stored custom value in the Other value box', () => {
    const r = record([
      pp('c1', 'r', { label: 'Region', allowedValues: REGION, value: 'apac', useDefault: false }),
    ]);
    const cfg = cfgFor(NEW, { rules: [{ match: { key: 'r' }, allowCustom: true }] });
    mount([r], cfg);
    expect((screen.getByLabelText('Your own value') as HTMLInputElement).value).toBe('apac');
    expect(screen.getByRole('note')).toBeInTheDocument();
  });
});

describe('new look: Use default', () => {
  const field = (extra: Record<string, unknown>) => pp('c1', 'k', { id: 'pp:c1:k', label: 'Tenant', ...extra });

  it('shows the carried value greyed with the toggle on', () => {
    mount([record([field({ value: 'alpha', useDefault: true })])], cfgFor(NEW));
    const box = screen.getByLabelText('Tenant') as HTMLInputElement;
    expect(box.value).toBe('alpha');
    expect(box.disabled).toBe(true);
    expect((screen.getByLabelText(/^Use default for/) as HTMLInputElement).checked).toBe(true);
  });

  it('shows "Uses the default" when the record carries no value', () => {
    mount([record([field({ useDefault: true })])], cfgFor(NEW));
    expect((screen.getByLabelText('Tenant') as HTMLInputElement).placeholder).toBe('Uses the default');
  });

  it('shows the text for a checkbox, date or select with no carried value', () => {
    const r = record([
      pp('c1', 'f', { label: 'Flag', dataType: 'BOOLEAN', useDefault: true }),
      pp('c1', 'd', { label: 'Day', dataType: 'DATE', useDefault: true }),
      pp('c1', 's', { label: 'Pick', allowedValues: REGION, useDefault: true }),
    ]);
    const { container } = mount([r], cfgFor(NEW));
    expect(container.querySelectorAll('.boomi-settings-usesdefault')).toHaveLength(3);
    // Only the three Use default toggles are inputs: the carried-value controls are text.
    expect(container.querySelectorAll('input')).toHaveLength(3);
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(3);
  });

  it('enables the field when switched off and writes the box text as the own value', () => {
    const { build } = mount([record([field({ value: 'alpha', useDefault: true })])], cfgFor(NEW));
    expect(build()!.hasChanges).toBe(false);
    fireEvent.click(screen.getByLabelText(/^Use default for/));
    const box = screen.getByLabelText('Tenant') as HTMLInputElement;
    expect(box.disabled).toBe(false);
    expect(box.value).toBe('alpha');
    expect(editOf(build()!, 'pp:c1:k')).toEqual({ value: 'alpha' });
    fireEvent.change(box, { target: { value: 'beta' } });
    expect(editOf(build()!, 'pp:c1:k')).toEqual({ value: 'beta' });
  });

  it('writes nothing when switched off over an empty box that stays empty', () => {
    const { build } = mount([record([field({ useDefault: true })])], cfgFor(NEW));
    fireEvent.click(screen.getByLabelText(/^Use default for/));
    expect(build()!.hasChanges).toBe(false);
  });

  it('writes useDefault true when switched on', () => {
    const { build } = mount([record([field({ value: 'alpha', useDefault: false })])], cfgFor(NEW));
    fireEvent.click(screen.getByLabelText(/^Use default for/));
    expect((screen.getByLabelText('Tenant') as HTMLInputElement).disabled).toBe(true);
    expect(editOf(build()!, 'pp:c1:k')).toEqual({ useDefault: true });
  });

  it('has no toggle on a required field, and an empty value blocks Save', () => {
    const cfg = cfgFor(NEW, { rules: [{ match: { key: 'k' }, required: true }] });
    const { container, build } = mount([record([field({ useDefault: true })])], cfg);
    expect(screen.queryByLabelText(/^Use default for/)).toBeNull();
    expect(build()).toBeNull();
    expect(container.querySelector('p.boomi-form-error')!.textContent).toBe('is required.');
    fireEvent.change(screen.getByLabelText(/^Tenant/), { target: { value: 'x' } });
    expect(build()).not.toBeNull();
  });

  it('never blocks Save for a hidden or read-only field a rule marks required', () => {
    const r = record([
      pp('c1', 'h', { label: 'Hidden one' }),
      pp('c1', 'ro', { label: 'Locked', useDefault: false }),
    ]);
    const cfg = cfgFor(NEW, {
      rules: [
        { match: { key: 'h' }, hidden: true, required: true },
        { match: { key: 'ro' }, readOnly: true, required: true },
      ],
    });
    const { build } = mount([r], cfg);
    expect(screen.queryByLabelText('Hidden one')).toBeNull();
    expect((screen.getByLabelText('Locked') as HTMLInputElement).readOnly).toBe(true);
    expect(build()).not.toBeNull();
  });
});

describe('new look: values that differ and dynamic properties', () => {
  it('shows the generic notice where values differ between processes', () => {
    const r = record([pp('c1', 'k', { label: 'Charlie', differs: true, processIds: ['p1', 'p2'], useDefault: false })]);
    const { container } = mount([r], cfgFor(NEW));
    expect(container.querySelector('.boomi-settings-note')!.textContent).toBe(
      'This value differs between processes. A change here applies to all of them.'
    );
    expect(screen.getByLabelText('Charlie').getAttribute('aria-describedby')).toContain('-note');
  });

  it('draws the dynamic section after the cards with the process placeholder', () => {
    const r = record([pp('c1', 'k', { label: 'Tenant', componentName: 'Orders' }), dpp('DPP_Run', { value: 'nightly' }), dpp('DPP_Empty')]);
    const { container, build } = mount([r], cfgFor(NEW));
    const headings = Array.from(container.querySelectorAll('.boomi-connector-heading')).map((h) => h.textContent);
    expect(headings).toEqual(['Orders', 'Dynamic Process Properties']);
    expect((screen.getByLabelText('DPP_Run') as HTMLInputElement).value).toBe('nightly');
    expect((screen.getByLabelText('DPP_Empty') as HTMLInputElement).placeholder).toBe('Set by the process');
    expect(screen.queryAllByLabelText(/^Use default for/)).toHaveLength(1);
    expect(build()).not.toBeNull();
    fireEvent.change(screen.getByLabelText('DPP_Empty'), { target: { value: 'v' } });
    expect(build()!.updatedDynamicPropertyNames).toEqual(['DPP_Empty']);
  });

  it('carries the shared warning when single-install dynamic values are shown', () => {
    const r = record([dpp('DPP_Shared', { shared: true, processIds: [''] })]);
    expect(mount([r], cfgFor(NEW)).container.textContent).not.toContain('DPP_Shared');
    const on = mount([r], cfgFor(NEW, { showSingleInstallDynamic: true }));
    expect(within(on.container).getByRole('note').textContent).toBe(
      'These values are shared by every single-install integration in this environment. Changing one changes it for all of them.'
    );
  });

  it('has no warning on a section that holds no shared values', () => {
    const r = record([dpp('DPP_Plain')]);
    const { container } = mount([r], cfgFor(NEW));
    expect(container.querySelector('.boomi-settings-note--warn')).toBeNull();
  });
});
