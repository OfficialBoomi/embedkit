/**
 * @file mapFieldsScopeRefusal.test.tsx
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * @description
 * What Map Fields shows, and what the host app is told, when the server refuses a request because it names
 * an environment outside the session's environment list (403 with code ENVIRONMENT_OUT_OF_SCOPE). The
 * session is still valid, so the user must see the server's message and nothing may report a session end.
 * The real `readJsonOrThrow`, `classifyMapError`, `Dialog` and `Notification` are used, with the props the
 * three Map Fields paths build (load, save, credential check). `UpdateMaps` itself is not mounted. A real
 * expired token (401) is the control: it must still report a session end on the same paths.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const ctx = vi.hoisted(() => ({
  value: { hostId: 'host-1', componentKey: 'key-1', tenantId: 'tenant-1' } as Record<string, unknown>,
}));

vi.mock('../../context/pluginContext', () => ({
  usePluginOptional: () => ctx.value,
  usePlugin: () => ctx.value,
}));
vi.mock('../../logger.service', () => ({
  default: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import Dialog from '../../components/ui/Dialog';
import Notification from '../../components/ui/Notification';
import { BoomiEvents, type EmbedKitEvent } from '../../events.service';
import { DialogHandlerRegistry } from '../../dialogs.service';
import { readJsonOrThrow } from '../../service/http';
import { classifyMapError } from '../../utils/mapErrors';
import { DEFAULT_SESSION_MESSAGE, resetSessionEpisode, setSessionMessage } from '../../utils/sessionError';

const SERVER_TEXT = 'This environment is not available in this session.';

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** The error the HTTP client really throws for a response. */
const thrownFor = async (res: Response) => {
  try {
    await readJsonOrThrow(res);
  } catch (e) {
    return e as { status: number; code?: string; message: string };
  }
  throw new Error('the response did not throw');
};

const refusal = () => thrownFor(json(403, { error: SERVER_TEXT, code: 'ENVIRONMENT_OUT_OF_SCOPE' }));
const expiredToken = () => thrownFor(json(401, { error: 'Invalid or expired token' }));

/** The load screen: the Dialog props UpdateMaps builds for "Could not load maps". */
const LoadScreen = ({ err }: { err: unknown }) => {
  const loadError = classifyMapError(err);
  return (
    <Dialog
      error={{
        header: 'Could not load maps',
        message: loadError.kind === 'unknown' ? String((err as Error).message) : loadError.message,
        errorType: 'error',
        onClose: () => {},
      }}
      origin="maps"
      sessionCode={loadError.code}
      showActionButton
      buttonLabel="Try again"
      onButtonClick={() => {}}
    />
  );
};

/** The save, delete and compile screen: the Dialog UpdateMaps builds for "Error Updating Maps". */
const SaveScreen = ({ err }: { err: unknown }) => {
  const { kind, message } = classifyMapError(err);
  const apiError = kind === 'unknown' ? (err as Error).message : message;
  return <Dialog error={{ header: 'Error Updating Maps', message: apiError, errorType: 'error', onClose: () => {} }} origin="maps" />;
};

describe('Map Fields, a request refused outside the environment list', () => {
  const events: EmbedKitEvent[] = [];
  let off: () => void;

  beforeEach(() => {
    events.length = 0;
    off = BoomiEvents.on('auth.session.ended', (e) => events.push(e));
    DialogHandlerRegistry.clear();
    setSessionMessage(undefined);
    resetSessionEpisode();
  });
  afterEach(() => {
    off();
    DialogHandlerRegistry.clear();
    setSessionMessage(undefined);
  });

  it('load: shows the server message and reports no session end', async () => {
    render(<LoadScreen err={await refusal()} />);
    expect(screen.getByText(SERVER_TEXT)).toBeTruthy();
    expect(screen.queryByText(DEFAULT_SESSION_MESSAGE)).toBeNull();
    expect(events).toHaveLength(0);
  });

  it('save, delete and compile: shows the server message and reports no session end', async () => {
    render(<SaveScreen err={await refusal()} />);
    expect(screen.getByText(SERVER_TEXT)).toBeTruthy();
    expect(screen.queryByText(DEFAULT_SESSION_MESSAGE)).toBeNull();
    expect(events).toHaveLength(0);
  });

  it('credential check: shows the server message and reports no session end', async () => {
    const { message } = classifyMapError(await refusal(), 100);
    render(<Notification type="Error" message={message} origin="maps" />);
    expect(screen.getByText(SERVER_TEXT)).toBeTruthy();
    expect(events).toHaveLength(0);
  });

  it('does not call the host sessionError handler, and the built-in dialog stays visible', async () => {
    const handler = vi.fn().mockResolvedValue(undefined);
    DialogHandlerRegistry.set({ sessionError: handler });
    render(<LoadScreen err={await refusal()} />);
    expect(handler).not.toHaveBeenCalled();
    expect(screen.getByText(SERVER_TEXT)).toBeTruthy();
  });

  it('control: an expired token (401) still reports a session end with the token code', async () => {
    render(<LoadScreen err={await expiredToken()} />);
    expect(screen.getByText(DEFAULT_SESSION_MESSAGE)).toBeTruthy();
    expect(events).toHaveLength(1);
    expect(events[0].data).toMatchObject({ origin: 'maps', code: 'TOKEN_REJECTED' });
  });
});
