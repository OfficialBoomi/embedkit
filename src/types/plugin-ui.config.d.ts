/**
 * @file plugin-ui.config.d.ts
 * @typedef PluginboomiConfig
 * @license BSD-2-Clause
 * @support https://bitbucket.org/officialboomi/embedkit
 *
 * @description
 * Represents the overall UI configuration for the Boomi plugin.
 * This type allows defining form-specific configurations and
 * component-specific settings that control UI behavior, layout,
 * and display options.
 *
 * @property {Object.<string, FormConfig>} [form] - A mapping of form names to their configuration.
 * @property {Object.<string, string | Key | any>} [componentKey] - A mapping of component names to their configuration object or string value.
 */

import { AgentConfig } from './agent.config';
import { FormConfig } from './form.config';
import { ComponentKeyConfig } from './component-key.config';
import type { ProcessPropertiesConfig } from './process-properties.config';

export type ModalOffsetConfig = {
  /** Horizontal translation in px/rem/etc (positive pushes right, negative left). */
  offsetX?: number | string;
  /** Vertical translation in px/rem/etc (positive pushes down, negative up). */
  offsetY?: number | string;
};

/** Structural (non-CSS) theming options for callback dialogs (confirm and alert). */
export type DialogsConfig = {
  /** Confirm/cancel button order. Default 'cancel-first' matches today's behavior. */
  buttonOrder?: 'cancel-first' | 'confirm-first';
  /** Whether the type icon (success/warning/error) is shown. Default true. */
  showIcon?: boolean;
  /** For 'warning'-type dialogs, render the confirm button with the danger token family instead of primary. Default false. */
  destructiveVariant?: boolean;
};

/** Text shown by EmbedKit in a few shared situations. Every field is optional; defaults apply when omitted. */
export type MessagesConfig = {
  /**
   * Replaces the message shown when the session has ended or timed out, for example after
   * the token expired. Default: "Your connection to this section has timed out. Reload the
   * page to continue." The agent chat keeps its own message.
   */
  sessionEnded?: string;
};

export type PluginUiConfig = {
  /** Theme settings for the plugin UI. */
  theme?: Theme;

  /** Text overrides for shared messages (for example the session-ended message). */
  messages?: MessagesConfig;

  /** Structural options for callback dialogs (button order, icon, destructive styling). */
  dialogs?: DialogsConfig;

  /** Enable ai? Assumes you have passed your apiToken and model in the pre-auth before plugin is enabled. */
  enableAi?: boolean;

  /** Configuration settings for various forms in the plugin UI. */
  form?: Record<string, FormConfig>;

  /** Process property and dynamic process property settings: rules, help text, grouping. */
  processProperties?: ProcessPropertiesConfig;

  /** Configuration settings for various agents in the plugin UI. */
  agents?: Record<string, AgentConfig>;

  /** Configuration settings for various components in the plugin UI. */
  components?: Record<
    string,
    | string
    | (ComponentConfig & { modalOffset?: ModalOffsetConfig })
    // Backwards-compatible: allow nested arbitrary config objects per component key
    | Record<string, any>
  >;
};
