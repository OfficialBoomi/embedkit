import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../context/pluginContext', async () => {
  const { ctx } = await import('./ctx');
  // usePluginOptional: the Authenticate row of an OAuth connection reads it
  return { usePlugin: () => ctx, usePluginOptional: () => ctx };
});

import { mount, connection } from './harness';
import { NEW, COMPONENT_KEY, cfgFor, pp, record } from '../../processProperties/fixtures';
import { resetWarnings, resolveOptions } from '../../../processProperties';

beforeEach(() => resetWarnings());

const read = (rel: string) => readFileSync(resolve(__dirname, '../../../', rel), 'utf8');
const css = read('main.css');

const fields = () =>
  record([
    pp('c1', 't', { label: 'Text', dataType: 'STRING', value: 'x', useDefault: false }),
    pp('c1', 'f', { label: 'Flag', dataType: 'BOOLEAN', value: 'true', useDefault: false }),
  ]);

describe('processProperties.labelPosition', () => {
  it("is 'top' unless 'left' is asked for in the new look", () => {
    expect(resolveOptions(cfgFor(NEW), COMPONENT_KEY).labelPosition).toBe('top');
    expect(resolveOptions(cfgFor(NEW, { labelPosition: 'left' }), COMPONENT_KEY).labelPosition).toBe('left');
    expect(resolveOptions(cfgFor(NEW, { labelPosition: 'right' as never }), COMPONENT_KEY).labelPosition).toBe('top');
  });

  it('is ignored in the old look and with an older server', () => {
    expect(resolveOptions(cfgFor(undefined, { labelPosition: 'left' }), COMPONENT_KEY).labelPosition).toBe('top');
    const legacy = resolveOptions(cfgFor(NEW, { labelPosition: 'left' }), COMPONENT_KEY, { legacyServer: true });
    expect(legacy.labelPosition).toBe('top');
  });

  it("marks every new-look field with the left class only for 'left'", () => {
    const left = mount([fields()], cfgFor(NEW, { labelPosition: 'left' }));
    expect(left.container.querySelectorAll('.boomi-settings-field').length).toBe(2);
    expect(left.container.querySelectorAll('.boomi-settings-field--label-left').length).toBe(2);
    left.view.unmount();

    const top = mount([fields()], cfgFor(NEW));
    expect(top.container.querySelector('.boomi-settings-field--label-left')).toBeNull();
    top.view.unmount();
  });

  it('adds no class and no field wrapper in the old look', () => {
    const { container } = mount([fields()], cfgFor(undefined, { labelPosition: 'left' }));
    expect(container.querySelector('.boomi-settings-field')).toBeNull();
    expect(container.innerHTML).not.toContain('label-left');
  });

  it('keeps the label, the input and the toggle in the same order for both positions', () => {
    const left = mount([fields()], cfgFor(NEW, { labelPosition: 'left' }));
    const order = (c: HTMLElement) =>
      Array.from(c.querySelector('.boomi-settings-field')!.querySelectorAll('label, input')).map((e) => e.tagName + (e.className.includes('usedefault') ? ':toggle' : ''));
    const leftOrder = order(left.container);
    left.view.unmount();
    const top = mount([fields()], cfgFor(NEW));
    expect(order(top.container)).toEqual(leftOrder);
  });
});

const withConnections = () =>
  record(
    [pp('c1', 't', { label: 'Text', dataType: 'STRING', value: 'x', useDefault: false })],
    {
      connections: {
        connection: [
          connection(),
          { id: 'oauth-1', name: 'OAuth', field: [{ id: 'accessToken', value: '' }] },
        ],
      },
    }
  );

describe('labelPosition on the connection fields', () => {
  it("marks each connection field row, and the Authenticate row, only for 'left' in the new look", () => {
    const left = mount([withConnections()], cfgFor(NEW, { labelPosition: 'left' }));
    // url and password inputs, plus the Authenticate row
    expect(left.container.querySelectorAll('.boomi-connector-field--label-left').length).toBe(3);
    expect(left.container.querySelectorAll('.boomi-connector-field--action').length).toBe(1);
    left.view.unmount();

    const top = mount([withConnections()], cfgFor(NEW));
    expect(top.container.querySelector('.boomi-connector-field--label-left')).toBeNull();
    expect(top.container.querySelector('.boomi-connector-field--action')).toBeNull();
    top.view.unmount();
  });

  it('leaves the connection fields alone in the old look', () => {
    const { container } = mount([withConnections()], cfgFor(undefined, { labelPosition: 'left' }));
    expect(container.querySelector('.boomi-connector-field--label-left')).toBeNull();
    // three connection rows (url, password, Authenticate) and one settings field, all in `.boomi-connector-field`
    expect(container.querySelectorAll('.boomi-connector-field').length).toBe(4);
  });

  it('keeps the label, input and error of a connection field inside one wrapper', () => {
    const { container } = mount([withConnections()], cfgFor(NEW, { labelPosition: 'left' }));
    const row = container.querySelector('.boomi-connector-field--label-left')!;
    const wrapper = row.firstElementChild!;
    expect(wrapper.tagName).toBe('DIV');
    expect(wrapper.querySelector(':scope > label.boomi-form-label')).not.toBeNull();
    expect(wrapper.querySelector(':scope > input.boomi-input')).not.toBeNull();
  });
});

describe('Use default layout CSS', () => {
  it('lines the connection fields up with the settings fields above 640px only', () => {
    const block = css.match(/@media \(min-width: 641px\) \{\s*\.boomi-settings-field--label-left \{[\s\S]*?\n {2}\}\n/);
    expect(block).not.toBeNull();
    expect(block![0]).toMatch(/\.boomi-connector-field--label-left > div \{\s*display: grid;\s*grid-template-columns: minmax\(0, var\(--boomi-settings-label-width, 12rem\)\) minmax\(0, var\(--boomi-pp-input-col\)\);/);
    expect(block![0]).toMatch(/\.boomi-connector-field--label-left > div > \.boomi-form-label \{\s*grid-column: 1;\s*grid-row: 1;/);
    expect(block![0]).toContain('.boomi-connector-field--label-left.boomi-connector-field--action');
  });

  it('puts the toggle in a second column that follows the widest input width', () => {
    expect(css).toMatch(/\.boomi-connector\s*\{\s*[^}]*--boomi-pp-input-col:\s*max\(/);
    expect(css).toMatch(/\.boomi-settings-control\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*minmax\(0,\s*var\(--boomi-pp-input-col\)\)\s*auto;/);
  });

  it('keeps the helper variable out of the public settings variable names', () => {
    expect(css).not.toContain('--boomi-settings-input-col');
  });

  it('moves the toggle to the label row, bottom right, on small screens', () => {
    const block = css.match(/@media \(max-width: 640px\) \{\s*\.boomi-settings-field \{[\s\S]*?\n {2}\}\n/);
    expect(block).not.toBeNull();
    expect(block![0]).toContain('.boomi-settings-control {\n      display: contents;');
    expect(block![0]).toMatch(/\.boomi-settings-usedefault \{\s*grid-column: 2;\s*grid-row: 1;\s*align-self: end;\s*justify-self: end;/);
    expect(block![0]).toMatch(/\.boomi-form-label::after \{\s*content: "";\s*display: inline-block;\s*width: 6\.25rem;/);
  });

  it('puts the label left only above 640px, with a label column variable', () => {
    const block = css.match(/@media \(min-width: 641px\) \{\s*\.boomi-settings-field--label-left \{[\s\S]*?\n {2}\}\n/);
    expect(block).not.toBeNull();
    expect(block![0]).toContain('var(--boomi-settings-label-width, 12rem)');
    expect(block![0]).toContain('var(--boomi-pp-input-col)');
    expect(block![0]).toMatch(/\.boomi-settings-usedefault \{\s*grid-column: 3;\s*grid-row: 1;/);
    expect(css).toContain('--boomi-settings-label-width: 12rem;');
    // nothing outside that media query may select the left class
    const outside = css.replace(block![0], '');
    expect(outside).not.toContain('boomi-settings-field--label-left');
  });
});
