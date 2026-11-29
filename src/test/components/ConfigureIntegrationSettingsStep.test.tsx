/**
 * The first wizard step is there when the pack has any connection or any visible setting: a process property that
 * no rule hides, or a dynamic process property that is shown (the new look, or `showDynamic`). The previous look
 * with no rules gives the same answer as before. In the new look the step's title says what it holds. The data
 * calls and the step screens are replaced; the Wizard is the real one.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { forwardRef, useImperativeHandle } from 'react';
import { render, waitFor } from '@testing-library/react';
import { resetWarnings } from '../../processProperties/warn';
import { NEW, OLD, dpp, legacyRecord, pp, record } from '../processProperties/fixtures';

const ctx = vi.hoisted(() => ({
  boomiConfig: {} as Record<string, unknown>,
  renderComponent: vi.fn(),
  setPageIsLoading: vi.fn(),
}));
const fetchExtensions = vi.hoisted(() => vi.fn());
const getMaps = vi.hoisted(() => vi.fn());
const stepProps = vi.hoisted(() => ({ stepInfo: undefined as unknown }));

vi.mock('../../context/pluginContext', () => ({ usePlugin: () => ctx }));
vi.mock('../../events.service', () => ({ emitEmbedKitEvent: vi.fn() }));
vi.mock('../../hooks/execution-request/useRunAllProcesses', () => ({
  useRunAllProcesses: () => ({ error: null, runAllProcesses: vi.fn() }),
}));
vi.mock('../../service/environmentExtensions.service', () => ({
  useEnvironmentExtensionsService: () => ({ fetchEnvironmentExtensions: fetchExtensions }),
}));
vi.mock('../../service/mapExtensions.service', () => ({
  useMapExtensionsService: () => ({ getMapExtensions: getMaps }),
}));
vi.mock('../../utils/browseSessionStore', () => ({
  BrowseSessionStore: { attachSessionsAndPrune: (maps: unknown[]) => maps },
}));
vi.mock('../../components/core/Page', () => ({
  default: ({ bodyContent }: { bodyContent: React.ReactNode }) => <div>{bodyContent}</div>,
}));
vi.mock('../../components/ui/ToastNotification', () => ({ default: () => null }));
vi.mock('../../components/integration/UpdateConnections', () => ({
  default: forwardRef((p: { stepInfo?: unknown }, ref) => {
    stepProps.stepInfo = p.stepInfo;
    useImperativeHandle(ref, () => ({ submit: async () => true }), []);
    return <div />;
  }),
}));
vi.mock('../../components/integration/UpdateMaps', () => ({ default: () => <div /> }));
vi.mock('../../components/integration/UpdateCrossReferences', () => ({ default: forwardRef(() => <div />) }));
vi.mock('../../components/integration/UpdateSchedules', () => ({
  default: forwardRef((_p, ref) => {
    useImperativeHandle(ref, () => ({ submit: async () => true }), []);
    return <div />;
  }),
}));

import ConfigureIntegration from '../../components/integration/ConfigureIntegration';

const KEY = 'myIntegrations';
const integration = {
  id: 'ipi-1',
  environmentId: 'env-1',
  integrationPackId: 'pack-1',
  integrationPackName: 'Pack One',
  installationType: 'MULTI',
} as never;

const config = (uiVersion: string, processProperties?: unknown) => ({
  components: { [KEY]: { renderType: 'integration', uiVersion } },
  ...(processProperties ? { processProperties } : {}),
});

const withConnection = { connections: { connection: [{ id: 'conn-1', field: [] }] } } as never;

/** The step labels shown. The Wizard shows no step navigation for one step, which is then the schedule step. */
const shownLabels = () => {
  const labels = [...document.querySelectorAll('.boomi-step-label')].map((el) => el.textContent);
  return labels.length ? labels : ['Set Schedule / Run'];
};

/** Mounts the wizard with the given merged records and returns the step labels. */
async function stepLabels(records: unknown[], boomiConfig: Record<string, unknown>, maps = false) {
  ctx.boomiConfig = boomiConfig;
  fetchExtensions.mockResolvedValue({ combined: records });
  getMaps.mockResolvedValue(maps ? [{}] : []);
  const { unmount } = render(<ConfigureIntegration componentKey={KEY} integration={integration} onBack={() => {}} />);
  await waitFor(() => expect(document.querySelector('.boomi-wizard')).not.toBeNull());
  const labels = shownLabels();
  unmount();
  return labels;
}

beforeEach(() => {
  resetWarnings();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  fetchExtensions.mockReset();
  getMaps.mockReset();
});

describe('whether the first step is there', () => {
  it('new look: a pack with only dynamic process properties has the step', async () => {
    expect(await stepLabels([record([dpp('DPP_X')])], config(NEW))).toEqual(['Configure Settings', 'Set Schedule / Run']);
  });

  it('previous look: a pack with only dynamic process properties has no step, as before', async () => {
    expect(await stepLabels([record([dpp('DPP_X')])], config(OLD))).toEqual(['Set Schedule / Run']);
  });

  it('previous look with showDynamic: the dynamic properties count', async () => {
    expect(await stepLabels([record([dpp('DPP_X')])], config(OLD, { showDynamic: true }))).toEqual([
      'Make Connections',
      'Set Schedule / Run',
    ]);
  });

  it('previous look, no rules: a pack with process properties or connections has the step, as before', async () => {
    expect(await stepLabels([legacyRecord([{ key: 'A' }])], config(OLD))).toEqual(['Make Connections', 'Set Schedule / Run']);
    expect(await stepLabels([record([pp('c', 'A')])], config(OLD))).toEqual(['Make Connections', 'Set Schedule / Run']);
    expect(await stepLabels([record([], withConnection)], config(OLD))).toEqual(['Make Connections', 'Set Schedule / Run']);
  });

  it('a pack with nothing to configure has no step', async () => {
    expect(await stepLabels([record([])], config(NEW))).toEqual(['Set Schedule / Run']);
    expect(await stepLabels([record([])], config(OLD))).toEqual(['Set Schedule / Run']);
    expect(await stepLabels([], config(NEW))).toEqual(['Set Schedule / Run']);
  });

  it('fields hidden by a rule do not count, in either look', async () => {
    const hideAll = { rules: [{ match: {}, hidden: true }] };
    expect(await stepLabels([record([pp('c', 'A'), dpp('D')])], config(NEW, hideAll))).toEqual(['Set Schedule / Run']);
    expect(await stepLabels([record([pp('c', 'A')])], config(OLD, hideAll))).toEqual(['Set Schedule / Run']);
    // one visible field keeps the step
    const hideA = { rules: [{ match: { key: 'A' }, hidden: true }] };
    expect(await stepLabels([record([pp('c', 'A'), pp('c', 'B')])], config(NEW, hideA))).toEqual([
      'Configure Settings',
      'Set Schedule / Run',
    ]);
  });

  it('connections alone keep the step even when every setting is hidden', async () => {
    const hideAll = { rules: [{ match: {}, hidden: true }] };
    expect(await stepLabels([record([pp('c', 'A')], withConnection)], config(NEW, hideAll))).toEqual([
      'Make Connections',
      'Set Schedule / Run',
    ]);
  });

  it('keeps the step when the check fails, so the step shows the error', async () => {
    ctx.boomiConfig = config(NEW);
    fetchExtensions.mockRejectedValue(new Error('boom'));
    getMaps.mockResolvedValue([]);
    render(<ConfigureIntegration componentKey={KEY} integration={integration} onBack={() => {}} />);
    await waitFor(() => expect(document.querySelector('.boomi-wizard')).not.toBeNull());
    expect(shownLabels()).toEqual([
      'Make Connections',
      'Set Schedule / Run',
    ]);
  });

  it('an older server (no fields) keeps the previous look and its step, even when the new look was asked for', async () => {
    expect(await stepLabels([legacyRecord([{ key: 'A' }])], config(NEW))).toEqual(['Make Connections', 'Set Schedule / Run']);
  });
});

describe('the step info handed to the connections step', () => {
  it('says what the step holds, so its header is right from the first render', async () => {
    await stepLabels([record([pp('c', 'A')])], config(NEW));
    expect(stepProps.stepInfo).toEqual({ connections: false, settings: true, newLook: true });
    await stepLabels([record([pp('c', 'A')], withConnection)], config(NEW));
    expect(stepProps.stepInfo).toEqual({ connections: true, settings: true, newLook: true });
    await stepLabels([record([pp('c', 'A')], withConnection)], config(OLD));
    expect(stepProps.stepInfo).toMatchObject({ connections: true, newLook: false });
  });
});

describe('the title of the first step', () => {
  it('new look: settings and no connections', async () => {
    expect((await stepLabels([record([pp('c', 'A')])], config(NEW)))[0]).toBe('Configure Settings');
  });

  it('new look: connections and settings', async () => {
    expect((await stepLabels([record([pp('c', 'A')], withConnection)], config(NEW)))[0]).toBe('Connections & Settings');
    expect((await stepLabels([record([dpp('D')], withConnection)], config(NEW)))[0]).toBe('Connections & Settings');
  });

  it('new look: connections only is unchanged', async () => {
    expect((await stepLabels([record([], withConnection)], config(NEW)))[0]).toBe('Make Connections');
  });

  it('new look: settings that are all hidden count as no settings', async () => {
    const hideAll = { rules: [{ match: {}, hidden: true }] };
    expect((await stepLabels([record([pp('c', 'A')], withConnection)], config(NEW, hideAll)))[0]).toBe('Make Connections');
  });

  it('previous look: always Make Connections', async () => {
    expect((await stepLabels([record([pp('c', 'A')])], config(OLD)))[0]).toBe('Make Connections');
    expect((await stepLabels([record([pp('c', 'A')], withConnection)], config(OLD)))[0]).toBe('Make Connections');
  });
});
