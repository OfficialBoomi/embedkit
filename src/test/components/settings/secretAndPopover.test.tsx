import { useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../../../context/pluginContext', async () => {
  const { ctx } = await import('./ctx');
  return { usePlugin: () => ctx };
});

import { mount, editOf } from './harness';
import HelpPopover from '../../../components/integration/settings/HelpPopover';
import SecretInput from '../../../components/integration/settings/SecretInput';
import { NEW, cfgFor, pp, record } from '../../processProperties/fixtures';
import { SECRET_STORED_NOTE, resetWarnings } from '../../../processProperties';

beforeEach(() => resetWarnings());

describe('HelpPopover', () => {
  const Host = () => (
    <div>
      <HelpPopover id="f1" label="Tenant" paragraphs={['First line.', 'Second line.']} />
      <button type="button">outside</button>
    </div>
  );

  it('is labelled, closed at first, and opens on click', async () => {
    const user = userEvent.setup();
    render(<Host />);
    const btn = screen.getByRole('button', { name: 'Help for Tenant' });
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    expect(btn.getAttribute('aria-controls')).toBe('f1-pop');
    expect(screen.queryByRole('group')).toBeNull();
    await user.click(btn);
    expect(btn.getAttribute('aria-expanded')).toBe('true');
    const dialog = screen.getByRole('group', { name: 'Help for Tenant' });
    expect(dialog.id).toBe('f1-pop');
    expect(dialog.textContent).toBe('First line.Second line.');
  });

  it('opens and closes from the keyboard, and Escape returns focus to the button', async () => {
    const user = userEvent.setup();
    render(<Host />);
    const btn = screen.getByRole('button', { name: 'Help for Tenant' });
    await user.tab();
    expect(btn).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('group')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('group')).toBeNull();
    expect(btn).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByRole('group')).toBeInTheDocument();
    await user.keyboard(' ');
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('is a disclosure, not a dialog', async () => {
    const user = userEvent.setup();
    render(<Host />);
    await user.click(screen.getByRole('button', { name: 'Help for Tenant' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes when focus tabs out and leaves focus where it went', async () => {
    const user = userEvent.setup();
    render(<Host />);
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('group')).toBeInTheDocument();
    await user.tab();
    expect(screen.queryByRole('group')).toBeNull();
    expect(screen.getByRole('button', { name: 'outside' })).toHaveFocus();
  });

  it('does not pull focus back on Escape pressed after focus has left', async () => {
    const user = userEvent.setup();
    render(<Host />);
    await user.tab();
    await user.keyboard('{Enter}');
    await user.tab();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'outside' })).toHaveFocus();
  });

  it('closes on a click outside but not on a click inside', async () => {
    const user = userEvent.setup();
    render(<Host />);
    await user.click(screen.getByRole('button', { name: 'Help for Tenant' }));
    await user.click(screen.getByRole('group'));
    expect(screen.getByRole('group')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'outside' }));
    expect(screen.queryByRole('group')).toBeNull();
  });

  it('renders nothing without text', () => {
    const { container } = render(<HelpPopover id="f2" label="X" paragraphs={[]} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('SecretInput', () => {
  it('is a password box; the eye shows only what was typed', async () => {
    const user = userEvent.setup();
    const Wrap = () => {
      const [v, setV] = useState('');
      return <SecretInput id="s" name="s" value={v} onChange={setV} className="boomi-input" placeholder="Saved. Type to replace." />;
    };
    render(<Wrap />);
    const box = screen.getByPlaceholderText('Saved. Type to replace.') as HTMLInputElement;
    expect(box.type).toBe('password');
    const eye = screen.getByRole('button', { name: 'Show what you typed' });
    await user.click(eye);
    expect(box.type).toBe('text');
    expect(box.value).toBe('');
    await user.type(box, 'abc');
    expect(box.value).toBe('abc');
    await user.click(screen.getByRole('button', { name: 'Hide what you typed' }));
    expect(box.type).toBe('password');
  });
});

describe('secret property in the form', () => {
  const stored = (extra: Record<string, unknown> = {}) =>
    record([pp('c1', 's', { id: 'pp:c1:s', label: 'Api Secret', dataType: 'PASSWORD', secretStored: true, useDefault: false, helpText: 'Get it from the portal.', ...extra })]);

  it('shows an empty box with the stored placeholder and a note in the popover', async () => {
    const user = userEvent.setup();
    mount([stored()], cfgFor(NEW));
    const box = screen.getByLabelText('Api Secret') as HTMLInputElement;
    expect(box.type).toBe('password');
    expect(box.value).toBe('');
    expect(box.placeholder).toBe('Saved. Type to replace.');
    // 'below' is the default help mode in the new look: help stays under the field, popover holds the note.
    expect(screen.getByText('Get it from the portal.').tagName).toBe('P');
    await user.click(screen.getByRole('button', { name: 'Help for Api Secret' }));
    expect(screen.getByRole('group').textContent).toBe(SECRET_STORED_NOTE);
  });

  it('adds the help text to the same popover in popover mode', async () => {
    const user = userEvent.setup();
    const { container } = mount([stored()], cfgFor(NEW, { helpText: 'popover' }));
    expect(container.querySelector('p.boomi-form-helper')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Help for Api Secret' }));
    const paras = Array.from(screen.getByRole('group').querySelectorAll('p')).map((p) => p.textContent);
    expect(paras).toEqual([SECRET_STORED_NOTE, 'Get it from the portal.']);
  });

  it('holds only the note with help text mode none, and a rule placeholder overrides', async () => {
    const user = userEvent.setup();
    const cfg = cfgFor(NEW, { helpText: 'none', rules: [{ match: { key: 's' }, placeholder: 'Keep or replace' }] });
    mount([stored()], cfg);
    expect((screen.getByLabelText('Api Secret') as HTMLInputElement).placeholder).toBe('Keep or replace');
    await user.click(screen.getByRole('button', { name: 'Help for Api Secret' }));
    expect(screen.getByRole('group').textContent).toBe(SECRET_STORED_NOTE);
  });

  it('gives the secret box in the old look too, and counts a stored secret as filled', () => {
    const { container, build } = mount([stored()], cfgFor(undefined));
    const box = container.querySelector('input[name="s"]') as HTMLInputElement;
    expect(box.type).toBe('password');
    expect(container.querySelector('.boomi-form-required')).not.toBeNull();
    expect(build()).not.toBeNull();
  });

  it('treats an empty box as no edit and writes a typed value', () => {
    const { build } = mount([stored()], cfgFor(NEW));
    const out = build()!;
    expect(out.hasChanges).toBe(false);
    expect(editOf(out, 'pp:c1:s')).toBeUndefined();
    fireEvent.change(screen.getByLabelText('Api Secret'), { target: { value: 'new-secret' } });
    expect(editOf(build()!, 'pp:c1:s')).toEqual({ value: 'new-secret' });
    fireEvent.change(screen.getByLabelText('Api Secret'), { target: { value: '' } });
    expect(build()!.hasChanges).toBe(false);
  });

  it('shows the removal text when Use default is on over a stored secret, and saves useDefault true', () => {
    const { build, container } = mount([stored()], cfgFor(NEW));
    expect(container.querySelector('.boomi-settings-usesdefault')).toBeNull();
    fireEvent.click(screen.getByLabelText(/^Use default for/));
    expect(container.querySelector('.boomi-settings-usesdefault')!.textContent).toBe(
      'Uses the default (the stored secret is removed on Save)'
    );
    expect(container.querySelector('input[name="s"]')).toBeNull();
    expect(editOf(build()!, 'pp:c1:s')).toEqual({ useDefault: true });
    fireEvent.click(screen.getByLabelText(/^Use default for/));
    expect(container.querySelector('.boomi-settings-usesdefault')).toBeNull();
    expect(build()!.hasChanges).toBe(false);
  });

  it('keeps the plain text over a secret with nothing stored', () => {
    const { container } = mount([stored({ secretStored: false, useDefault: true })], cfgFor(NEW));
    expect((container.querySelector('input[name="s"]') as HTMLInputElement).placeholder).toBe('Uses the default');
  });

  it('does not carry the HTML required attribute on a stored secret with nothing typed, but announces it', () => {
    const cfg = cfgFor(NEW, { rules: [{ match: { key: 's' }, required: true }] });
    const { container, build } = mount([stored()], cfg);
    const box = container.querySelector('input[name="s"]') as HTMLInputElement;
    expect(box.required).toBe(false);
    expect(box.getAttribute('aria-required')).toBe('true');
    expect(container.querySelector('.boomi-form-required')).not.toBeNull();
    expect(build()).not.toBeNull();
    fireEvent.change(box, { target: { value: 'x' } });
    expect(box.required).toBe(true);
  });

  it('keeps the required attribute on a secret with nothing stored', () => {
    const cfg = cfgFor(NEW, { rules: [{ match: { key: 's' }, required: true }] });
    const { container } = mount([stored({ secretStored: false })], cfg);
    expect((container.querySelector('input[name="s"]') as HTMLInputElement).required).toBe(true);
  });

  it('names the Use default checkbox after the field, and the text-only state has no dangling label target', () => {
    const { container } = mount([stored()], cfgFor(NEW));
    const toggle = screen.getByRole('checkbox', { name: 'Use default for Api Secret' });
    expect(toggle.closest('label')!.textContent).toBe('Use default');
    fireEvent.click(toggle);
    const status = screen.getByRole('status');
    expect(status.id).not.toBe('');
    expect(status.getAttribute('aria-labelledby')).toBeTruthy();
    const label = container.querySelector('label.boomi-form-label')!;
    expect(label.getAttribute('for')).toBeNull();
  });

  it('has no stored note or placeholder for a secret with nothing stored', () => {
    mount([stored({ secretStored: false })], cfgFor(NEW, { helpText: 'none' }));
    expect((screen.getByLabelText('Api Secret') as HTMLInputElement).placeholder).toBe('');
    expect(screen.queryByRole('button', { name: 'Help for Api Secret' })).toBeNull();
  });
});
