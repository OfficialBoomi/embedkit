import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../../context/pluginContext', async () => {
  const { ctx } = await import('./ctx');
  return { usePlugin: () => ctx };
});

import { mount, editOf } from './harness';
import { NEW, cfgFor, pp, record } from '../../processProperties/fixtures';
import { resetWarnings } from '../../../processProperties';

beforeEach(() => resetWarnings());

const TIP = 'Shared property. Saving updates it in: Orders, Billing.';

// Same key in two components, and one key only one component has.
const sharedRecord = () =>
  record([
    pp('c1', 'k', { id: 'pp:c1:k', label: 'Tenant', componentName: 'Orders', value: 'x', useDefault: false }),
    pp('c1', 'only', { id: 'pp:c1:only', label: 'Solo', componentName: 'Orders', value: 's', useDefault: false }),
    pp('c2', 'k', { id: 'pp:c2:k', label: 'Tenant', componentName: 'Billing', value: 'x', useDefault: false }),
  ]);

// The merged group of an older server: one entry per key, the way 1.9.1 showed it.
const mergedRecord = () => ({
  id: 'rec-1',
  environmentId: 'env-1',
  extensionGroupId: 'grp-1',
  connections: { connection: [] },
  processProperties: {
    ProcessProperty: [
      {
        id: 'combined',
        name: 'Process Properties',
        ProcessPropertyValue: [
          { key: 'k', label: 'Tenant', value: 'x' },
          { key: 'only', label: 'Solo', value: 's' },
        ],
      },
    ],
  },
});

describe('shared keys in the old look', () => {
  it('shows one box per key, like 1.9.1, with the shared icon only on the folded one', () => {
    const now = mount([sharedRecord()], cfgFor(undefined));
    expect(now.container.querySelectorAll('input')).toHaveLength(2);
    const icons = now.container.querySelectorAll('.boomi-settings-shared-icon');
    expect(icons).toHaveLength(1);
    expect(icons[0].getAttribute('aria-label')).toBe(TIP);
    expect(icons[0].getAttribute('tabindex')).toBe('0');
    expect(screen.queryByRole('button', { name: /^Help for/ })).toBeNull();
    // A field without the icon keeps today's markup: label straight above the box, no label row.
    const solo = now.container.querySelector('input[name="only"]')!.parentElement!;
    expect(solo.querySelector('.boomi-settings-labelrow')).toBeNull();

    // Apart from the icon, the boxes equal 1.9.1's for the merged group.
    const today = mount([mergedRecord()], {});
    const inputsOf = (c: HTMLElement) => Array.from(c.querySelectorAll('input')).map((i) => i.outerHTML);
    expect(inputsOf(now.container)).toEqual(inputsOf(today.container));
    const labelsOf = (c: HTMLElement) => Array.from(c.querySelectorAll('label')).map((l) => l.textContent);
    expect(labelsOf(now.container)).toEqual(labelsOf(today.container));
  });

  it('shows the tooltip with both component names on focus and hides it on Escape and blur', async () => {
    const user = userEvent.setup();
    const { container } = mount([sharedRecord()], cfgFor(undefined));
    expect(screen.queryByRole('tooltip')).toBeNull();
    await user.tab();
    expect(container.querySelector('.boomi-settings-shared-icon')).toHaveFocus();
    expect(screen.getByRole('tooltip').textContent).toBe(TIP);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('tooltip')).toBeNull();
    await user.tab();
    await user.tab({ shift: true });
    expect(screen.getByRole('tooltip').textContent).toBe(TIP);
    await user.tab();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('shows the tooltip on hover and hides it on mouse leave', async () => {
    const user = userEvent.setup();
    const { container } = mount([sharedRecord()], cfgFor(undefined));
    const icon = container.querySelector('.boomi-settings-shared-icon') as HTMLElement;
    await user.hover(icon);
    expect(screen.getByRole('tooltip').textContent).toBe(TIP);
    await user.unhover(icon);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('sends an edit on both components when the folded box changes, and none when it does not', () => {
    const { build } = mount([sharedRecord()], cfgFor(undefined));
    const none = build()!;
    expect(none.hasChanges).toBe(false);
    expect(editOf(none, 'pp:c1:k')).toBeUndefined();
    expect(editOf(none, 'pp:c2:k')).toBeUndefined();

    fireEvent.change(screen.getByLabelText(/^Tenant/), { target: { value: 'y' } });
    const out = build()!;
    expect(out.hasChanges).toBe(true);
    expect(editOf(out, 'pp:c1:k')).toEqual({ value: 'y' });
    expect(editOf(out, 'pp:c2:k')).toEqual({ value: 'y' });
    expect(editOf(out, 'pp:c1:only')).toBeUndefined();
    expect(out.updatedProperties).toEqual(
      expect.arrayContaining([
        { componentId: 'c1', key: 'k' },
        { componentId: 'c2', key: 'k' },
      ])
    );
  });
});

describe('shared keys in the new look', () => {
  it('shows no icon: one card per component', () => {
    const { container } = mount([sharedRecord()], cfgFor(NEW));
    expect(container.querySelector('.boomi-settings-shared')).toBeNull();
    expect(container.querySelectorAll('.boomi-settings-card')).toHaveLength(2);
  });
});
