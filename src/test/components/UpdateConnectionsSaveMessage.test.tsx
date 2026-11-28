/**
 * Edit Connections tells the integrations list when a save happened, so the list shows its success message.
 * A failed save and Cancel do not. A save with nothing edited makes no update call and still counts as a
 * successful save when the pack has no connections; a pack with connections always calls the update with the map
 * refresh, edited or not; a settings-only pack never runs the map refresh; the save event keeps
 * `updatedFieldKeys` and adds the settings it reports. The form and the data hooks are replaced; only the Save and
 * Cancel buttons, the event and what the screen asks the plugin to render are real.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { createRef, forwardRef, useImperativeHandle } from 'react';
import type { ReactNode } from 'react';
import type { IntegrationPackInstance } from '@boomi/embedkit-sdk';

const renderComponent = vi.hoisted(() => vi.fn());
const updateFromCombined = vi.hoisted(() => vi.fn(async () => {}));
type Build = {
  combinedEdited: unknown[];
  hasChanges: boolean;
  connectionChanged: boolean;
  updatedProperties: Array<{ componentId: string; key: string }>;
  updatedDynamicPropertyNames: string[];
};
const changed = (extra: Partial<Build> = {}): Build => ({
  combinedEdited: [{ id: 'c1' }],
  hasChanges: true,
  connectionChanged: true,
  updatedProperties: [],
  updatedDynamicPropertyNames: [],
  ...extra,
});
const formPayload = vi.hoisted(() => ({ value: null as unknown, props: null as Record<string, unknown> | null }));
// The screen reacts to these hooks' values, so they must be the same objects on every render.
const stable = vi.hoisted(() => ({
  extensions: [{ id: 'c1' }],
  rawExtensions: [] as unknown[],
  fetchEnvironmentExtensions: async () => {},
  fetchOauth2Url: async () => {},
  fetchStatus: async () => false,
  edited: [] as unknown[],
}));

vi.mock('../../context/pluginContext', () => ({
  usePlugin: () => ({ boomiConfig: {}, renderComponent, setPageIsLoading: vi.fn() }),
}));
vi.mock('../../components/core/Page', () => ({
  default: ({ bodyContent }: { bodyContent?: ReactNode }) => <div>{bodyContent}</div>,
}));
vi.mock('../../components/integration/ConnectorForm', () => ({
  default: forwardRef((props: Record<string, unknown>, ref) => {
    formPayload.props = props;
    useImperativeHandle(ref, () => ({ validateAndBuild: () => formPayload.value }));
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
  useFetchOauth2Url: () => ({ url: null, isLoading: false, error: null, fetchOauth2Url: stable.fetchOauth2Url }),
}));
vi.mock('../../hooks/environment-extensions/useFetchEnvironmentExtensionConnectionStatus', () => ({
  useFetchEnvironmentExtensionConnectionStatus: () => ({ status: null, fetchEnvironmentExtensionConnectionStatus: stable.fetchStatus }),
}));

import UpdateConnections, { type UpdateConnectionsRef } from '../../components/integration/UpdateConnections';
import { BoomiEvents } from '../../events.service';

const integration = { id: 'ipi-1', environmentId: 'env-1', installationType: 'SINGLE', integrationPackName: 'Pack' } as unknown as IntegrationPackInstance;
const NO_CONNECTIONS = [{ id: 'c1' }];
const WITH_CONNECTIONS = [{ id: 'c1', connections: { connection: [{ id: 'conn-1', field: [] }] } }];
const open = () => render(<UpdateConnections componentKey="k" integration={integration} active wizard={false} />);

beforeEach(() => {
  renderComponent.mockClear();
  updateFromCombined.mockReset();
  updateFromCombined.mockResolvedValue(undefined);
  formPayload.value = changed();
  formPayload.props = null;
  stable.extensions = NO_CONNECTIONS;
});

describe('Save on the Edit Connections screen', () => {
  it('goes back to the list and tells it a save happened', async () => {
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(renderComponent).toHaveBeenCalledTimes(1));
    expect(updateFromCombined).toHaveBeenCalledTimes(1);
    expect(renderComponent.mock.calls[0][0]).toMatchObject({
      component: 'Integrations',
      props: { componentKey: 'k', showUpdateControls: true },
    });
  });

  it('stays on the screen with the reason when the update fails, and tells the list nothing', async () => {
    updateFromCombined.mockRejectedValue(new Error('The platform refused it'));
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(screen.getByRole('alertdialog').textContent).toContain('The platform refused it'));
    expect(renderComponent).not.toHaveBeenCalled();
  });

  it('stays on the screen when the form is not valid', async () => {
    formPayload.value = null;
    open();
    fireEvent.click(screen.getByText('Save'));
    await new Promise((r) => setTimeout(r, 30));
    expect(updateFromCombined).not.toHaveBeenCalled();
    expect(renderComponent).not.toHaveBeenCalled();
  });

  it('Cancel goes back with no success message', () => {
    open();
    fireEvent.click(screen.getByText('Cancel'));
    expect(renderComponent).toHaveBeenCalledTimes(1);
    expect(renderComponent.mock.calls[0][0].props.showUpdateControls).toBe(false);
    expect(updateFromCombined).not.toHaveBeenCalled();
  });
});

describe('Save with nothing edited, settings only, or a connection change', () => {
  const events: Array<{ type: string; data: any }> = [];
  let off: () => void;
  beforeEach(() => {
    events.length = 0;
    off = BoomiEvents.on('connection.extensions.updated', (e) => events.push({ type: e.type, data: e.data }));
  });
  afterEach(() => off());

  it('a settings-only pack with nothing edited makes no update call, goes back as after a save, and still reports the event', async () => {
    formPayload.value = changed({ hasChanges: false, connectionChanged: false });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(renderComponent).toHaveBeenCalledTimes(1));
    expect(updateFromCombined).not.toHaveBeenCalled();
    expect(renderComponent.mock.calls[0][0]).toMatchObject({ component: 'Integrations', props: { componentKey: 'k', showUpdateControls: true } });
    expect(events).toHaveLength(1);
    expect(events[0].data).toMatchObject({ integrationPackInstanceId: 'ipi-1', updatedProperties: [], updatedDynamicPropertyNames: [] });
  });

  it('a pack with connections and nothing edited still calls the update, with the map refresh', async () => {
    stable.extensions = WITH_CONNECTIONS;
    formPayload.value = changed({ hasChanges: false, connectionChanged: false });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(renderComponent).toHaveBeenCalledTimes(1));
    expect(updateFromCombined).toHaveBeenCalledTimes(1);
    expect((updateFromCombined.mock.calls[0] as unknown[])[5]).toEqual({ refreshMaps: true });
    expect(events).toHaveLength(1);
  });

  it('a pack with connections runs the map refresh when a connection changed, and when only settings changed', async () => {
    stable.extensions = WITH_CONNECTIONS;
    formPayload.value = changed({ connectionChanged: true });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(updateFromCombined).toHaveBeenCalledTimes(1));
    const args = updateFromCombined.mock.calls[0] as unknown[];
    expect(args[1]).toEqual([{ id: 'c1' }]);
    expect(args[5]).toEqual({ refreshMaps: true });
  });

  it('a pack with connections and only a settings edit still runs the map refresh', async () => {
    stable.extensions = WITH_CONNECTIONS;
    formPayload.value = changed({ connectionChanged: false });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(updateFromCombined).toHaveBeenCalledTimes(1));
    expect((updateFromCombined.mock.calls[0] as unknown[])[5]).toEqual({ refreshMaps: true });
  });

  it('a settings-only pack with a settings edit calls the update without the map refresh', async () => {
    formPayload.value = changed({ connectionChanged: false });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(updateFromCombined).toHaveBeenCalledTimes(1));
    expect((updateFromCombined.mock.calls[0] as unknown[])[5]).toEqual({ refreshMaps: false });
  });

  it('keeps updatedFieldKeys as before and adds the changed properties and dynamic property names', async () => {
    formPayload.value = changed({
      connectionChanged: false,
      combinedEdited: [
        { id: 'c1', processProperties: { ProcessProperty: [{ id: 'combined', ProcessPropertyValue: [{ key: 'Region', value: 'eu' }] }] } },
      ],
      updatedProperties: [{ componentId: 'comp-1', key: 'Region' }],
      updatedDynamicPropertyNames: ['DPP_RunLabel'],
    });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(events).toHaveLength(1));
    expect(events[0].data).toEqual({
      integrationPackInstanceId: 'ipi-1',
      environmentId: 'env-1',
      installationType: 'SINGLE',
      updatedFieldKeys: ['combined:Region'],
      updatedProperties: [{ componentId: 'comp-1', key: 'Region' }],
      updatedDynamicPropertyNames: ['DPP_RunLabel'],
    });
    expect(JSON.stringify(events[0])).not.toContain('"eu"');
  });

  it('the wizard step saves through submit(): nothing edited is a successful save with no update call', async () => {
    formPayload.value = changed({ hasChanges: false, connectionChanged: false });
    const ref = createRef<UpdateConnectionsRef>();
    const onSubmit = vi.fn();
    render(<UpdateConnections ref={ref} componentKey="k" integration={integration} active wizard onSubmit={onSubmit} />);
    let ok: boolean | undefined;
    await act(async () => {
      ok = await ref.current?.submit();
    });
    expect(ok).toBe(true);
    expect(updateFromCombined).not.toHaveBeenCalled();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(events).toHaveLength(1);
  });

  it('the wizard step of a pack with connections and nothing edited calls the update with the map refresh', async () => {
    stable.extensions = WITH_CONNECTIONS;
    formPayload.value = changed({ hasChanges: false, connectionChanged: false });
    const ref = createRef<UpdateConnectionsRef>();
    render(<UpdateConnections ref={ref} componentKey="k" integration={integration} active wizard />);
    let ok: boolean | undefined;
    await act(async () => {
      ok = await ref.current?.submit();
    });
    expect(ok).toBe(true);
    expect((updateFromCombined.mock.calls[0] as unknown[])[5]).toEqual({ refreshMaps: true });
  });

  it('the wizard step of a settings-only pack with an edit calls the update without the map refresh', async () => {
    formPayload.value = changed({ connectionChanged: false });
    const ref = createRef<UpdateConnectionsRef>();
    render(<UpdateConnections ref={ref} componentKey="k" integration={integration} active wizard />);
    await act(async () => {
      await ref.current?.submit();
    });
    expect((updateFromCombined.mock.calls[0] as unknown[])[5]).toEqual({ refreshMaps: false });
  });

  it('a reply with failures is a failed save: stays on the screen with the platform reason, no event, no success', async () => {
    updateFromCombined.mockResolvedValue({ updated: 0, skipped: 0, failed: 1, failures: [{ error: 'Bad Request' }], updatedExtensions: {} });
    const onSubmit = vi.fn();
    render(<UpdateConnections componentKey="k" integration={integration} active wizard={false} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(screen.getByRole('alertdialog').textContent).toContain('Bad Request'));
    expect(renderComponent).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(events).toHaveLength(0);
  });

  it('a reply with failures and no reason shows the standard message', async () => {
    updateFromCombined.mockResolvedValue({ updated: 0, skipped: 0, failed: 2, failures: [], updatedExtensions: {} });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(screen.getByRole('alertdialog').textContent).toContain('Failed to update environment extensions'));
    expect(renderComponent).not.toHaveBeenCalled();
  });

  it('the wizard step returns false on a reply with failures, and true when failed is 0', async () => {
    const ref = createRef<UpdateConnectionsRef>();
    const onSubmit = vi.fn();
    render(<UpdateConnections ref={ref} componentKey="k" integration={integration} active wizard onSubmit={onSubmit} />);
    updateFromCombined.mockResolvedValue({ updated: 0, skipped: 0, failed: 1, failures: [{ error: 'Bad Request' }], updatedExtensions: {} });
    let ok: boolean | undefined;
    await act(async () => {
      ok = await ref.current?.submit();
    });
    expect(ok).toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(events).toHaveLength(0);
    updateFromCombined.mockResolvedValue({ updated: 1, skipped: 0, failed: 0, failures: [], updatedExtensions: {} });
    await act(async () => {
      ok = await ref.current?.submit();
    });
    expect(ok).toBe(true);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(events).toHaveLength(1);
  });

  it('a reply with failed 0 saves as before', async () => {
    updateFromCombined.mockResolvedValue({ updated: 1, skipped: 0, failed: 0, failures: [], updatedExtensions: {} });
    open();
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() => expect(renderComponent).toHaveBeenCalledTimes(1));
    expect(events).toHaveLength(1);
  });

  it('gives the form the component key and the pack name', () => {
    open();
    expect(formPayload.props).toMatchObject({ componentKey: 'k', packName: 'Pack' });
  });
});
