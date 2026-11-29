import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';

vi.mock('../../../context/pluginContext', async () => {
  const { ctx } = await import('./ctx');
  return { usePlugin: () => ctx };
});

import { mount, connection } from './harness';
import { cfgFor, dpp, pp, record } from '../../processProperties/fixtures';
import { resetWarnings } from '../../../processProperties';

beforeEach(() => resetWarnings());

// The markup of today's form (the version before the settings work) for this record of an older server.
const TODAY = `<div class="boomi-connector">
<div class="boomi-connector-group">
<div class="boomi-connector-section" data-connid="conn-1">
<h3 class="boomi-connector-heading">Source REST</h3>
<div class="boomi-connector-field">
<div class="">
<label for="connectionForm-conn-1-url" class="boomi-form-label ">Url<span class="boomi-form-required">*</span>
</label>
<input id="connectionForm-conn-1-url" required="" class="boomi-input w-full rounded-md p-2" type="text" value="https://example.test" name="url">
</div>
</div>
</div>
<div class="boomi-connector-section">
<h3 class="boomi-connector-heading">Process Properties</h3>
<div class="boomi-connector-field">
<div class="">
<label for="processPropForm-combined-k1" class="boomi-form-label ">Tenant<span class="boomi-form-required">*</span>
</label>
<input id="processPropForm-combined-k1" required="" class="boomi-input w-full rounded-md p-2" type="text" value="alpha" name="k1">
</div>
</div>
<div class="boomi-connector-field">
<div class="">
<label for="processPropForm-combined-k2" class="boomi-form-label ">Region<span class="boomi-form-required">*</span>
</label>
<input id="processPropForm-combined-k2" required="" class="boomi-input w-full rounded-md p-2" type="text" value="" name="k2">
</div>
</div>
</div>
</div>
</div>`;

const olderServerRecord = () => ({
  id: 'rec-1',
  environmentId: 'env-1',
  extensionGroupId: 'grp-1',
  connections: { connection: [{ id: 'conn-1', name: 'Source REST', field: [{ id: 'url', value: 'https://example.test' }] }] },
  processProperties: {
    ProcessProperty: [
      {
        id: 'combined',
        name: 'Process Properties',
        ProcessPropertyValue: [
          { key: 'k1', label: 'Tenant', value: 'alpha' },
          { key: 'k2', label: 'Region', value: '' },
        ],
      },
    ],
  },
});

const labelsOf = (c: HTMLElement) => Array.from(c.querySelectorAll('label.boomi-form-label')).map((l) => l.textContent);

describe('old look', () => {
  it('renders the same structure and classes as today for a record of an older server', () => {
    const { container } = mount([olderServerRecord()], {});
    expect(container.innerHTML.replace(/></g, '>\n<')).toBe(TODAY);
  });

  it('keeps the same markup with a uiVersion that asks for the new look on an older server', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = mount([olderServerRecord()], cfgFor('1.10.0'));
    expect(container.innerHTML.replace(/></g, '>\n<')).toBe(TODAY);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('shows today\'s error texts on blur and on submit', () => {
    const cfg = { form: { connectorForm: { k1: { validation: '^[0-9]+$' } } } };
    const { container, build } = mount([olderServerRecord()], cfg);
    fireEvent.blur(container.querySelector('input[name="k2"]')!);
    expect(container.querySelector('#processPropForm-combined-k2-err')!.textContent).toBe('is required.');
    expect(build()).toBeNull();
    expect(container.querySelector('#processPropForm-combined-k1-err')!.textContent).toBe('is invalid.');
    expect(container.querySelector('#processPropForm-combined-k2-err')!.textContent).toBe('is required.');
  });

  it('draws a record of a newer server as one card with text boxes and asterisks', () => {
    const rec = record([
      pp('c1', 'a', { label: 'Tenant', componentName: 'Orders', value: 'x', dataType: 'STRING' }),
      pp('c2', 'b', { label: 'Retries', componentName: 'Billing', value: '3', dataType: 'NUMBER' }),
      pp('c2', 'flag', { label: 'Enabled', componentName: 'Billing', value: 'true', dataType: 'BOOLEAN' }),
    ]);
    const { container } = mount([rec], cfgFor(undefined));
    expect(container.querySelectorAll('.boomi-connector-section')).toHaveLength(1);
    expect(container.querySelector('.boomi-connector-heading')!.textContent).toBe('Process Properties');
    expect(labelsOf(container)).toEqual(['Tenant*', 'Retries*', 'Enabled*']);
    const inputs = Array.from(container.querySelectorAll('input')) as HTMLInputElement[];
    expect(inputs.map((i) => i.type)).toEqual(['text', 'text', 'text']);
    expect(container.querySelector('.boomi-settings-card')).toBeNull();
    expect(container.querySelector('.boomi-settings-usedefault')).toBeNull();
  });

  it('uses the propertiesName heading, and processProperties.title overrides it', () => {
    const rec = record([pp('c1', 'a', { label: 'Tenant', value: 'x' })]);
    const a = mount([rec], cfgFor(undefined), { propertiesName: 'Agent Properties' });
    expect(a.container.querySelector('.boomi-connector-heading')!.textContent).toBe('Agent Properties');
    a.view.unmount();
    const b = mount([rec], cfgFor(undefined, { title: 'Settings' }), { propertiesName: 'Agent Properties' });
    expect(b.container.querySelector('.boomi-connector-heading')!.textContent).toBe('Settings');
  });

  it('applies rules: hidden fields are not drawn, read-only is, order and labels follow', () => {
    const rec = record([
      pp('c1', 'a', { label: 'Alpha', value: '1' }),
      pp('c1', 'b', { label: '_Internal', value: '2' }),
      pp('c1', 'c', { label: 'Gamma', value: '3' }),
      pp('c1', 'd', { label: 'Delta', value: '4' }),
    ]);
    const cfg = cfgFor(undefined, {
      rules: [
        { match: { labelRegex: '^_' }, hidden: true },
        { match: { key: 'c' }, order: 1, label: 'Renamed', readOnly: true },
        { match: { key: 'd' }, required: false },
      ],
    });
    const { container } = mount([rec], cfg);
    expect(labelsOf(container)).toEqual(['Renamed', 'Alpha*', 'Delta']);
    const readOnly = container.querySelector('input[name="c"]') as HTMLInputElement;
    expect(readOnly.readOnly).toBe(true);
    expect(readOnly.className).toContain('boomi-input--readonly');
  });

  it('shows help text only when the help text mode says so', () => {
    const rec = record([pp('c1', 'a', { label: 'Tenant', value: 'x', helpText: 'Your tenant name.' })]);
    expect(mount([rec], cfgFor(undefined)).container.textContent).not.toContain('Your tenant name.');
    const below = mount([rec], cfgFor(undefined, { helpText: 'below' }));
    expect(below.container.querySelector('p.boomi-form-helper')!.textContent).toBe('Your tenant name.');
    below.view.unmount();
    const pop = mount([rec], cfgFor(undefined, { helpText: 'popover' }));
    expect(pop.container.querySelector('p.boomi-form-helper')).toBeNull();
    expect(screen.getByRole('button', { name: 'Help for Tenant' })).toBeInTheDocument();
  });

  it('shows dynamic properties only with showDynamic, never required, with the process placeholder', () => {
    const rec = record([pp('c1', 'a', { label: 'Tenant', value: 'x' }), dpp('DPP_Run')]);
    expect(mount([rec], cfgFor(undefined)).container.textContent).not.toContain('DPP_Run');
    const on = mount([rec], cfgFor(undefined, { showDynamic: true }));
    const headings = Array.from(on.container.querySelectorAll('.boomi-connector-heading')).map((h) => h.textContent);
    expect(headings).toEqual(['Process Properties', 'Dynamic Process Properties']);
    const box = on.container.querySelector('input[name="DPP_Run"]') as HTMLInputElement;
    expect(box.placeholder).toBe('Set by the process');
    expect(box.required).toBe(false);
    expect(on.build()).not.toBeNull();
  });
});
