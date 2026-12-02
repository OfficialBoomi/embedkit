/**
 * @file options.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 */
import { UI_VERSIONS, uiVersionAtLeast } from '../utils/ui-version';
import type { ProcessPropertyHelpTextMode } from '../types/process-properties.config';
import type { ResolvedOptions } from './types';
import { warnOnce } from './warn';

const HELP_MODES: ProcessPropertyHelpTextMode[] = ['below', 'popover', 'none'];

/** True for a valid help text display value. */
export function isHelpTextMode(v: unknown): v is ProcessPropertyHelpTextMode {
  return typeof v === 'string' && (HELP_MODES as string[]).includes(v);
}

/**
 * The options for a component, from `components[componentKey].uiVersion` and
 * `boomiConfig.processProperties`. The new look is `uiVersion` at or after 1.10.0; an explicit
 * option always wins over the default the look gives.
 *
 * With `legacyServer` (the records came from an older server) the old look is used whatever
 * `uiVersion` says, and one console warning is given when it asked for the new look.
 *
 * Defaults: `helpText` 'below' (new look) or 'none' (old look); `showDynamic` on in the new look;
 * `showSingleInstallDynamic` and `showSource` off; `labelPosition` 'top' (the old look ignores 'left').
 */
export function resolveOptions(
  boomiConfig: any,
  componentKey: string,
  opts: { legacyServer?: boolean } = {}
): ResolvedOptions {
  const asked = uiVersionAtLeast(boomiConfig, componentKey, UI_VERSIONS.SETTINGS);
  const newLook = asked && opts.legacyServer !== true;
  if (asked && !newLook) warnLegacyServer();
  const cfg = boomiConfig?.processProperties ?? {};
  const title = typeof cfg.title === 'string' && cfg.title.trim() !== '' ? cfg.title : undefined;
  return {
    newLook,
    helpText: isHelpTextMode(cfg.helpText) ? cfg.helpText : newLook ? 'below' : 'none',
    showDynamic: typeof cfg.showDynamic === 'boolean' ? cfg.showDynamic : newLook,
    showSingleInstallDynamic: cfg.showSingleInstallDynamic === true,
    showSource: cfg.showSource === true,
    labelPosition: newLook && cfg.labelPosition === 'left' ? 'left' : 'top',
    ...(title !== undefined ? { title } : {}),
    groups: cfg.groups && typeof cfg.groups === 'object' ? cfg.groups : {},
    ...(opts.legacyServer === true ? { legacyServer: true } : {}),
  };
}

function warnLegacyServer(): void {
  warnOnce(
    'the server did not send the settings fields (an older server), so the previous look and save are used even though uiVersion asked for the new look. Update the server to use the new look.'
  );
}

/**
 * The options of an older server: the old look, whatever `uiVersion` asked for, with one console
 * warning when it asked for the new look. Explicit `processProperties` options still win.
 * `resolveFields` calls this itself when it is given fields derived from an older server, so a
 * caller that forgets `legacyServer` still gets the old look.
 */
export function forceLegacyLook(options: ResolvedOptions, boomiConfig: any): ResolvedOptions {
  if (!options.newLook) return options.legacyServer ? options : { ...options, legacyServer: true };
  warnLegacyServer();
  const cfg = boomiConfig?.processProperties ?? {};
  return {
    ...options,
    newLook: false,
    legacyServer: true,
    labelPosition: 'top',
    helpText: isHelpTextMode(cfg.helpText) ? cfg.helpText : 'none',
    showDynamic: typeof cfg.showDynamic === 'boolean' ? cfg.showDynamic : false,
  };
}
