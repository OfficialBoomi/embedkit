/**
 * Save on the agent configure panel: a save with nothing edited makes no update call and still counts as a
 * successful save when the pack has no connections (the panel closes and tells its host); a pack with connections
 * always calls the update with the map refresh, edited or not; a settings-only pack never runs it; the
 * save event keeps `updatedFieldKeys` and adds the settings it reports; the form gets the panel's component key,
 * the pack name and the "Agent Properties" heading. The form and the data hooks are replaced.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { forwardRef, useImperativeHandle } from 'react';
import type { IntegrationPackInstance } from '@boomi/embedkit-sdk';

const updateFromCombined = vi.hoisted(() => vi.fn(async () => {}));
const form = vi.hoisted(() => ({ build: null as unknown, props: null as Record<string, unknown> | null }));
const stable = vi.hoisted(() => ({
  extensions: [{ id: 'c1' }],
  rawExtensions: [] as unknown[],
  fetchEnvironmentExtensions: async () => {},
  edited: [] as unknown[],
}));

vi.mock('../../context/pluginContext', () => ({
  usePlugin: () => ({ boomiConfig: {}, setPageIsLoading: vi.fn() }),
}));
vi.mock('../../components/integration/ConnectorForm', () => ({
  default: forwardRef((props: Record<string, unknown>, ref) => {
    form.props = props;
    useImperativeHandle(ref, () => ({ validateAndBuild: () => form.build }));
    return <div data-testid="form" />;
  }),
}));
vi.mock('../../components/ui/Dialog', () => ({
  default: ({ error }: { error?: { header: string; message: string } }) =>
    error ? <div role="alertdialog">{error.header}: {error.message}</div> : null,
}));
vi.mock('../../hooks/environment-extensions/useUpdateEnvironmentExtensions', () => ({
  useUpdateEnvironmentExtensions: () => ({ updateFromCombined, editedConnections: stable.edited }),
}));
vi.mock('../../hooks/environment-extensions/useFetchEnvironmentExtensions', () => ({
  useFetchEnvironmentExtensions: () => ({
    extensions: stable.extensions,
    rawExtensions: stable.rawExtensions,
    isLoading: false,
    fetchEnvironmentExtensions: stable.fetchEnvironmentExtensions,
  }),
}));
vi.mock('../../hooks/environment-extensions/useFetchOauth2Url', () => ({
  useFetchOauth2Url: () => ({ fetchOauth2Url: async () => {} }),
}));
vi.mock('../../hooks/environment-extensions/useFetchEnvironmentExtensionConnectionStatus', () => ({
  useFetchEnvironmentExtensionConnectionStatus: () => ({ fetchEnvironmentExtensionConnectionStatus: async () => false }),
}));

import ConfigureAgent from '../../components/agent/ConfigureAgent';
import { BoomiEvents } from '../../events.service';

const integration = {
  id: 'ipi-1',
  environmentId: 'env-1',
  integrationPackId: 'pack-1',
  integrationPackName: 'Agent Pack',
  installationType: 'MULTI',
} as unknown as IntegrationPackInstance;

const build = (extra: Record<string, unknown> = {}) => ({
  combinedEdited: [{ id: 'c1' }],
  hasChanges: true,
  connectionChanged: false,
  updatedProperties: [],
  updatedDynamicPropertyNames: [],
  ...extra,
});

const NO_CONNECTIONS = [{ id: 'c1' }];
const WITH_CONNECTIONS = [{ id: 'c1', connections: { connection: [{ id: 'conn-1', field: [] }] } }];
const onSubmit = vi.fn();
const onCancel = vi.fn();
const open = () => render(<ConfigureAgent componentKey="pack-1" integration={integration} onSubmit={onSubmit} onCancel={onCancel} />);

const events: Array<{ data: any }> = [];
let off: () => void;
beforeEach(() => {
  updateFromCombined.mockReset().mockResolvedValue(undefined);
  onSubmit.mockReset();
  onCancel.mockReset();
  form.build = build();
  form.props = null;
  stable.extensions = NO_CONNECTIONS;
  events.length = 0;
  off = BoomiEvents.on('connection.extensions.updated', (e) => events.push({ data: e.data }));
});
afterEach(() => off());

describe('Save on the agent panel', () => {
  it('a settings-only pack with nothing edited makes no update call, and still closes as after a save', async () => {
    form.build = build({ hasChanges: false });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
    expect(updateFromCombined).not.toHaveBeenCalled();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(events).toHaveLength(1);
    expect(events[0].data).toMatchObject({ updatedProperties: [], updatedDynamicPropertyNames: [] });
  });

  it('a pack with connections and nothing edited still calls the update, with the map refresh', async () => {
    stable.extensions = WITH_CONNECTIONS;
    form.build = build({ hasChanges: false });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
    expect(updateFromCombined).toHaveBeenCalledTimes(1);
    expect((updateFromCombined.mock.calls[0] as unknown[])[5]).toEqual({ refreshMaps: true });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('a settings-only pack with a settings edit calls the update without the map refresh', async () => {
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(updateFromCombined).toHaveBeenCalledTimes(1));
    expect((updateFromCombined.mock.calls[0] as unknown[])[5]).toEqual({ refreshMaps: false });
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('a pack with connections runs the map refresh when a connection changed, and when only settings changed', async () => {
    stable.extensions = WITH_CONNECTIONS;
    form.build = build({ connectionChanged: false });
    const first = open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(updateFromCombined).toHaveBeenCalledTimes(1));
    expect((updateFromCombined.mock.calls[0] as unknown[])[5]).toEqual({ refreshMaps: true });
    first.unmount();
    updateFromCombined.mockClear();
    form.build = build({ connectionChanged: true });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(updateFromCombined).toHaveBeenCalledTimes(1));
    expect((updateFromCombined.mock.calls[0] as unknown[])[5]).toEqual({ refreshMaps: true });
  });

  it('keeps updatedFieldKeys and adds the changed settings to the event', async () => {
    form.build = build({
      combinedEdited: [{ id: 'c1', processProperties: { ProcessProperty: [{ id: 'combined', ProcessPropertyValue: [{ key: 'Region', value: 'eu' }] }] } }],
      updatedProperties: [{ componentId: 'comp-1', key: 'Region' }],
      updatedDynamicPropertyNames: ['DPP_RunLabel'],
    });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(events).toHaveLength(1));
    expect(events[0].data).toEqual({
      integrationPackInstanceId: 'ipi-1',
      environmentId: 'env-1',
      installationType: 'MULTI',
      updatedFieldKeys: ['combined:Region'],
      updatedProperties: [{ componentId: 'comp-1', key: 'Region' }],
      updatedDynamicPropertyNames: ['DPP_RunLabel'],
    });
  });

  it('stays open with the reason when the update fails, and when the form is not valid', async () => {
    updateFromCombined.mockRejectedValue(new Error('The platform refused it'));
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(screen.getByRole('alertdialog').textContent).toContain('The platform refused it'));
    expect(onCancel).not.toHaveBeenCalled();
    updateFromCombined.mockClear();
    form.build = null;
    fireEvent.click(screen.getByText('Save'));
    await new Promise((r) => setTimeout(r, 30));
    expect(updateFromCombined).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('a reply with failures is a failed save: the panel stays open with the platform reason, no event', async () => {
    updateFromCombined.mockResolvedValue({ updated: 0, skipped: 0, failed: 1, failures: [{ error: 'Bad Request' }], updatedExtensions: {} });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(screen.getByRole('alertdialog').textContent).toContain('Bad Request'));
    expect(onCancel).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(events).toHaveLength(0);
  });

  it('a reply with failed 0 saves as before', async () => {
    updateFromCombined.mockResolvedValue({ updated: 1, skipped: 0, failed: 0, failures: [], updatedExtensions: {} });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(onCancel).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(events).toHaveLength(1);
  });

  it('gives the form its component key, the pack name and the Agent Properties heading', () => {
    open();
    expect(form.props).toMatchObject({ componentKey: 'pack-1', packName: 'Agent Pack', propertiesName: 'Agent Properties' });
  });
});
