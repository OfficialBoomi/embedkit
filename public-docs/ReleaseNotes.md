# EmbedKit — Release Notes

> This page tracks public releases of **Boomi EmbedKit**. For installation and upgrade steps, see [GettingStarted.md](./GettingStarted.md).

---

### Latest

![Version](https://img.shields.io/badge/version-v1.11.2-blue?style=for-the-badge)
![Status](https://img.shields.io/badge/status-stable-brightgreen?style=for-the-badge)

---

### All Releases

<details open>
  <summary><strong>v1.11.2</strong>: Connection field labels read as words, and a connection field that uses the platform default can stay empty</summary>

  **Upgrade notes**
  - **Needs `@boomi/embedkit` 1.11.2 only.** No server or SDK change. Nothing is renamed or removed in the data, and the public types are unchanged.
  - **If your embed relied on EmbedKit forcing a value** in a connection field that uses the platform default: it no longer does. The field can stay empty, keeps the pack's default and no longer blocks Save.

  **Changes**
  - 🆕 **Connection field labels:** a field id with underscores or hyphens shows as words (`private_certificate` shows as Private Certificate). To use the wording of Boomi's own screen, set a `label` in the config; see the [Configuration Reference](./ConfigurationReference.md#per-field-keys-for-connection-fields-and-process-properties).
  - 🆕 **Optional default fields:** an empty connection field that uses the platform default has no required marker, shows a short placeholder, and Save leaves it on its default. A field with its own value or a stored secret stays required. See the [Integrations Guide](./IntegrationsGuide.md) and the [Configuration Reference](./ConfigurationReference.md).

</details>

<details open>
  <summary><strong>v1.11.1</strong>: Map Fields shows the server's message when a request is refused outside the session's environment list, instead of a timed-out message</summary>

  **Upgrade notes**
  - **Needs `@boomi/embedkit` 1.11.1 only.** No server or SDK change. The refusal itself comes from `embedkit-server` 1.7.0 or later (see v1.11.0).
  - **If your host app acts on the `auth.session.ended` event:** in 1.11.0 and earlier, a refusal like this in Map Fields also fired it. In 1.11.1 it does not.

  **Fixed**
  - ✅ **Map Fields, a request refused outside the environment list:** the screen showed its session timed-out message and reported a session end, although the session was valid and reloading did not help. It now shows the server's message and reports no session end. An expired token, and every other error, behave as before.

</details>

<details open>
  <summary><strong>v1.11.0</strong>: The login environment list applies at once, per child account, and the server enforces it on every request; the settings screen aligns its Use default toggles and can put labels on the left</summary>

  **Upgrade notes**
  - **Deprecated: use v1.11.1 instead.** `@boomi/embedkit` 1.11.0 is deprecated on npm because 1.11.1 fixes the message Map Fields shows when a request is refused outside the session's environment list. 1.11.1 contains everything in 1.11.0 and changes nothing else in the product, and `latest` already points to it.
  - **The environment list changes need `embedkit-server` 1.7.0 or later** (built on `@boomi/embedkit-sdk` **1.8.0**). If you send no `environments` at login, nothing changes. Nothing is renamed or removed.
  - **Settings screen (new look):** the Use default toggles move. Nothing is renamed or removed, and the old look is unchanged.

  **Changes for embeds that send `environments`**
  - ✅ **A new list applies at once,** per account: every login replaces that account's list, and one account's login never changes another's. Before, a changed list could stay unused for a long time, and accounts of one parent could pick up each other's list.
  - ✅ **Enforced on the server:** connections, settings, maps, cross reference tables, schedules, Run, install, uninstall, execution history and process agent chat stay inside the list. A request outside it is refused with 403 `ENVIRONMENT_OUT_OF_SCOPE`. Uninstalling an integration that is also attached elsewhere detaches it from the listed environments only. See [Limiting environments](./IntegrationsGuide.md#6-limiting-environments).
  - ✅ **Small fixes:** remembered list filters are cleared on logout and drop environments that are no longer offered, and an empty environment dropdown says so instead of showing a load error.
  - 🆕 **Opt-in `requireEnvironmentScope: true`** in the login body refuses a login without a list (422).

  **Settings screen (new look)**
  - ✅ **Use default toggles line up** in one column to the right of the inputs on wide screens, and sit at the right end of the label row on screens up to 640px. See [Settings guide](./SettingsGuide.md).
  - 🆕 **Opt-in `processProperties.labelPosition: 'left'`** puts the label of every field on the Connections & Settings form, connection fields included, left of its input on screens wider than 640px; `--boomi-settings-label-width` sets the label column width. On phones the label stays on top.

</details>

<details open>
  <summary><strong>v1.10.0</strong>: A secret box and a Save that writes only what the user changed for every embed, and an opt-in new settings screen with typed inputs, help text, Use default, rules and dynamic process properties</summary>

  **Upgrade notes**
  - **Needs `embedkit-server` 1.6.0 or later** (built on `@boomi/embedkit-sdk` **1.7.0**). With an older server the settings screen keeps today's look and today's save, even when `uiVersion` asks for the new look, and logs one console warning.
  - **If you change no configuration**, users see today's settings screen, except for the secret box below.
  - **Everything else is opt-in.** The new look is behind `components.<componentKey>.uiVersion: '1.10.0'` (for the agent configure panel, the key is the agent pack's id), and `processProperties` is off until you configure it. See the [Settings guide](./SettingsGuide.md).
  - **Event subscribers:** `connection.extensions.updated` gains two optional fields. Nothing is renamed or removed.

  **Changes for every embed** (no opt-in)
  - ✅ **Save writes only what the user changed:** Before, Save sent every value on the screen and could overwrite values that other processes of the same integration held. An untouched field is no longer written. Needs `embedkit-server` 1.6.0 or later (see Upgrade notes).
  - ✅ **One box for a key shared by components:** In today's look, process properties that share a key across components show as one box with a small shared icon, as in 1.9.1. A change is saved to every component holding that key, and an unchanged box writes nothing.
  - ✅ **A secret box:** A password property is a password input with an eye button that shows only what the user typed. A stored secret shows an empty box with the placeholder "Saved. Type to replace." and a "?" note next to the label. An empty box keeps the stored secret.
  - ✅ **Secret values stay out of logs:** The SDK request log redacts the values of secret process properties and encrypted connection fields, and the server's save debug log prints counts only. Needs `embedkit-server` 1.6.0 or later (`@boomi/embedkit-sdk` 1.7.0).
  - ✅ **A rejected save stays on the screen:** When the platform rejects a save, the screen now stays open and shows the error. Before, it reported success.
  - ✅ **Fewer requests for settings-only packs:** A pack with no connections makes no save request when nothing changed, and a save there no longer re-runs the map function browse.

  **New** (opt-in: `uiVersion: '1.10.0'`)
  - 🆕 **The new settings look:** one card per component; typed inputs (number, checkbox, date, and a drop-down for allowed values); help text; a **Use default** toggle on editable, optional properties (switching it on returns to the author's default; switching it off keeps the shown value as the customer's own); a notice when a value differs between the processes that use it; and nothing required unless a rule says so. The first wizard step is titled **Configure Settings** (settings only) or **Connections & Settings** (both).
  - 🆕 **Input widths by type:** inputs get a width that fits their type on wide screens and fill the card on narrow ones. New `--boomi-settings-input-max-width-*` tokens (`text`, `secret`, `select`, `date`, `number`) change them. See [Settings tokens](./ConfigurationReference.md#settings-new-look).
  - 🆕 **Dynamic process properties** appear in their own card, never required, with the same rules and Save. An empty value means the process decides, and a saved value is replaced by a process step that sets the same property. Dates show the date only and are saved as local midnight, as Boomi's own screen does.

  **Opt-in** (nothing changes unless you configure it)
  - 🆕 **`processProperties` rules:** `rules` pick fields with `match` selectors (`label`, `labelRegex`, `helpTextRegex`, `component`, `componentRegex`, `key`, `dpp`, `dppRegex`, `type`, `pack`) and set `label`, `hidden`, `readOnly`, `required`, `order`, `validation`, `placeholder`, `stripMatch`, `helpText`, `allowCustom`, `inputMode`, the CSS class options and `attrs`. Rules work on today's look too.
  - 🆕 **More `processProperties` options:** `helpText` (`'below'`, `'popover'` or `'none'`), `showDynamic`, `showSingleInstallDynamic` (single-install packs share one record per environment, so their dynamic properties stay hidden unless you ask), `showSource`, `title` and `groups`.
  - 🆕 **Old config still works:** `form['processPropForm-combined'][<key>]` and `form.connectorForm[<key>].validation` keep applying, before the rules. See [Moving from the old config](./SettingsGuide.md#9-moving-from-the-old-config).

  **CDN**
  - The CDN build 1.10.0 carries the same changes in the agent configure panel.

  **For developers**
  - 🆕 **Two optional event fields:** `connection.extensions.updated` adds `updatedProperties` (`{ componentId, key }[]`) and `updatedDynamicPropertyNames` (`string[]`), identifiers only. `updatedFieldKeys` is unchanged.
  - 🆕 **A hook option:** `updateFromCombined` of `useUpdateEnvironmentExtensions` takes an optional last argument `{ refreshMaps }` (default `true`). `false` skips the map function browse after the update. Existing calls are unchanged.

  **Docs**
  - New [Settings guide](./SettingsGuide.md). [Integrations Guide](./IntegrationsGuide.md): the settings step of the setup wizard.
  - [Configuration Reference](./ConfigurationReference.md): the `processProperties` option and the new event fields. Fixes: the `form.connectorForm` example showed `label` and `inputMode`, which are never read there (labels use `form['connectionForm-<connectionId>']`); the agent panel heading is set under `agents[<componentKey>].form.configureAgent`, not top-level `form`. Newly documented: `components[<key>].updateConnections` (`showTitle`, `title`, `showDescription`, `description`) and the per-field keys of `form['connectionForm-<connectionId>']` and `form['processPropForm-combined']`.

</details>

<details open>
  <summary><strong>v1.9.1</strong>: Cross Reference Tables screen polish: Cancel and Save at the top and in full screen, no pinned first column, and two new options</summary>

  **Upgrade notes**
  - UI only: no server or SDK change is needed. The CDN embed does not include this screen.
  - **Two visible changes for hosts that turned the screen on:** the first column no longer stays in place while the grid scrolls sideways, and **Cancel** and **Save** moved from below the grid to a bar above the toolbar. The bar keeps the `.boomi-crt-savebar` class.
  - **Custom CSS:** `.boomi-crt-savebar` now sits inside `.boomi-crt-workspace`, above the toolbar, with its spacing below it instead of above it. A selector that expects it as a direct child of `.boomi-crt-screen`, or an override of its top margin, no longer matches or applies.

  **Fixes**
  - 🐛 **Save in full screen:** Cancel and Save were hidden behind the full screen view, so a table could not be saved from it. They are now in a bar at the top of the full screen view.

  **Opt-in** (nothing changes unless you configure it)
  - 🆕 **Two options under `crossReferenceTables`:** `showDuplicateKeyWarning` (default `true`; `false` hides the duplicate key chip and highlight, and blank keys still warn) and `showReset` (default `true`; `false` hides **Reset to defaults**). See [Cross Reference Tables](./ConfigurationReference.md#cross-reference-tables-crossreferencetables).

</details>

<details open>
  <summary><strong>v1.9.0</strong>: A Cross Reference Tables screen where your users view an integration's cross reference tables and edit their own copy, off until you turn it on, and UI fixes and improvements for every embed, such as long card titles wrapping to three lines</summary>

  **Upgrade notes**
  - **The Cross Reference Tables feature changes nothing until you turn it on.** The screen is behind `components.<componentKey>.crossReferenceTables.enabled`, which is off by default. A host that does not set it gets no new menu item, no new wizard step and no new request from this feature.
  - **The UI fixes and improvements below apply to every embed**, with or without the flag. If your own CSS targets the integration cards, read the Custom CSS note in that list.
  - **Needs the matching SDK and server.** Publish `@boomi/embedkit-sdk` first, then deploy embedkit-server, then upgrade EmbedKit. With the screen on and an older server, it says "This server does not support cross reference tables yet. Update the embedkit server and try again." and the "Last saved" line never appears.
  - **Optional server settings:** `CRT_SAVE_BODY_LIMIT_MB` (default `8`), `CRT_SAVE_LOCK_WAIT_SECONDS` (default `10`), `CRT_SAVE_LOCK_TTL_SECONDS` (default `120`), `CRT_HISTORY_CACHE_SECONDS` (default `60`), `CRT_DEFINITION_CACHE_MB` (default `64`) and `CRT_DEFINITION_FRESH_SECONDS` (default `30`). See [Server settings](./IntegrationsGuide.md#server-settings).
  - **Two new events.** If you subscribe to every event with `'*'`, you also receive `crossReference.table.saved` and `crossReference.table.reset` once users save, and a `switch` over `event.type` that must cover every case needs two new branches. See [Events & Callbacks](./ConfigurationReference.md#10-events--callbacks).
  - **Publishers:** the tables your customers can edit are the ones ticked as overrideable on the top-level published process. See [Where tables come from](./IntegrationsGuide.md#where-tables-come-from).
  - The CDN embed does not include this screen.

  **UI fixes and improvements** (apply to every embed, not opt-in)
  - ✅ **Card titles:** a long title on an integration card now wraps to up to three lines, then ends with an ellipsis. This covers the card view of the Integrations list and the Add Integration catalog cards; the table view is unchanged.
  - ✅ **Card layout:** on the Integrations list cards, the title and description now sit together at the top and the connector icons at the bottom, level across a row. The catalog cards use the same classes, so they pick up the title wrap and spacing too.
  - ✅ **Actions menu:** with the 1.7 UI and the type row off (the default there), the ⋮ menu lines up with the first line of the title.
  - ✅ **Small visual fixes** to the integration cards and their icons.
  - ✅ **Custom CSS:** class names are unchanged, but the title row and description now sit inside one extra block, so a selector that expects them as direct children of `.boomi-integration-card__content` (for example one written with `>`) no longer matches on the Integrations list cards.

  **Fixes** (needs the matching SDK and server)
  - 🐛 **Single-install connections and process properties:** For a single-install integration, **Edit Connections** (and the connections step of the setup wizard) listed every connection and every process property in the environment, including those that belong to other integrations installed there. It now lists only those of the integration's own processes, the same as a multi-install integration. Saving changes only the values shown. If you relied on seeing other integrations' values on this screen, check it after upgrading.

  **Fixes** (UI only, no server or SDK change needed)
  - 🐛 **Edit Schedule:** the full-screen loading cover no longer stays on after a Save that fails (the schedules could not be loaded, there is no environment, or the update was refused), so the error under it can be read.
  - 🐛 **A confirmation after Save:** after a successful Save in **Edit Schedule** the user stays on the screen and sees "Schedule saved." (a Save with nothing to send says "No changes to save."). After a successful Save in **Edit Connections**, the Integrations list opens with its existing "Integration updated successfully!" message. Before, both jumped back to the list and said nothing. Cancel and a failed Save show no message. **Edit Maps** (which saves each change as it is made) and the setup wizard are unchanged.
  - 🐛 **Edit Schedule load error:** the message now names the environment (its name and id). When the platform has no runtime attached to the environment, it says so: "No runtime is attached to environment ... Attach one in Boomi." Any other failure keeps its reason, with the environment in front.

  **New** (behind `crossReferenceTables.enabled`)
  - 🆕 **Cross Reference Tables screen:** Pick a process and a table, see the publisher's default rows, press **Override** and edit your own copy in a grid that works like a spreadsheet: arrow keys, Enter to edit, copy, cut and paste, insert, duplicate, move and delete rows, undo and redo, find and replace, full screen, and a **Keyboard shortcuts** window from the help icon. The headers and the match type (exact, wildcard or regex) come from the publisher and cannot be changed. A table has up to 20 columns and 10,000 rows. **Reset to defaults** puts the publisher's rows back once the user saves. Blank and duplicate keys show as warning chips that jump to the next flagged row.
  - 🆕 **Three entry points:** An **Edit Cross Reference Tables** item in the integration's ⋮ menu; a **Cross Reference Tables** step in the setup wizard, between Map Fields and Set Schedule / Run (shown for every integration while the feature is on; a pack without editable tables says "No editable cross reference tables"); and **Open Cross Reference Table** in the menu of a Cross Ref Lookup card on Map Fields, which opens the screen with that table selected (only for lookups that name their table directly).
  - 🆕 **Saving:** **Save** writes the whole open table for the open process and reads it back. A table that other processes of the same integration also use gets a split **Save** button, **Save to this process** and an arrow with **Save to other processes that share this table...**, which opens a confirmation listing each other process with what will happen there, then saves them one after another with a result for each and a retry for the failures a second try can fix (a table someone else changed says to reload it instead; nothing is rolled back). Restoring defaults works the same way. If someone changed the table after it was loaded, a prompt offers **Overwrite**, **Reload table** or **Keep editing**. A table too large for the server is refused before it is sent. While a save runs, a small wait window covers the whole screen. For a single-install integration the processes share one copy of a table, so there is no "Save to other processes" item and a save in one process updates the others on screen.
  - 🆕 **In the setup wizard:** **Next**, **Back** and **Cancel** ask first when a table has unsaved edits (**Discard and continue** or **Keep editing**). **Next** does not save by itself.
  - 🆕 **A "Last saved" line:** Under the chips, one line such as `Last saved by <email> on <date>` (or `Defaults restored ...`), built from the plugin's own record of saves and the last save Boomi recorded for the environment. Boomi records saves per environment, not per table, and the user it names is the account the server uses to talk to Boomi. Naming a user needs the Boomi right to view audit logs. Nothing is shown when the server cannot say. `showHistory: false` hides it and makes no request for it.
  - 🆕 **Two new events:** `crossReference.table.saved` (`{ integrationPackInstanceId, environmentId, processId, tableId, rowCount, changedRowCount? }`, once for each process saved) and `crossReference.table.reset` (`{ integrationPackInstanceId, environmentId, processId, tableId }`, once for each process restored). They carry ids and counts, never cell values.
  - 🆕 **Your own dialogs:** The confirmations for leaving with unsaved edits, **Reset to defaults**, deleting several rows and the wizard's unsaved edits use the standard `confirm` dialog, so a `confirm` handler covers them (`source.componentName` is `CrossReferenceTables`). The wait window, the conflict prompt and the shared-table confirmation are built in. See [Cross reference table confirmations](./ConfigurationReference.md#cross-reference-table-confirmations).

  **Opt-in** (nothing changes unless you configure it)
  - 🆕 **Options under `crossReferenceTables`:** `enabled` (default `false`), `menuLabel` (default "Edit Cross Reference Tables"), `title` (default "Cross Reference Tables"), `unavailableTables` (`'disabled'` by default, or `'hidden'`: what to do with a table that cannot be edited here), `wizardStep` (default `true` when enabled; `false` removes the wizard step) and `showHistory` (default `true`). See [Cross Reference Tables](./ConfigurationReference.md#cross-reference-tables-crossreferencetables).
  - 🆕 **Cross Reference Tables colors:** new `--boomi-crt-*` tokens style the grid, its toolbar, the key warnings and the find matches. Each falls back to an existing theme token, so without them the screen follows your theme. See [Cross Reference Tables tokens](./ConfigurationReference.md#cross-reference-tables).

  **Docs**
  - [Integrations Guide](./IntegrationsGuide.md): new section 10, Cross Reference Tables. The Upgrade checklist is now section 11.
  - [Configuration Reference](./ConfigurationReference.md): the `crossReferenceTables` options, the two new events, the confirmations for dialog handlers and the `--boomi-crt-*` tokens.

</details>

<details open>
  <summary><strong>v1.8.1</strong>: Fixes the "Invalid or expired token" error after logging out and back in, with a friendlier session message you can customize, adds page size, position and styling options for the integrations list pagination, adds a Sort by menu with Created and Last viewed, remembers the page, filters and sort when going back to the integrations list, lets users delete every schedule of an integration, and fixes edits to Hour schedules not being saved</summary>

  **Upgrade notes**
  - The session fix and the pagination options are UI only: no server or SDK change is needed.
  - The Sort by menu for Name, Description and Environment, going back to the same page, and the optional `userId` are UI only. Sorting by **Created** and **Last viewed** also needs the matching `@boomi/embedkit-sdk` and EmbedKit server releases (publish the SDK first, then deploy the server). On an older server the list still loads, in its default order, and EmbedKit stops offering Created and Last viewed.
  - Deleting every schedule of an integration also needs the matching EmbedKit server release. On an older server the schedule screen works as before, and deleting the last schedule is still refused.
  - CDN users get the fix when they move to the matching `@boomi/embedkit-cdn` version.
  - If your app lets a user sign out and back in without reloading the page, start the new session by calling `BoomiPlugin(...)` with a new nonce before you render a component. See [Authentication Flow](./GettingStarted.md#authentication-flow).

  **Changes for every embed** (no opt-in)
  - ✅ **Logging out clears the in-memory session:** `DestroyPlugin({ clearAuth: true })` now also forgets the access token. Until the next `BoomiPlugin(...)` call starts a new session, API calls fail at once with the session-ended message (the error carries the code `MISSING_BEARER`). Before, they kept working with the old token until it expired (up to 10 minutes).
  - ✅ **No session means a fast error:** When no session can be started (for example the nonce was already used and no refresh cookie is available), the error now appears immediately instead of after about 10 seconds.

  - ✅ **A friendlier session-ended message:** When the session has ended or timed out, EmbedKit now says "Your connection to this section has timed out. Reload the page to continue." instead of asking the user to sign in, which was wrong for apps where the user is still signed in. This replaces the three earlier wordings ("Your session has ended. Please sign in again.", "Your session has expired. Reload the page and sign in again." in Map Fields, and the server's "Invalid or expired token" shown as is). The agent chat keeps its own message.
  - ✅ **Match on the error code, not the text:** A request with no session fails with `code: 'MISSING_BEARER'`. A server `401` (token invalid or expired) now carries `status: 401` and `code: 'TOKEN_REJECTED'`, and its message is the session-ended message instead of "Invalid or expired token" (the server's own text stays in `error.body`). If your app matched the old message text, match `error.code` instead.
  - ✅ **A new event for hosts:** `auth.session.ended` (with `outcome: 'error'`) tells your app when a part of the UI shows the session-ended message, and which part (`data.origin`: `auth`, `maps` or `agent-chat`). If you subscribe to every event with `'*'`, you now also receive it, and a `switch` over `event.type` that must cover every case needs a new branch. See [Events & Callbacks](./ConfigurationReference.md#10-events--callbacks).

  - ✅ **Delete every schedule of an integration:** The last schedule can now be deleted and saved, matching the Boomi platform. Needs the updated EmbedKit server (see Upgrade notes). A bad schedule request now returns one readable sentence instead of a block of JSON.
  - ✅ **An integration with no schedule opens empty:** The schedule screen no longer shows a placeholder schedule. It shows "No schedule is set. This integration will not run on a schedule." with the **Add** button. Before, finishing the setup wizard saved that placeholder as a real schedule the user never chose. Finishing the wizard with no schedule now saves nothing.
  - ✅ **A failed load cannot be saved over:** If the current schedules cannot be loaded, the screen shows the error, and **Save** (or **Next** in the wizard) sends nothing, so an empty form never replaces real schedules.

  - ✅ **Going back keeps your place:** Going back to the integrations list from an integration now returns to the page you were on. Where the filter button is shown (the 1.7 UI), the environment and connector filters you picked stay selected too. This is remembered for the length of the browser tab, so a new tab starts on page 1. The search is not remembered: after a search, going back shows page 1 with the same filters and an empty search. If the remembered page no longer exists, the last page is shown. The `useFetchIntegrationPackInstances` hook takes an optional `initialPage` for the same purpose.

  **New** (1.7 UI: on by default at `uiVersion: '1.7.0'`; turn it on for older components with `integrations.sort.show`)
  - 🆕 **Sort by menu:** A **Sort by** menu sits left of the grid and table toggle, so the card view can be sorted too (before, only the table headers could). It offers Name, Description, Environment, Created and Last viewed, plus **Default order**, the order the list always had and the one selected until the user picks another. Picking an option starts it in its natural direction (A to Z, newest first) and picking it again reverses it. The table headers and the menu stay in step. Sorting runs on the server across the whole list, not just the visible page, and returns to page 1. See [List filter and sorting](./ConfigurationReference.md#list-filter-and-sorting).
  - 🆕 **Sort by Created and Last viewed:** Created uses the date Boomi recorded when the integration was installed. Integrations installed before Boomi recorded a date count as the oldest and keep Boomi's own order. Last viewed orders by when the user last opened an integration to configure or run it, and integrations never opened come last. It is kept on the EmbedKit server for each user: under your own `userId` when you pass one to `BoomiPlugin(...)`, otherwise under an id kept in the browser, and as one list shared by the customer account when neither is available. Updated is not offered, because Boomi records no update date for an installed integration. The `useFetchIntegrationPackInstances` hook accepts the two new sort values and returns `sortUnsupported`, which is `true` when an older server could not do the sort.
  - 🆕 **The sort choice is remembered:** The sort a user picks is kept in their browser, so it survives going back to the list and reloading the page.

  **Opt-in** (nothing changes unless you configure it)
  - 🆕 **Your own user id:** pass an optional `userId` to `BoomiPlugin(...)` (an opaque id such as a database key, not an email address) so each of your users gets their own Last viewed order. Leave it out and EmbedKit uses an id kept in the browser. See [BoomiPlugin options](./ConfigurationReference.md#1-boomiplugin--initialization-options).
  - 🆕 **Sort by options:** `integrations.sort.show`, `integrations.sort.options` (choose and order the options) and `integrations.sort.default` (start sorted, for example `{ by: 'lastViewed', dir: 'desc' }`). See [List filter and sorting](./ConfigurationReference.md#list-filter-and-sorting).
  - 🆕 **Sort by tokens:** new `--boomi-sortmenu-*` tokens restyle the Sort by button and menu. Without them the look is unchanged. See [List filter, sorting and tables](./ConfigurationReference.md#list-filter-sorting-and-tables).
  - 🆕 **Your own wording:** set `messages.sessionEnded` in `boomi.config.js` to replace the text of the session-ended message. See [Session-Ended Message](./ConfigurationReference.md#session-ended-message).
  - 🆕 **Your own dialog:** register `dialogHandlers.sessionError` to show the session-ended message in your own UI. EmbedKit hides its built-in message when it is registered and calls it once per session. It works in the npm package and in the CDN embed (for the chat). See [`sessionError`](./ConfigurationReference.md#sessionerror).
  - 🆕 **Pagination options for the integrations list:** `integrations.pagination` sets how many integrations show per page (`pageSize`, 1 to 30, default 12), where the page controls sit (`position`: `top`, `bottom`, `sticky-top` or `fixed-bottom`), their alignment, and inline styles for each part. The `useFetchIntegrationPackInstances` hook takes an optional `pageSize`. See [Pagination](./ConfigurationReference.md#pagination-integrationspagination).
  - 🆕 **Pagination colors:** new `--boomi-pagination-*` tokens recolor the page controls (page numbers, current page, label, input border and the pinned background). They apply to every list that shows page controls. Without them the colors are unchanged. See [Pagination tokens](./ConfigurationReference.md#pagination-tokens).

  **Bug fixes**
  - 🐛 **Edits to an Hour schedule were not saved:** On a schedule of type Hour, changing the start time, end time or interval and saving kept the old values. The edits are now saved, and a new Hour schedule saves the values shown on screen.
  - 🐛 **"Invalid or expired token" after signing out and back in:** In an app that signed out and back in without a page reload, a request that started while the new session was still being set up could use the previous, already expired token and fail. The list then stayed in error until the page was reloaded. EmbedKit now waits for the new session, or refreshes an expired token first, before sending a request.

</details>

<details open>
  <summary><strong>v1.8.0</strong>: Partner default mappings in Map Fields, a full Transformation Editor, and environment lists that no longer time out</summary>

  **Upgrade notes**
  - **Server first:** deploy `embedkit-server` built on `@boomi/embedkit-sdk` **1.5.5**. Map Fields needs it to show the partner's default mappings, and environment dropdowns need it to stop timing out. With an older server, Map Fields shows only the customer's own mappings, as in 1.7.x.
  - **Optional server setting:** `ENVIRONMENT_STATUS_BUDGET_MS` (default `15000`) limits how long one environment list spends resolving runtime status.
  - The full Editor and the online-only filter are opt-in. Nothing else needs a configuration change.

  **Changes for every embed** (no opt-in)
  - ✅ **Partner default mappings in Map Fields:** Maps show the partner's default mappings and functions next to the customer's own, including packs installed in the Boomi UI rather than through EmbedKit. A customer mapping to the same target replaces the default. Saving writes only what the customer changed, never an untouched default. Removing a customer mapping brings the default back.
  - ✅ **Hide functions:** A **Hide** button in the Transformations column collapses every function into one card, **Functions (N)**, with all inputs on the left and one dot for the outputs, so the mapping lines are easier to follow. **Show** brings the list back.
  - ✅ **Faster environment dropdowns:** Dropdowns ask for environment names only and skip the per-environment runtime status lookup they never displayed.

  **Opt-in**
  - ✅ **Full Transformation Editor** (`updateMaps.allowFullEditor`, default `false`): Build any function type the Platform API can create. Pick a category (String, Math, Numeric, Date, Property, Language, Scripting) and a function, fill in its settings, defaults and caching, and test it where it can run locally. Custom Scripting takes JavaScript or Groovy (1.5 or 2.4); only JavaScript can be tested here. Connector Call and SQL Lookup are not offered, because the API cannot create them. See [Transformation Editor § 12](./TransformationEditor.md#12-the-full-editor-allowfulleditor).
  - ✅ **Choose the editors** (`updateMaps.allowAiEditor`, default `true`): With both editors on, the modal shows **AI** and **Editor** tabs. With one on, it shows that editor with no tabs. **Add** opens whichever is on; it does not depend on `enableAi`.
  - ✅ **Edit functions in place:** With the full Editor on, **Edit** on a supported platform-defined function opens it as itself, with its settings and pins, instead of converting it to a script. A partner default you change is saved as the customer's override.
  - ✅ **Online-only environment dropdowns** (`environmentSelect.onlineOnly`, default `false`): List only environments whose runtime is ONLINE. The server checks every environment before paging.

  **Theming**
  - ✅ The Transformation Editor uses the standard tab, input, dropdown and button styles. New `--boomi-fn-editor-*` and `--boomi-fn-*` tokens cover its sections, script editor border, Inputs and Outputs panels, Test Output boxes and remove icons, each falling back to the standard tokens. Editor inputs are under form name `transformationEditor`, so `form.transformationEditor.<field>` overrides apply. See [Configuration Reference → Transformation Editor](./ConfigurationReference.md#transformation-editor-editor-tab).
  - The AI tab's inputs, outputs, AI prompt and buttons moved from fixed colours to the standard tokens, so they now follow your theme.

  **Bug fixes**
  - 🐛 **Environment lists timed out:** On accounts with many environments, `GET /api/v1/environments` ran past the 30-second router limit and failed. Browsers reported it as a CORS error, because the router's timeout response has no CORS headers. Status is now resolved in batches with a time limit, and dropdowns don't ask for it.
  - 🐛 **Groovy scripts became JavaScript on save:** A script's language is now kept when it is loaded and saved.

  **Server and SDK changes** (`embedkit-server`, `@boomi/embedkit-sdk` 1.5.5)
  - ✅ `GET /api/v1/environments` accepts `onlineOnly` and returns `statusPartial: true` when status was not resolved for every environment in time.
  - ✅ The SDK resolves environment status in batches (one query per 50 environments and per 50 runtimes) within `statusBudgetMs`, and reads each map with the partner's defaults included. See the SDK release notes.

  **Docs**
  - [Transformation Editor](./TransformationEditor.md): new § 12 for the full Editor; theming updated; table of contents now lists §§ 11–12.
  - [Configuration Reference](./ConfigurationReference.md): `updateMaps.allowAiEditor` and `allowFullEditor`, and the Transformation Editor tokens.
  - [Integrations Guide](./IntegrationsGuide.md): `environmentSelect.onlineOnly`.

</details>

<details open>
  <summary><strong>v1.7.4</strong>: Republish of 1.7.3 so the CDN package carries the correct bundle</summary>

  **Upgrade notes**
  - **Same UI code as 1.7.3.** `@boomi/embedkit` 1.7.4 contains no code changes from 1.7.3. Nothing changes for apps that install the npm package.
  - **CDN users: move to `@boomi/embedkit-cdn` 1.7.4.** `@boomi/embedkit-cdn` 1.7.3 was published with older bundle files (without the dialog handlers or the 1.7.2 and 1.7.3 Map Fields changes) and should not be used. If you load the CDN through jsDelivr or unpkg without a version, you receive the correct files once 1.7.4 is the `latest` release. If you pin a version, change it to 1.7.4.
  - The 1.7.3 changes below are all in 1.7.4.

</details>

<details open>
  <summary><strong>v1.7.3</strong>: Dialog handlers for your own confirm, alert and toast dialogs; Map Fields shows errors when a credential check fails</summary>

  **Upgrade notes**
  - Dialog handlers are opt-in and UI only: nothing changes until you register a handler, and the built-in dialogs behave exactly as before. No server or SDK change is needed for them.
  - The Map Fields error messages are UI only: they apply after upgrading the UI / CDN bundle and need no server change.
  - **Server, recommended:** deploy `embedkit-server` **1.4.4** (built on `@boomi/embedkit-sdk` **1.5.4**). Map Fields waits for an install's default mappings (see below), and the server answers a credential check for an offline runtime after 25 seconds instead of leaving the request to time out, and it no longer returns the typed password in the response. Optional setting: `MAP_BROWSE_TIMEOUT_MS` (default `25000`, `0` turns the limit off).

  **New (opt-in)**
  - ✅ **Dialog handlers:** Pass `dialogHandlers` to `BoomiPlugin` (or `window.BoomiEmbed` in the CDN embed) with a `confirm`, `alert` and/or `toast` function. EmbedKit calls your function instead of showing its own SweetAlert dialog or toast, so you can use your own component, for example Angular Material's `MatDialog`. For a confirm, EmbedKit waits for your answer and proceeds only when it is strictly `true`; `false`, `undefined`, an error or no answer cancels, and the built-in dialog is never shown as a fallback once a handler is registered.
  - ✅ **Close your dialog when EmbedKit gives up:** Every confirm and alert request carries an `AbortSignal`. EmbedKit stops waiting after `timeoutMs` (default 120 seconds) and aborts the signal so your dialog can close.
  - ✅ **`DialogHandlerRegistry`:** `set()`, `get()` and `clear()` register or remove handlers at any time without a reload. Exported from `@boomi/embedkit` and available as `BoomiEmbedKitCdn.DialogHandlerRegistry` in the CDN build.
  - ✅ **Which actions ask for confirmation:** Delete integration, Run Now, disconnect all mappings, delete transformation and delete agent chat. Each request says whether the action is `destructive`.

  **Changes for every embed** (no opt-in)
  - ✅ **Map Fields shows credential-check errors:** When checking a connection's password fails (the runtime is offline, the check times out, or a network or server error occurs), the "Credentials required" popup shows a message and keeps what you typed. Save is disabled while a check is running, and nothing is retried automatically. If the maps fail to load, Map Fields shows "Could not load maps" with a **Try again** button instead of "No Maps Found", and a failed map save shows a readable error.
  - ✅ **`errorDetail` from `useFetchMapExtensions`:** The hook also returns the underlying error, which can carry an HTTP `status` (`0` means no response arrived). Existing fields are unchanged.
  - ✅ **Confirmations open from the click:** Delete, Run Now, disconnect and delete-transformation confirmations are now opened by the click itself, so only one is open at a time and a second click while one is open is ignored. Confirmations in the mapping canvases act on the map as it is when you answer, not as it was when the dialog opened. The dialog looks and behaves the same.
  - ✅ **Map Fields waits for default mappings after an install:** The partner's default mappings are copied after an install finishes, so a map opened right away could show an empty canvas, and saving it could leave those defaults out. Opening or saving a map now waits for the copy to finish. Map Fields shows the usual loading state and retries on its own, a few times, if the copy is still running. Saves are held until the copy is done. This needs `embedkit-server` 1.4.4; with an older server nothing waits and behavior is unchanged.

  **Bug fixes**
  - 🐛 **Typed credentials were exposed after a failed check:** The values entered in the credentials popup were written to the browser console (production builds too) and, with an older server, returned in the check's response. The UI now logs only how many checks failed; the matching server stops returning them.
  - 🐛 **Map Fields could open empty right after an install:** Opening a map before the install's default mappings were copied showed an empty canvas, and saving that map could leave the defaults out for good. See *Map Fields waits for default mappings* above.

  **Server and SDK changes** (`embedkit-server`, `@boomi/embedkit-sdk`)
  - 🐛 **Execution History now shows the newest runs:** For integrations with many runs, the history could stop at an old date and showed at most 30 runs per pack. It now returns the newest 500 runs per integration pack, newest first, with no gaps or duplicates when runs share the same second. Hosted embeds get this when the server is updated; no UI upgrade is needed. If you run your own server, update `embedkit-server` and `@boomi/embedkit-sdk`. Optional settings: `EXECUTION_HISTORY_MAX_RUNS` (default `500`) and `EXECUTION_HISTORY_CACHE_SECONDS` (default `10`, `0` turns the cache off).
  - ✅ **SDK response fields:** `ExecutionSummaryRecordService` results can include the optional fields `totalFound`, `capped`, `maxRuns` and `partial`. Existing fields are unchanged. The default `maxRuns` for direct SDK callers changes from 30 to 500.
  - 🐛 **Installs no longer time out while default mappings are copied:** An install waited for the partner's default mappings to be copied before it responded. On hosted servers that could pass the 30-second request limit, so the browser got a `503` even though the install finished. The install now responds once the integration is attached, and the default mappings are copied afterwards. Map Fields waits for that copy when you open or save a map (see *Map Fields waits for default mappings* above). Needs `embedkit-server` **1.4.4** on `@boomi/embedkit-sdk` **1.5.4**.
  - 🐛 **Default mappings for multi-install packs and sub-process maps:** Default mappings for multi-install packs, maps in sub-processes, Cross Reference Lookup defaults and maps that need a browse session are copied correctly. Anything that still can't be copied is reported in `mapDefaultsSeed` instead of failing the install. Needs `embedkit-server` **1.4.4** on `@boomi/embedkit-sdk` **1.5.4**.

  See [Dialog Handlers](./ConfigurationReference.md#11-dialog-handlers) for the request fields, the failure rules and examples.

</details>

<details open>
  <summary><strong>v1.7.2</strong> — Map Fields: a map picker, an ordered function stack and search; integrations list fix for large account groups; default mappings for multi-install packs</summary>

  **Upgrade notes**
  - **Republished from 1.7.1:** the npm package for 1.7.1 contained no build output, so importing `@boomi/embedkit` (or `@boomi/embedkit/index.css`) failed. 1.7.2 is the same UI code as 1.7.1 with the full build. Upgrade from 1.7.1 to 1.7.2. The CDN bundle (`@boomi/embedkit-cdn`, `cdn.boomi.space`) goes straight from 1.7.0 to 1.7.2.
  - **Server first for the server fixes:** deploy `embedkit-server` **1.4.2** (built on `@boomi/embedkit-sdk` **1.5.2**). The large-account-group fix and the default-mapping fixes below are entirely on the server; the UI needs no change for them. This release does not change the EmbedKit UI's own `@boomi/embedkit-sdk` dependency.
  - The Map Fields changes apply to every embed after upgrading the UI / CDN bundle; they need no server change.

  **Changes for every embed** (no opt-in)
  - ✅ **Map picker** — **Map Fields** shows one dropdown of the integration's maps instead of a tab per map, with a search box that filters the list as you type (arrow keys and Enter pick a map).
  - ✅ **Ordered function stack** — The Transformations column lists the map's functions top to bottom in their saved order. Reorder them by dragging the grip or with the up / down buttons; each one collapses to a single row (they start collapsed), with **Expand All** / **Collapse All** next to **Add**.
  - ✅ **Search functions** — The Transformations column has the same search bar, **Prev** / **Next** and count as Sources and Targets. Enter highlights every function whose name, type or input / output names match, and expands and scrolls to the current match.
  - ✅ **Themeable search** — The search rows and the dropdown's search box are styled through `.boomi-map-search*` / `.boomi-options-search*` classes and `--boomi-map-search-*` / `--boomi-options-search-*` tokens. Defaults reproduce the shipped look. Dropdowns elsewhere are unchanged; search is opt-in per dropdown (`searchable`). See [Mapping canvas search](./ConfigurationReference.md#mapping-canvas-search--boomi-map-search).

  **Bug fixes**
  - 🐛 **Integrations list failed for account groups with more than 100 packs** — Since embedkit-server 1.4.0 (SDK 1.5.0), `GET /api/v1/integration-packs` and the Add Integration catalog returned `400 Bad Request` for such groups: the platform rejects paging (`queryMore`) for account-group pack links. SDK 1.5.1 keeps the first page, as before 1.4.0, and logs a warning. Fetching links past the first 100 is tracked separately.
  - 🐛 **Maps on the same objects mixed up their state** — Two maps whose source and destination object types matched shared one entry in Map Fields, so React reported duplicate keys and edits on one tab could show on the other. Each map is now keyed by its own extension id.
  - 🐛 **Switching maps left the old canvas** — Selecting another map now starts a fresh canvas for it instead of keeping the previous selection and lines.

  **Server and SDK changes** (`embedkit-server` 1.4.2, `@boomi/embedkit-sdk` 1.5.2)
  - 🐛 **Default mappings on multi-install packs** — The install-time seed failed with `ComponentId ... is invalid` for maps with a user-defined default, because each instance's process id matched no publisher component. The id is now mapped back to the publisher's process, and installed process names (`<pack> - <process>`) are matched correctly.
  - 🐛 **Maps in sub-processes got the wrong defaults** — A map was paired with the wrong map when its process had several maps or when it lived in a sub-process, so its defaults silently failed to seed. Each map is now matched to its own profile and user-defined functions; if no match is found, the seed reports it instead of guessing.
  - 🐛 **Cross Reference Lookup defaults rejected by the platform** — Default lookup steps were sent in the component-XML shape and failed with `400 Unable to read message body`. They are now sent in the platform's shape.
  - 🐛 **Maps that need a browse session no longer fail the install** — Maps whose profiles must be browsed (for example an LDAP password) are skipped at install with a clear reason instead of a platform `500`. Their defaults are copied in when the user browses the map (`mapDefaultsSeed` on the browse response). The browse itself never fails because of the seed.
  - 🐛 **Qualified default mappings no longer fail a map** — Defaults on qualified paths (such as `Address[Name='Work']/City`) have no node in the extension profile, so they are left out and reported as omitted. The rest of the map's defaults are still seeded.

</details>

<details open>
  <summary><strong>v1.7.0</strong> — Per-component UI versions, a new integrations list and Add Integration catalog, filtering and sorting, environment scope, and a smarter setup wizard</summary>

> Entries marked **(1.7 UI)** only appear on components that set `uiVersion: '1.7.0'`. Everything else applies to every embed after upgrading. The full walkthrough is in the [Integrations Guide](./IntegrationsGuide.md).

  **Highlights**
  - **Upgrade without surprises.** Each component keeps its 1.6.1 look until you set its `uiVersion`, so new UI is adopted one page at a time.
  - **Find integrations faster.** Filter by environment and connector, sort the table, and see each integration's environment, with **Unattached** ones flagged.
  - **Install from a catalog.** A searchable Add Integration catalog with platform connector icons, using the same cards as the main list.
  - **Limit environments per session.** Send `environments` at login and every list, dropdown and filter follows it.
  - **Shorter setup.** The setup wizard skips steps with nothing to configure, and single-install packs now go through it too.

  **Upgrade notes**
  - **Deploy order:** deploy `embedkit-server` 1.4.0 (built on `@boomi/embedkit-sdk` 1.5.0) before upgrading the EmbedKit UI / CDN bundle. The catalog, filters and sorting need the new server routes.
  - **Opt in per component:** existing components keep the 1.6.1 UI. Set `uiVersion: '1.7.0'` on a component to adopt everything marked **(1.7 UI)**, and use individual flags to adopt or skip single features. See [UI versions](./IntegrationsGuide.md#2-ui-versions-adopting-new-ui-per-component) and the [flags reference](./IntegrationsGuide.md#7-flags-reference).
  - **Content Security Policy:** host pages with a strict `img-src` must allow the Boomi platform host (for example `https://api.boomi.com`) for connector icons; otherwise EmbedKit falls back to its own glyphs.
  - **Pin the CDN version:** the CDN quick start loads an unversioned URL that always serves the latest release. Pin `@boomi/embedkit-cdn@1.7.0` to control when upgrades reach you.

  **Changes for every embed** (no opt-in)
  - ✅ **Single-install packs use the setup wizard** — Installing a single-install integration continues into the setup wizard like any other integration, instead of jumping to its schedules, and its connections can be viewed and edited (they were rejected with `Code [1004]`).
  - ✅ **The setup wizard skips empty steps** — Before it opens, the wizard leaves out **Make Connections** when there are no connections or process properties, and **Map Fields** when there are no maps. **Set Schedule / Run** is always last.
  - ✅ **Environment scope** — Send `environments: [ids]` in the login body to limit a session to those environments across environment dropdowns, the integrations list, the catalog and the filters. Login rejects unknown ids with `422`. Omit it for every environment. See [Limiting environments](./IntegrationsGuide.md#6-limiting-environments).
  - ✅ **Server-paged catalog** — The catalog is paged and searched on the server (`GET /integration-packs/eligible?page&pageSize&search`), connector icons resolve only for the visible page, platform lookups are chunked, and every list query follows `queryMore`.
  - ✅ **Everything is themeable** — Every new or changed component is styled through `--boomi-*` tokens with named `.boomi-*` classes, including the integrations and catalog tables, which no longer use hardcoded Tailwind utilities. Defaults reproduce the shipped look. See [Customizing the look](./IntegrationsGuide.md#8-customizing-the-look).
  - ✅ **Notice icon tokens** — `--boomi-notice-icon-size` and `--boomi-notice-icon-display` (set to `none` to hide) control the icon in notices and the modal `Dialog`. Defaults match the previous look.
  - ✅ **Search clear tokens** — `--boomi-search-clear-fg` and `--boomi-search-clear-hover-fg` color the clear (x) in search fields.
  - ✅ **Styling scope note** — `ConfigurationReference.md` now states that CSS variables are the supported way into the Shadow DOM.

  **New** (1.7 UI)
  - ✅ **Per-component UI version** — `components[key].uiVersion` picks the UI a component renders; explicit options still override it. See [UI version](./ConfigurationReference.md#ui-version-uiversion).
  - ✅ **Add Integration catalog** — A searchable catalog with card and table views, platform connector icons and "Installed in N environments". Catalog cards are the same cards as the main list. Each card has an **Install** button (`form.addIntegration.catalog.installButton`), or, with it off, the card itself starts the install; the table always shows the button. The modal fits three cards across (`--boomi-catalog-columns`). `form.addIntegration.layout: 'form'` keeps the dropdown form. See [Add Integration Catalog](./ConfigurationReference.md#add-integration-catalog-formaddintegration).
  - ✅ **Integration card layout** — No type row (`showType`), the actions menu at the right of the top visible row, a smaller title, connector icons (`showConnectors`), the environment in a full-width row (`showEnvironment`), and a fixed card width (`--boomi-integration-card-width`). The Edit button is off (`editButton.show`): the whole card opens Edit on click, Enter or Space, and **Edit** is the first item in the actions menu. Agent cards keep Run Agent. See [Integration cards](./ConfigurationReference.md#integration-cards-integrationsintegration).
  - ✅ **Filter and sort** — A filter icon beside the search box filters by environment and connector on the list and in the catalog (`integrations.filter.show`). The table view adds an Environment column and sortable Name, Description and Environment headers (`integrations.table.sortable`). Both run on the server across the whole list (`sortBy`, `sortDir`, `filterEnvironmentIds`, `filterConnectorTypes`, `includeFacets`). See [List filter and sorting](./ConfigurationReference.md#list-filter-and-sorting).
  - ✅ **Unattached integrations flagged** — An integration attached to no environment (detached in the platform, or an attach that failed during install) shows an orange **Unattached** pill on the card and in the table (`integrations.integration.unattachedLabel`). Needs embedkit-server 1.7.
  - ✅ **Install step shows the target** — "Installing into *Environment*" in the selected card, even when the dropdown is hidden (`form.addIntegration.showTargetEnvironment`); `hideEnvironmentSelectWhenSingle` hides the dropdown when only one environment is available.
  - ✅ **Thin scrollbars** — Scroll areas in the component use slimmer `--boomi-scrollbar-*` defaults (transparent track, pill thumb).

  **Bug fixes**
  - 🐛 **All environments listed** — Environment dropdowns set to `ALL` queried only environments classified PROD or TEST, so accounts whose environments have no classification saw just some of them (one of six in testing). `ALL` now lists every environment in scope, and `environmentSelect.environmentId` is honored with it.
  - 🐛 **Instances attached to several environments no longer collapse to one** — The list kept only the *last* attachment per instance, so Edit Connections / Maps / Schedules could act on the wrong environment. Instances now carry every in-scope attachment in `environments`; `environmentId` is the first.
  - 🐛 **`environmentSelect.includeEnvironments` now works** — the server expected a differently named parameter and always returned every classification.
  - 🐛 **Single-install connection lookups** — The wizard's connection step queried per process for single-install packs and failed with `400 extensionGroupId must be id for Multi-Install or Single-Install Integration Pack`. It now sends `isSingleInstall`, which reads the environment-level settings.
  - 🐛 **Screen titles** — Configure, Update Maps, Update Schedule(s) and Run Agent showed "undefined" for instances without an override name; they now show the pack name.
  - 🐛 **No scroll bounce** — Scroll areas stop at their ends instead of rubber-banding (macOS) or scrolling the host page.
  - 🐛 **Data hooks are importable** — The React data hooks (such as `useFetchEnvironments`) were described in the type declarations but missing from the published JavaScript, so importing one failed when bundling. All of them are now exported from `@boomi/embedkit`, including `useFetchEnvironmentExtensionConnectionStatus`, `useFetchOauth2Url`, `useFetchIntegrationPackInstance` and `useExecuteMapExtensions`. They must run inside `<EmbedKitProvider>`. See [Data Hooks](./GettingStarted.md#data-hooks-custom-ui).
  - 🐛 **Search clear (x) is centered in search fields** — The clear button was positioned with a Tailwind translate utility that does not apply inside the Shadow DOM, so it rendered below center. It now uses plain CSS.
  - 🐛 **No focus outline on the scrollable plugin area in Chrome** — Chrome drew a default focus border around the scrollable EmbedKit container when clicked or tabbed into. The container stays focusable and keyboard-scrollable; only the outline is removed.
  - 🐛 **Schedules error notice can be dismissed** — The close (x) on the "Error Updating Schedules" notice did nothing. It now closes the notice.

  **Known issues**
  - ⚠️ **Default mappings not copied for some maps** — On installing a pack whose maps use the *LDAP (Retired)* connector, two maps failed to receive the publisher's default mappings (platform 500 and 400). The install itself succeeds and the result is reported in `map.defaults.seeded`. 1.7.2's server fixes target this case; confirm on a fresh install of that pack before treating it as resolved.
  - ⚠️ **Single-install connection save** — Loading and editing single-install connections is verified; saving is still being tested.

</details>

---

<details>
  <summary><strong>v1.6.1</strong> — Partner default mappings on install, platform-function round-trip, opt-in convert-to-script</summary>

  **Bug fixes**
  - 🐛 **Partner default mappings now appear on a fresh install** — Opening **Edit Map(s)** on a newly installed integration pack used to show an empty canvas even when the publisher had pre-configured field mappings and functions on the map. The Boomi Platform only returns those defaults when asked (`X-BOOMI-includeDefaultMappings`, Integration release May 2026), and EmbedKit never asked. `@boomi/embedkit-sdk` **1.4.0** now copies every default mapping and function into the instance's environment map extensions **once, during install**, so they open as ordinary, editable mappings. The copy is idempotent (a map that already has extensions is left alone) and never fails the install; its outcome is emitted as the new `map.defaults.seeded` event. Default functions that reference the publisher's **user-defined functions** are recreated as environment-level functions on the customer's map, because the platform rejects a cross-account reference.
  - 🐛 **Saving a map no longer destroys platform-defined functions** — The mapping canvas only understood Custom Scripting functions: it read pins from `Configuration.Scripting` alone and rewrote every function as an empty script on save, so a map containing `CurrentDate`, `TrimWhitespace`, a user-defined function, etc. was corrupted on the first save and rejected by the platform. Those functions now load their pins from `Inputs`/`Outputs`, render with their connections, and are sent back **exactly as received**. They can be wired and deleted; **Edit** is hidden for them unless conversion is enabled (below).
  - 🐛 **Example dev harness console** — `index.example.js` now installs the in-page console interceptor and panel resizer that `index.example.html` and the harness docs already described; a fresh copy of the example previously showed an empty console.

  **New**
  - ✅ **Convert platform-defined functions to scripts (opt-in)** — With `updateMaps.convertFunctionsToScript: true` (default `false`), platform-defined functions of a convertible type gain an **Edit** action. Choosing it compiles the function to JavaScript **deterministically, without an LLM** (21 standard string/math/date types, plus user-defined functions flattened step by step), opens the result in the Transformation Editor, and emits `map.function.converted`. From then on it is a customer-owned scripting function the editor's AI assistant can change; saving replaces the partner's function. Functions that need platform services (lookups, properties, document cache) or cross-document state (`Count`, `Sum`, `RunningTotal`, `SequentialValue`, `LineItemIncrement`) and `NumberFormat` are not convertible and keep no Edit action. A Groovy scripting step inside a UDF is emitted as a commented TODO and flagged rather than translated. See [Transformation Editor § 11](./TransformationEditor.md#11-editing-platform-defined-functions-convert-to-script).
  - ✅ **Delete-restores-default note** — Update Maps shows a short note that removing a mapping restores the partner's default for that field (the default still lives on the map component). Configurable via `updateMaps.showDefaultsNote` / `updateMaps.defaultsNote`.
  - ✅ **New events** — `map.defaults.seeded` (per-map counts of what was copied, skipped or failed at install) and `map.function.converted` (function id, type, compiler warnings). See [All Event Types](./ConfigurationReference.md#all-event-types).
  - ✅ **Dependency** — Updated `@boomi/embedkit-sdk` to **1.4.0**. **Server:** `embedkit-server` must run 1.4.0 as well (`main` ≥ `d1f9fef`) for installs to seed and for the new `POST /api/v1/map-extensions/compile-function` route to exist; a client on 1.6.1 against an older server simply behaves as before.

  > **Existing installs are not back-filled.** Instances created before the server moved to SDK 1.4.0 keep their current (empty) map extensions. Re-installing the pack, or running the seed for that instance, brings the defaults in.

</details>

---

<details>
  <summary><strong>v1.6.0</strong> — Callback dialog &amp; toast theming</summary>

  **Bug fixes**
  - 🐛 **Six documented `--boomi-swal-*` tokens now actually work** — `--boomi-swal-title-fg`, `-desc-fg`, `-overlay-bg`, `-icon-success`, `-icon-warning`, and `-icon-error` were documented and offered in the Admin Console theme builder, but the dialog CSS read different (undocumented) legacy variable names instead, so setting them had no effect. They're now wired directly, falling back to those legacy names so existing configs that were already using them are unaffected.
  - 🐛 **Removed a hardcoded dialog background override** — `--boomi-swal-bg` had a hardcoded `rgba(0,0,0,0.9)` override that could silently beat your theme's configured value depending on style load order. This is now driven entirely by the theme, like every other dialog token. **This may be visibly different** if you were relying on the previous accidental value — see [SweetAlert Dialogs](./ConfigurationReference.md#sweetalert-dialogs).
  - 🐛 **Redis Admin dialogs are now themed** — the admin console's key-management confirm dialogs (delete key, revoke sessions, clear tenant/sub-account) previously bypassed the theming system entirely and always rendered unthemed. They now use the same themed dialog styling as the rest of the embed.
  - 🐛 **Multiple embeds on one page no longer fight over dialog/toast styling** — two EmbedKit mounts on the same page with different themes could have one mount's dialog or toast styling overwrite or strip the other's. Styling is now scoped per mount.

  **New**
  - ✅ **Dialog and toast font is themeable** — `--boomi-dialog-font` (falls back to the embed's overall `--boomi-font`) now applies to callback dialog titles, descriptions, and buttons, and to toast text. Previously dialogs/toasts silently inherited the *host page's* font instead of the embed's theme, since SweetAlert2's own CSS is `font-family: inherit` and nothing bridged the token across.
  - ✅ **New dialog typography/box-model tokens** — `--boomi-swal-title-font-size`, `-title-font-weight`, `-desc-font-size`, `-border-radius`, `-padding`, `-actions-gap`. Defaults match the previous hardcoded values exactly, so existing embeds look identical until you override them.
  - ✅ **New toast typography/layout tokens** — `--boomi-toast-font`, `-font-size`, `-font-weight`, `-line-height`, `-padding`, `-min-height`, `-icon-size`, and `-progress-display` (set to `none` to hide the timer progress bar). See [Toast Notifications](./ConfigurationReference.md#toast-notifications).
  - ✅ **`boomiConfig.dialogs` structural options** — `buttonOrder` (`'cancel-first'` default | `'confirm-first'`), `showIcon`, and `destructiveVariant` (renders the confirm button with a new `--boomi-btn-danger-*` token family for `warning`-type dialogs). None of these change functional behavior (button actions, callback payloads, dismiss/confirm logic) — see [Dialog Structural Options](./ConfigurationReference.md#dialog-structural-options).

</details>

---

<details>
  <summary><strong>v1.5.3</strong> — Event hooks for JS hosts (also v1.5.2)</summary>

  > v1.5.2 and v1.5.3 were published on the same day; v1.5.3 is the one to use.

  **Highlights**
  - ✅ **Every embed action is now an event** — Installing or deleting an integration pack, running processes, saving connections, resolving OAuth, editing maps, saving schedules, generating an AI transformation, and agent session/message activity all emit a typed event on the existing event bus (`onEvent` / `BoomiEvents.on` / `boomi:event`). This lets a **non-React, vanilla-JS host** (an Angular wrapper calling `BoomiPlugin` / `RenderComponent` / `DestroyPlugin` directly, for example) build an audit trail without any EmbedKit hooks.
  - ✅ **Credential-safe payloads** — Connection/environment-extension events report which field *keys* changed, never the values — those fields commonly carry connector credentials. Map events report counts and names, not full mapping data.
  - ✅ **`outcome` on the envelope** — Every event now carries `outcome: 'success' | 'error'` (currently always `'success'`; reserved for a future failure-emission pass).
  - ✅ **Documentation** — [Events & Callbacks](./ConfigurationReference.md#10-events--callbacks) now documents every event type, when it fires, and its payload shape; [Getting Started](./GettingStarted.md#audit-logging-from-vanilla-js) adds a vanilla-JS audit-logging walkthrough.
  - ℹ️ Integration-management events (`integration.*`, `connection.*`, `map.*`, `schedules.*`, `ai.*`) require the **Integration method** (npm) — the CDN embed only mounts Agent components, so only `feedback` and `agent.*` events fire there.

</details>

---

<details open>
  <summary><strong>v1.5.1</strong> — Single-install integration pack connections & maps, response feedback & standardized event callbacks</summary>

  **Highlights**
  - ✅ **Edit Connections & Edit Map(s) for single-install packs** — The integration actions menu now offers **Edit Connections** and **Edit Map(s)** for single-install integration packs. Previously these actions were only available for multi-install packs.
  - ✅ **Single-install extension updates fixed** — Saving connection extensions on a single-install pack no longer fails with a platform error (`Failed to extract process version …`). Map extension summaries for single-install packs are now queried by environment — single-install packs have no extension group — and matched to the pack's processes, so the post-save dynamic browse and map editing work for both installation types.
  - ✅ **Response feedback (thumbs up / down / comment)** — Agent responses now show configurable feedback controls. Ratings and comments are delivered to **your application** together with the user's prompt and the agent's response — EmbedKit never sends feedback over the network itself, so there is no endpoint to secure. Icons, labels, comment box text, and visibility are configurable per agent (`agents.<id>.feedback`), and styling is fully themeable via new `--boomi-agent-feedback-*` design tokens.
  - ✅ **Standardized event system** — New app-level callback pattern for all EmbedKit events (feedback was the first; see "Unreleased" above for the full event set added since). Every event is `{ type, timestamp, source, data }`. Subscribe with `BoomiPlugin({ onEvent })` (also `window.BoomiEmbed.onEvent` for CDN embeds), `BoomiEvents.on('feedback' | '*', handler)` from the package root, or the `boomi:event` DOM CustomEvent on `window` for plain-JS pages. Subscriber errors are isolated and never break the embed UI.
  - ✅ **Zero-config enablement** — The feedback bar appears automatically when a programmatic subscriber is registered; `feedback.enabled` force-shows (for DOM-only listeners) or force-hides it.
  - ✅ **Dependency** — Updated `@boomi/embedkit-sdk` to **1.3.1** (single-install support in map extension summary queries).
  - ✅ **Documentation** — New [Events & Callbacks](./ConfigurationReference.md#10-events--callbacks) section in the Configuration Reference covers the envelope, all three subscription methods, and the feedback event shape; the Agent Configuration section documents the `feedback` config block and CSS tokens.

  > **Note (2026-08-19):** the response-feedback and event-system work above was
  > originally published under a planned `v1.5.0` that was never tagged or
  > released to npm — it shipped as part of this v1.5.1. If you're looking for
  > `v1.5.0` in git history or on npm, it doesn't exist; everything described
  > above is live starting at v1.5.1.

</details>

---

<details>
  <summary><strong>v1.4.19</strong> — Boomi Agent Studio transformation provider</summary>

  **Highlights**
  - ✅ **Agent Studio as an AI transformation provider** — The Transformation Editor's AI generation can now run against one of your own **Boomi Agent Studio** agents instead of OpenAI. Select it per tenant with `ai.model: 'boomi-agent-studio'` and `boomiAgentId`; the call authenticates with the tenant's existing Boomi platform token — no OpenAI key required. `sessionType: 'single'` (one-shot) is supported today.
  - ✅ **Same output, same guardrails** — The agent returns OpenAI-style structured JSON, which the server validates and runs through the identical guardrails and output shape as the OpenAI path, so the editor behaves the same. A prose refusal surfaces as a clean 422.
  - ✅ **Documentation** — The [Transformation Editor](./TransformationEditor.md) guide now documents provider selection, the `boomiAgentId`/`sessionType` config with a working example, the structured-mode agent requirements, and troubleshooting.
  - ✅ **Dependency** — Updated `@boomi/embedkit-sdk` to **1.2.23** (adds the Agent Studio `AiConfig` fields).

</details>

---

<details>
  <summary><strong>v1.4.18</strong> — Bug Fixes: Editing Keys, Execution History Search & Delete Modal</summary>

  **Highlights**
  - ✅ **Shadow DOM editing keys** — Backspace/Delete and other editing keystrokes typed into embedded inputs are no longer swallowed by host-page key handlers. Composed keydown events targeting an editable element now stop at the shadow boundary, and the shadow root is attached with `delegatesFocus`.
  - ✅ **Execution history search now filters** — The search box on the integration execution history filters the fetched records **client-side** and matches across the **message, status, and execution time** columns. Full or partial execution times work (e.g. `2026-07-07`, `2026-07`, `14:30`, `23:59:59`). Pagination is applied to the filtered results, and a fetch loop that caused repeated requests was fixed.
  - ✅ **Delete transformation modal** — Clicking **Cancel** on the "delete transformation" confirmation in the mapping editor now closes the modal (previously it could not be dismissed).
  - ✅ **Documentation** — The [Configuration Reference](./ConfigurationReference.md) now documents **connection form validation** via `boomi.config.js`, including an example for a field that must be numeric and exactly 10 characters.
  - ✅ **Dependency** — Updated `@boomi/embedkit-sdk` to **1.2.22**.

</details>

---

<details>
  <summary><strong>v1.4.15</strong> — Chat Composer Backdrop & Wider Config Modal</summary>

  **Highlights**
  - ✅ **Chat composer backdrop** — The chat input now sits on a dedicated backdrop panel so the conversation no longer bleeds under the input as it scrolls. By default it renders as a soft transparent→solid fade with no divider line, giving the chat a cleaner, more standard look.
  - ✅ **Fully themeable** — The backdrop is driven by four new CSS design tokens that follow the existing theming system. They cascade with light, dark, `boomi`, and any custom theme, and can be overridden globally (`cssVars`) or per-theme (`cssVarsByTheme`).
  - ✅ **Admin Console support** — The new tokens are available in the theme builder's CSS Variable Overrides dropdown, so they can be configured per project without code.
  - ✅ **Wider configuration modal** — The Add/Edit Project modals in the Admin Console are now wider to comfortably fit the CSS variable editor and longer token names.
  - ✅ **Documentation** — The [Configuration Reference](./ConfigurationReference.md) and [CDN Configuration Guide](./CDNConfiguration.md) now document the composer backdrop tokens with usage examples and a complete working sample.

  **Configuration**

  The backdrop is configured with four CSS variables (defaults shown):

  ```js
  cssVars: {
    // Default look — a soft transparent→solid fade with no divider line.
    '--boomi-agent-composer-backdrop-bg': 'var(--boomi-agent-pane-bg)',
    '--boomi-agent-composer-backdrop-fade': '2.5rem',  // fade height; 0px = hard solid panel
    '--boomi-agent-composer-backdrop-line-width': '0',  // >0 to show a divider line
    '--boomi-agent-composer-backdrop-line-color': 'var(--boomi-agent-chat-border)',
  }
  ```

  | Token | Default | Purpose |
  |-------|---------|---------|
  | `--boomi-agent-composer-backdrop-bg` | `var(--boomi-agent-pane-bg)` | Solid color the panel resolves to |
  | `--boomi-agent-composer-backdrop-fade` | `2.5rem` | Transparent→solid fade height (`0px` = solid panel) |
  | `--boomi-agent-composer-backdrop-line-width` | `0` | Divider line thickness (`0` = no line) |
  | `--boomi-agent-composer-backdrop-line-color` | `var(--boomi-agent-chat-border)` | Divider line color |

  To get a solid panel with a thin divider line instead, set
  `--boomi-agent-composer-backdrop-fade: 0px` and
  `--boomi-agent-composer-backdrop-line-width: 1px`.

</details>

---

<details>
  <summary><strong>v1.4.10</strong> — Expandable Modal & Collapsible Sidebar</summary>

  **Highlights**
  - ✅ **Expandable modal** — Agents configured with `expandable: true` now show a maximize/minimize button in the modal header. Clicking it stretches the modal to fill the screen, giving users more space when working with complex responses.
  - ✅ **Collapsible sidebar** — When `expandable: true` and the sidebar is enabled, a collapse toggle appears in the sidebar header. Collapsing the sidebar hides the chat history rail and expands the main chat area. A single-icon strip allows the user to re-expand it at any time.
  - ✅ **Configuration Reference** — A new [Configuration Reference](./ConfigurationReference.md) document is now available covering every configuration option in detail: initialization, agent config, component config, form config, CDN config, and all CSS design tokens.

  **Bug Fixes**
  - Fixed an issue where agent responses containing HTML were rendered as raw text in the chat UI. Agent Studio agents that prepend plain text before an HTML block (e.g. a summary sentence followed by a `<div>`) now correctly render the full response as HTML.

  **Configuration**

  Set `expandable: true` at the root of any agent entry in `boomi.config.js`:

  ```js
  agents: {
    'my-agent-id': {
      expandable: true,   // enables both modal expand and sidebar collapse
      ui: {
        mode: 'modal',
        sidebar: { show: true },
        // ...
      },
    },
  }
  ```

  | Behavior | Applies When |
  |----------|-------------|
  | Modal expand/collapse button | `expandable: true` and `ui.mode: 'modal'` |
  | Sidebar collapse/expand toggle | `expandable: true` and `ui.sidebar.show: true` |

</details>

---

<details>
  <summary><strong>v1.4.8</strong> — HTML Content Rendering & Stability</summary>

  **Highlights**
  - ✅ Agent Studio agents that return raw HTML responses now render correctly in the chat UI. Previously, HTML content was escaped and displayed as plain text.
  - ✅ Improved robustness of SSE message handling for streaming agent responses.
  - ✅ General stability improvements and dependency updates.

  **Bug Fixes**
  - Fixed an issue where Agent Studio agents returning HTML strings via the SSE stream were not rendered as HTML in the `MessageBlock` component.

</details>

---

<details>
  <summary><strong>v1.3.24</strong> — CDN Package & jsDelivr Distribution</summary>

  **Highlights**
  - ✅ The `@boomi/embedkit-cdn` package is now published to npm and available via public CDN providers.
  - ✅ CDN assets can be referenced directly from [jsDelivr](https://cdn.jsdelivr.net/npm/@boomi/embedkit-cdn/) or [unpkg](https://unpkg.com/@boomi/embedkit-cdn/).
  - ✅ The Admin Console token dialog now displays the correct jsDelivr CDN URLs in the embed snippet.
  - ✅ CDN documentation updated to reference the npm package and public CDN URLs.

  **Migration Note**
  - If you were previously referencing `cdn.boomi.space` URLs directly, update your embed snippet to use the jsDelivr or unpkg URLs. The old CDN host is deprecated.

  ```html
  <!-- Updated CDN references -->
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@boomi/embedkit-cdn/embedkit-cdn.css" />
  <script src="https://cdn.jsdelivr.net/npm/@boomi/embedkit-cdn/embedkit-cdn.umd.cjs" async></script>
  ```

</details>

---

<details>
  <summary><strong>v1.3.0</strong> — Boomi Agents (Public Embed & Authenticated)</summary>

  > [!IMPORTANT]
  > This release introduces Boomi Agents as a first-class EmbedKit component type. Both the authenticated plugin flow (`@boomi/embedkit` npm package) and the public CDN drop-in (`@boomi/embedkit-cdn`) support agents.

  **Highlights**
  - ✅ **Agent components** — Embed Boomi Agents directly into your application as a chat interface.
  - ✅ **Public embed (CDN)** — Drop-in script for embedding agents on any website without a build pipeline. Requires only `window.BoomiEmbed` config and a public token from the Admin Console.
  - ✅ **Public session endpoint** — The EmbedKit Server exposes `POST /api/v1/embed/session` to validate public tokens and return scoped access credentials.
  - ✅ **Multi-agent embed types** — Support for `single`, `tiles`, and `list` embed layouts to surface one or multiple agents on a page.
  - ✅ **EmbedKit Admin Console** — New admin interface at [admin.boomi.space](https://admin.boomi.space) for managing CORS origins, agents, projects, and public tokens.
  - ✅ **Transport types** — Agents can be configured with `boomi-direct` (direct Boomi Platform routing) or `boomi-proxy` (EmbedKit proxy routing).
  - ✅ **Welcome screen & prompts** — Configurable welcome screen with title, subtitle, and pre-built prompt suggestions.
  - ✅ **Session modes** — `mount` (fresh session per page load) and `multi` (persistent chat history with sidebar).
  - ✅ **File attachments** — Optional file upload support with configurable extensions, file count, and size limits.
  - ✅ **Launcher customization** — Floating pill or circle launcher with configurable position, label, icon, and offset.
  - ✅ **Custom CSS variables** — Per-theme CSS variable overrides for full visual customization of the agent chat window.
  - ⚠️ File attachments are **not supported** with the `boomi-direct` transport in this release.

</details>

---

<details>
  <summary><strong>v1.0.0</strong> — Initial Release</summary>

  > [!TIP]
  > If you rely on OAuth2 for connected systems within Boomi, plan for an upgrade path once OAuth2 support is added. Pin to this version only for evaluation purposes.

  **Highlights**
  - ✅ First public release of the Boomi EmbedKit plugin.
  - ✅ Support for embedding Boomi Integrations, Connections, Schedules, and Data Mapping components.
  - ✅ React, ES Module, and CommonJS environments supported.
  - ✅ Built-in themes: `light`, `dark`, `boomi` with full CSS variable theming system.
  - ✅ JWT authentication via HMAC nonce exchange with the EmbedKit Server.
  - ✅ Shadow DOM isolation to prevent style conflicts with the host page.
  - ⚠️ OAuth2 for connected systems within Boomi is **not supported** in this release.

</details>
