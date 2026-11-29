/**
 * The header of the wizard's first step. New look: "Configure Settings" for settings and no connections,
 * "Connections & Settings" for both, each with its own description; connections only keeps the usual header.
 * The previous look and the Edit Connections page are unchanged, and a configured title or description wins.
 * The form and the data hooks are replaced.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { forwardRef } from 'react';
import type { ReactNode } from 'react';
import type { IntegrationPackInstance } from '@boomi/embedkit-sdk';
import { resetWarnings } from '../../processProperties/warn';
import { NEW, OLD, dpp, pp, record } from '../processProperties/fixtures';

const ctx = vi.hoisted(() => ({ boomiConfig: {} as Record<string, unknown>, renderComponent: vi.fn(), setPageIsLoading: vi.fn() }));
const stable = vi.hoisted(() => ({
  extensions: [] as unknown[] | null,
  isLoading: false,
  rawExtensions: [] as unknown[],
  fetchEnvironmentExtensions: async () => {},
  fetchOauth2Url: async () => {},
  fetchStatus: async () => false,
  edited: [] as unknown[],
  updateFromCombined: async () => {},
}));

vi.mock('../../context/pluginContext', () => ({ usePlugin: () => ctx }));
vi.mock('../../components/core/Page', () => ({
  default: ({ bodyContent }: { bodyContent?: ReactNode }) => <div>{bodyContent}</div>,
}));
vi.mock('../../components/integration/ConnectorForm', () => ({ default: forwardRef(() => <div />) }));
vi.mock('../../components/ui/Dialog', () => ({ default: () => null }));
vi.mock('../../hooks/environment-extensions/useUpdateEnvironmentExtensions', () => ({
  useUpdateEnvironmentExtensions: () => ({ updateFromCombined: stable.updateFromCombined, editedConnections: stable.edited }),
}));
vi.mock('../../hooks/environment-extensions/useFetchEnvironmentExtensions', () => ({
  useFetchEnvironmentExtensions: () => ({
    extensions: stable.extensions,
    rawExtensions: stable.rawExtensions,
    isLoading: stable.isLoading,
    fetchEnvironmentExtensions: stable.fetchEnvironmentExtensions,
  }),
}));
vi.mock('../../hooks/environment-extensions/useFetchOauth2Url', () => ({
  useFetchOauth2Url: () => ({ url: null, isLoading: false, error: null, fetchOauth2Url: stable.fetchOauth2Url }),
}));
vi.mock('../../hooks/environment-extensions/useFetchEnvironmentExtensionConnectionStatus', () => ({
  useFetchEnvironmentExtensionConnectionStatus: () => ({ status: null, fetchEnvironmentExtensionConnectionStatus: stable.fetchStatus }),
}));

import UpdateConnections from '../../components/integration/UpdateConnections';
import type { FirstStepInfo } from '../../hooks/environment-extensions/environmentExtensionsService';

const KEY = 'myIntegrations';
const integration = { id: 'ipi-1', environmentId: 'env-1', installationType: 'MULTI', integrationPackName: 'Pack One' } as unknown as IntegrationPackInstance;
const withConnection = { connections: { connection: [{ id: 'conn-1', field: [] }] } } as never;
const DEFAULT_DESC = 'Please provide the necessary information to make connections to your target systems.';

const config = (uiVersion: string, extra: Record<string, unknown> = {}, component: Record<string, unknown> = {}) => ({
  components: { [KEY]: { renderType: 'integration', uiVersion, ...component } },
  ...extra,
});

/** Renders the step and returns the header title and description. */
function header(
  records: unknown[] | null,
  boomiConfig: Record<string, unknown>,
  props: { wizard?: boolean; simple?: boolean; stepInfo?: FirstStepInfo } = {}
) {
  ctx.boomiConfig = boomiConfig;
  stable.extensions = records;
  stable.isLoading = records === null;
  const { container, unmount } = render(
    <UpdateConnections
      componentKey={KEY}
      integration={integration}
      active
      wizard={props.wizard ?? true}
      simple={props.simple}
      stepInfo={props.stepInfo}
    />
  );
  const out = {
    title: container.querySelector('.boomi-update-title')?.textContent ?? null,
    desc: container.querySelector('.boomi-update-desc')?.textContent ?? null,
  };
  unmount();
  return out;
}

beforeEach(() => {
  resetWarnings();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('wizard header, new look', () => {
  it('settings and no connections', () => {
    expect(header([record([pp('c', 'A')])], config(NEW))).toEqual({ title: 'Configure Settings', desc: 'Set the values this integration uses.' });
    expect(header([record([dpp('D')])], config(NEW))).toEqual({ title: 'Configure Settings', desc: 'Set the values this integration uses.' });
  });

  it('connections and settings', () => {
    expect(header([record([pp('c', 'A')], withConnection)], config(NEW))).toEqual({
      title: 'Connections & Settings',
      desc: 'Provide the connections and settings this integration uses.',
    });
  });

  it('connections only keeps the usual header', () => {
    expect(header([record([], withConnection)], config(NEW))).toEqual({ title: 'Update Connections', desc: DEFAULT_DESC });
  });

  it('settings all hidden by a rule count as no settings', () => {
    const hideAll = { processProperties: { rules: [{ match: {}, hidden: true }] } };
    expect(header([record([pp('c', 'A')], withConnection)], config(NEW, hideAll)).title).toBe('Update Connections');
  });

  it('a configured title or description wins, each on its own', () => {
    const own = config(NEW, {}, { updateConnections: { title: 'Our title' } });
    expect(header([record([pp('c', 'A')])], own)).toEqual({ title: 'Our title', desc: 'Set the values this integration uses.' });
    const ownDesc = config(NEW, {}, { updateConnections: { description: 'Our text' } });
    expect(header([record([pp('c', 'A')])], ownDesc)).toEqual({ title: 'Configure Settings', desc: 'Our text' });
  });

  it('showTitle and showDescription still hide the parts', () => {
    const hidden = config(NEW, {}, { updateConnections: { showTitle: false, showDescription: false } });
    expect(header([record([pp('c', 'A')])], hidden)).toEqual({ title: null, desc: null });
  });
});

describe('wizard header while the records load', () => {
  it('shows no connections text before the records arrive, whatever the look', () => {
    expect(header(null, config(NEW))).toEqual({ title: null, desc: null });
    expect(header(null, config(OLD))).toEqual({ title: null, desc: null });
  });

  it('shows only the host\'s configured text before the records arrive', () => {
    const own = config(NEW, {}, { updateConnections: { title: 'Our title' } });
    expect(header(null, own)).toEqual({ title: 'Our title', desc: null });
  });

  it('uses the step info the wizard passes, from the first moment', () => {
    expect(header(null, config(NEW), { stepInfo: { connections: false, settings: true, newLook: true } })).toEqual({
      title: 'Configure Settings',
      desc: 'Set the values this integration uses.',
    });
    expect(header(null, config(NEW), { stepInfo: { connections: true, settings: true, newLook: true } }).title).toBe(
      'Connections & Settings'
    );
  });

  it('with step info that holds connections only or the previous look, shows the usual header at once', () => {
    expect(header(null, config(NEW), { stepInfo: { connections: true, settings: false, newLook: true } })).toEqual({
      title: 'Update Connections',
      desc: DEFAULT_DESC,
    });
    expect(header(null, config(OLD), { stepInfo: { connections: true, settings: true, newLook: false } }).title).toBe('Update Connections');
  });
});

describe('wizard header, unchanged cases', () => {
  it('previous look', () => {
    expect(header([record([pp('c', 'A')])], config(OLD))).toEqual({ title: 'Update Connections', desc: DEFAULT_DESC });
    expect(header([record([pp('c', 'A')], withConnection)], config(OLD))).toEqual({ title: 'Update Connections', desc: DEFAULT_DESC });
  });

  it('the Edit Connections page and the simple form', () => {
    expect(header([record([pp('c', 'A')])], config(NEW), { wizard: false })).toEqual({ title: 'Update Connections', desc: DEFAULT_DESC });
    expect(header([record([pp('c', 'A')])], config(NEW), { simple: true })).toEqual({ title: 'Update Connections', desc: DEFAULT_DESC });
  });
});
