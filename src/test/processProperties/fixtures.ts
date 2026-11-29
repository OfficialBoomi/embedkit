/**
 * @file fixtures.ts
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * Invented records and small helpers shared by the process property tests.
 */
import { buildFields } from '../../processProperties/fieldModel';
import { resolveOptions } from '../../processProperties/options';
import { resolveFields } from '../../processProperties/resolver';
import type { ExtensionRecord, ModelField, ResolveResult, ResolvedField } from '../../processProperties/types';
import type { PropertyField } from '../../types/ui';

export const COMPONENT_KEY = 'myIntegrations';

/** A process property field of the new wire contract. */
export function pp(componentId: string, key: string, extra: Partial<PropertyField> = {}): PropertyField {
  return {
    id: `pp:${componentId}:${key}`,
    kind: 'processProperty',
    componentId,
    componentName: extra.componentName ?? `Component ${componentId}`,
    key,
    label: key,
    processIds: ['proc-1'],
    ...extra,
  };
}

/** A dynamic process property field. */
export function dpp(name: string, extra: Partial<PropertyField> = {}): PropertyField {
  return {
    id: `dpp:${name.toLowerCase()}`,
    kind: 'dynamicProcessProperty',
    name,
    processIds: ['proc-1'],
    ...extra,
  };
}

/** A merged record of a newer server. */
export function record(fields: PropertyField[], extra: Partial<ExtensionRecord> = {}): ExtensionRecord {
  return {
    id: 'rec-1',
    environmentId: 'env-1',
    extensionGroupId: 'grp-1',
    connections: { connection: [] },
    processProperties: { ProcessProperty: [] },
    fields,
    ...extra,
  };
}

/** A merged record of an older server: only the old merged group. */
export function legacyRecord(
  values: Array<Record<string, unknown>>,
  extra: Partial<ExtensionRecord> = {}
): ExtensionRecord {
  return {
    id: 'rec-old',
    environmentId: 'env-1',
    extensionGroupId: 'grp-1',
    connections: { connection: [] },
    processProperties: {
      ProcessProperty: [{ id: 'combined', name: 'Process Properties', ProcessPropertyValue: values as any }],
    },
    ...extra,
  };
}

export function cfgFor(uiVersion: string | undefined, processProperties?: unknown, extra: Record<string, unknown> = {}) {
  return {
    components: { [COMPONENT_KEY]: { renderType: 'integration', ...(uiVersion ? { uiVersion } : {}) } },
    ...(processProperties ? { processProperties } : {}),
    ...extra,
  };
}

export const NEW = '1.10.0';
export const OLD = '1.9.1';

/** Builds the model, resolves the options and the fields in one go. */
export function run(
  records: ExtensionRecord[],
  boomiConfig: any,
  opts: { packName?: string; defaultTitle?: string } = {}
): { fields: ModelField[]; result: ResolveResult; resolved: ResolvedField[]; legacyServer: boolean } {
  const built = buildFields(records);
  const options = resolveOptions(boomiConfig, COMPONENT_KEY);
  const result = resolveFields(built.fields, { config: boomiConfig, options, ...opts });
  return { fields: built.fields, result, resolved: result.fields, legacyServer: built.legacyServer };
}

/** The resolved field with this key (or DPP name). */
export function get(resolved: ResolvedField[], keyOrName: string): ResolvedField {
  const f = resolved.find((r) => r.field.key === keyOrName || r.field.name === keyOrName);
  if (!f) throw new Error(`no field ${keyOrName}`);
  return f;
}
