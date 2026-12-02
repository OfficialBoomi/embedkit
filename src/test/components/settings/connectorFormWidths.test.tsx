import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';

vi.mock('../../../context/pluginContext', async () => {
  const { ctx } = await import('./ctx');
  return { usePlugin: () => ctx };
});

import { mount } from './harness';
import { NEW, cfgFor, pp, record } from '../../processProperties/fixtures';
import { resetWarnings } from '../../../processProperties';

beforeEach(() => resetWarnings());

const read = (rel: string) => readFileSync(resolve(__dirname, '../../../', rel), 'utf8');
const css = read('main.css');

const TYPES = [
  { kind: 'text', variable: '--boomi-settings-input-max-width-text', fallback: '32rem' },
  { kind: 'secret', variable: '--boomi-settings-input-max-width-secret', fallback: '32rem' },
  { kind: 'select', variable: '--boomi-settings-input-max-width-select', fallback: '24rem' },
  { kind: 'date', variable: '--boomi-settings-input-max-width-date', fallback: '14rem' },
  { kind: 'number', variable: '--boomi-settings-input-max-width-number', fallback: '12rem' },
];

const fields = () =>
  record([
    pp('c1', 't', { label: 'Text', dataType: 'STRING', value: 'x', useDefault: false }),
    pp('c1', 'n', { label: 'Number', dataType: 'NUMBER', value: '1', useDefault: false }),
    pp('c1', 'd', { label: 'Day', dataType: 'DATE', value: '2026-03-15T12:00:00Z', useDefault: false }),
    pp('c1', 's', { label: 'Pick', allowedValues: [{ label: 'A', value: 'a' }], value: 'a', useDefault: false }),
    pp('c1', 'p', { label: 'Secret', dataType: 'PASSWORD', secretStored: true, useDefault: false }),
    pp('c1', 'f', { label: 'Flag', dataType: 'BOOLEAN', value: 'true', useDefault: false }),
  ]);

describe('input width by type', () => {
  it('puts a type class on each new-look input, none on the checkbox', () => {
    mount([fields()], cfgFor(NEW));
    expect(screen.getByLabelText('Text').className).toContain('boomi-settings-input--text');
    expect(screen.getByLabelText('Number').className).toContain('boomi-settings-input--number');
    expect(screen.getByLabelText('Day').className).toContain('boomi-settings-input--date');
    expect(screen.getByLabelText('Pick').className).toContain('boomi-settings-input--select');
    expect(screen.getByLabelText('Secret').closest('.boomi-settings-control')!.querySelector(':scope > .boomi-settings-secret')).not.toBeNull();
    expect(screen.getByLabelText('Flag').className).not.toContain('boomi-settings-input--');
  });

  it('gives the Other value box the select width', () => {
    const r = record([pp('c1', 's', { label: 'Pick', allowedValues: [{ label: 'A', value: 'a' }], value: 'a', useDefault: false })]);
    mount([r], cfgFor(NEW, { rules: [{ match: { key: 's' }, allowCustom: true }] }));
    fireEvent.change(screen.getByLabelText('Pick'), { target: { value: '__boomi_other__' } });
    expect(screen.getByLabelText('Your own value').className).toContain('boomi-settings-input--select');
  });

  it('has a CSS rule per type with its variable and default, scoped to the new look control row', () => {
    for (const t of TYPES) {
      const selector = t.kind === 'secret' ? '.boomi-settings-control > .boomi-settings-secret' : `.boomi-settings-control > .boomi-settings-input--${t.kind}`;
      const rule = new RegExp(`${selector.replace(/[.>]/g, '\\$&')}\\s*\\{\\s*max-width:\\s*var\\(${t.variable},\\s*${t.fallback}\\);`);
      expect(css).toMatch(rule);
      expect(css).toContain(`${t.variable}: ${t.fallback};`);
    }
  });

  it('lets inputs fill the card on small screens', () => {
    const block = css.match(/@media \(max-width: 640px\) \{\s*\.boomi-settings-control > \.boomi-settings-input--text,[\s\S]*?max-width: none;/);
    expect(block).not.toBeNull();
    for (const t of TYPES) {
      const selector = t.kind === 'secret' ? '.boomi-settings-secret' : `.boomi-settings-input--${t.kind}`;
      expect(block![0]).toContain(selector);
    }
  });

  it('adds no width class and no control row in the old look', () => {
    const { container } = mount([fields()], cfgFor(undefined));
    expect(container.innerHTML).not.toContain('boomi-settings-input--');
    expect(container.querySelector('.boomi-settings-control')).toBeNull();
    expect(css).not.toMatch(/\n\s*\.boomi-settings-secret\s*\{[^}]*max-width/);
    expect(css).not.toMatch(/\n\s*\.boomi-input\s*\{[^}]*max-width/);
  });

  it('offers every settings variable in the Config Builder', () => {
    const form = read('components/admin/agents/ConfigBuilderForm.tsx');
    const introduced = Array.from(new Set(css.match(/--boomi-settings-[a-z-]+(?=:)/g) ?? []));
    expect(introduced.sort()).toEqual([...TYPES.map((t) => t.variable), '--boomi-settings-label-width'].sort());
    for (const v of introduced) expect(form).toContain(`'${v}',`);
  });
});
