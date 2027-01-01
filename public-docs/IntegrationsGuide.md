# Boomi EmbedKit — Integrations Guide (1.7)

> How the integrations list, the Add Integration catalog and the setup wizard work in EmbedKit 1.7, how to limit which environments a session can use, and every flag that turns these features on or off. It also covers the opt-in Cross Reference Tables screen. For the full option and token reference, see [ConfigurationReference.md](./ConfigurationReference.md). For what changed in this release, see [ReleaseNotes.md](./ReleaseNotes.md).

---

## Contents

1. [What's new at a glance](#1-whats-new-at-a-glance)
2. [UI versions: adopting new UI per component](#2-ui-versions-adopting-new-ui-per-component)
3. [The integrations list](#3-the-integrations-list)
4. [The Add Integration catalog](#4-the-add-integration-catalog)
5. [After install: the setup wizard](#5-after-install-the-setup-wizard)
6. [Limiting environments](#6-limiting-environments)
7. [Flags reference](#7-flags-reference)
8. [Customizing the look](#8-customizing-the-look)
9. [Server API for list sorting and filtering](#9-server-api-for-list-sorting-and-filtering)
10. [Cross Reference Tables](#10-cross-reference-tables)
11. [Upgrade checklist](#11-upgrade-checklist)

---

## 1. What's new at a glance

| Feature | Where | On by default |
|---------|-------|---------------|
| Searchable Add Integration catalog with connector icons | Add Integration modal | at `uiVersion` 1.7.0 |
| New card layout: no type row, menu at the top, full-width environment row, smaller title, fixed card width | Integrations list | at `uiVersion` 1.7.0 |
| Clickable cards: clicking a card opens Edit (Edit is also the first menu item) | Integrations list | at `uiVersion` 1.7.0 |
| Clickable catalog cards, or an **Install** button on each card | Add Integration modal | Install button always (configurable) |
| Filter by environment and connector | Integrations list and catalog | at `uiVersion` 1.7.0 |
| Environment column and sortable Name / Description / Environment headers | Integrations table view | at `uiVersion` 1.7.0 |
| **Sort by** menu: Name, Description, Environment, Created, Last viewed | Integrations list (card and table views) | at `uiVersion` 1.7.0 |
| Going back to the list keeps the page, the filters and the sort | Integrations list | the page always; the filters at `uiVersion` 1.7.0; the sort wherever a sort control shows |
| **Unattached** pill for integrations attached to no environment | Integrations list | wherever the environment is shown |
| Setup wizard skips steps with nothing to configure | After install and on Edit | always |
| Single-install packs use the setup wizard and can edit connections | After install and on Edit | always |
| Streamlined settings: a card per component, typed inputs, help text, a Use default toggle, dynamic process properties, and a wizard step titled for what it holds. New in 1.10.0. See the [Settings guide](./SettingsGuide.md) | Edit Connections, setup wizard, agent configure panel | at `uiVersion` 1.10.0 |
| Settings Save writes only what the user changed, and a stored secret shows an empty box with a placeholder | Edit Connections, setup wizard, agent configure panel | always (needs the matching server) |
| Connection field labels read as words when the field id has underscores or hyphens (`private_certificate` shows as Private Certificate). A label set in the config still wins. New in 1.11.2. See the [Configuration Reference](./ConfigurationReference.md#per-field-keys-for-connection-fields-and-process-properties) | Edit Connections, setup wizard | always |
| A connection field that uses the platform default can stay empty: it shows no required marker and keeps its default on Save. New in 1.11.2 | Edit Connections, setup wizard | always |
| Use default toggles line up in one column, and the label can go left of the input. New in 1.11.0. See the [Settings guide](./SettingsGuide.md) | Edit Connections, setup wizard, agent configure panel | toggles at `uiVersion` 1.10.0; label position opt-in (`processProperties.labelPosition`) |
| Session environment scope (`environments` at login): the list applies at once per child account, and the server refuses requests outside it. New in 1.11.0, needs `embedkit-server` 1.7.0 or later. See [Limiting environments](#6-limiting-environments) | Login body | opt-in |
| Cross Reference Tables: view and edit an integration's cross reference tables (menu item, setup wizard step, Map Fields link). New in 1.9.0 | Integrations list menu, setup wizard, Map Fields | opt-in (`crossReferenceTables.enabled`), whatever the `uiVersion` |

Anything marked "at `uiVersion` 1.7.0" (or 1.10.0) stays off for a component until you set its `uiVersion` to that release or later (see the next section). The rest are bug fixes or behavior that applies to every component, or opt-in options that are off until you turn them on.

---

## 2. UI versions: adopting new UI per component

Upgrading the EmbedKit package never changes how an existing component looks. Each component renders the UI of the release named in its `uiVersion`. A component without one keeps the **1.6.1** UI.

```js
// boomi.config.js
export default {
  components: {
    integrationsPage: { renderType: 'integration', uiVersion: '1.7.0' }, // new UI
    agentsPage:       { renderType: 'agent' },                            // unchanged: 1.6.1 UI
  },
};
```

- **Per component.** Each `componentKey` opts in on its own, so you can roll the new UI out one page at a time.
- **Explicit options win.** `uiVersion` only sets defaults. Any option you set yourself overrides it: `showConnectors: true` on a 1.6.1 component adds just the icons, and `form.addIntegration.layout: 'form'` on a 1.7.0 component keeps the old dropdown form.
- **Formats.** `'1.7'`, `'1.7.0'` and `'v1.7.0'` all work. Anything else logs a console warning and falls back to 1.6.1.
- **What is not gated.** Bug fixes and options that are off unless you turn them on apply to every component regardless of `uiVersion`.

---

## 3. The integrations list

### Which integrations appear

The list shows the installed integrations (integration pack instances) of the packs linked to the session's **account group**. Instances of packs that are not linked to that account group are never shown, even if they exist in the child account. `renderType` then splits them: `'integration'` hides agent packs and `'agent'` shows only agents. Packs with `agents[packId].allowInstall: false` are left out. When an environment scope is set (see [section 6](#6-limiting-environments)), only instances attached to an in-scope environment appear.

The list is paged on the server, 12 per page by default. Set `integrations.pagination.pageSize` (1 to 30) to change it. The same `integrations.pagination` block sets where the page controls sit and how they look; see [Pagination](./ConfigurationReference.md#pagination-integrationspagination).

### Cards (1.7 UI)

| Part | 1.7 UI | 1.6.1 UI |
|------|--------|----------|
| Type row ("Integration" / "Single Install Integration") | Off (`integrations.integration.showType`) | On |
| Actions (⋮) menu | Right end of the top visible row: the type row if shown, otherwise the title row | Bottom right |
| Title | 1rem | 1.25rem |
| Connector icons | On (`showConnectors`) | Off |
| Environment | Full-width row above the button (`showEnvironment`) | Off; inline chip if turned on |
| Edit button | Off (`editButton.show`); the whole card opens Edit, and **Edit** is the first item in the ⋮ menu | On |
| Card width | Fixed, `--boomi-integration-card-width` (16rem), as many per row as fit | 1–4 stretched columns |

Agent cards always keep their **Run Agent** button. `showEdit: false` turns editing off completely: no button, no Edit menu item, and the card is not clickable.

A clickable card works with the mouse and with Enter or Space when it has keyboard focus. Clicks inside the ⋮ menu, and the click that ends a text selection, don't open Edit.

### Unattached integrations

An integration pack instance and its link to an environment are separate records in Boomi. If the link is removed (detached in the platform or through the API), or the attach step failed during an install, the instance remains but belongs to no environment. EmbedKit shows these with an orange **Unattached** pill where the environment would be, on the card and in the table. Hovering it explains that it needs attaching in the platform. Change the text with `integrations.integration.unattachedLabel`.

The pill needs a server that reports each instance's environments (embedkit-server 1.7). With an older server nothing is shown, so you won't get false warnings.

### Table view

At 1.7 the table gains an **Environment** column (it follows `showEnvironment`) and sortable **Name**, **Description** and **Environment** headers (`integrations.table.sortable`). Click a header once for ascending, again for descending, and a third time for the default order. Sorting runs on the server across the whole list, not just the visible page, and returns to page 1.

### Sort by

A **Sort by** menu sits left of the grid and table toggle, so the card view can be sorted too (`integrations.sort.show`, which follows `integrations.table.sortable`). It offers **Default order**, which is selected until the user picks another and is the order the list always had, plus Name, Description, Environment, **Created** and **Last viewed**.

- Picking an option starts it in its natural direction: A to Z for text, newest first for Created, most recent first for Last viewed. Picking the same option again reverses it.
- The menu and the table headers set the same sort, so they always agree. Created and Last viewed have no column, so choosing them leaves every header inactive.
- **Created** is the date Boomi recorded when the integration was installed. Integrations installed before Boomi recorded a date count as the oldest and keep Boomi's own order.
- **Last viewed** is the last time the user opened an integration to configure or run it. Integrations never opened come last. It is kept on the EmbedKit server for each user, under the `userId` you pass to `BoomiPlugin()` or, without one, an id kept in the browser (see [BoomiPlugin options](./ConfigurationReference.md#1-boomiplugin--initialization-options)).
- There is no Updated option: Boomi records no update date for an installed integration.
- Created and Last viewed need the matching `@boomi/embedkit-sdk` and EmbedKit server. With an older server the list loads in its default order and the two options are not offered.
- Choose and order the options with `integrations.sort.options`, and start sorted with `integrations.sort.default`, for example `{ by: 'lastViewed', dir: 'desc' }`.

### Going back to the list

Opening an integration replaces the list, and going back builds it again. EmbedKit now remembers where the user was: the page, and (where the filter button shows) the filters, for the length of the browser tab, so a new tab starts on page 1. The remembered state is cleared when the session is logged out through EmbedKit, and a remembered environment filter that is no longer offered to the session is dropped, which returns the list to page 1. The search is not remembered: after a search, going back shows page 1 with the same filters and an empty search. If the remembered page no longer exists, the last page is shown. The sort choice is remembered in the browser until it changes, so it also survives a reload.

### Filter

A filter icon sits to the right of the search box (`integrations.filter.show`). It opens a panel with two groups:

- **Environment.** Environments the listed integrations are attached to. The group only appears when there is at least one.
- **Connector.** The connector types the listed packs use, with their icons.

Several options in one group match any of them; choices in both groups must both match. The icon shows how many filters are active, and **Clear filters** removes them all. Filtering runs on the server across the whole list and returns to page 1. Filter options load the first time the panel opens, and again after the search text changes.

---

## 4. The Add Integration catalog

At 1.7, **Add Integration** opens a searchable catalog (`form.addIntegration.layout: 'catalog'`); before 1.7 it opens the dropdown form (`'form'`). Either layout can be chosen explicitly on any component.

- **Cards.** Catalog cards are the same cards as the main list: same markup, width and title size. They show "Installed in N environments" when the pack is already installed.
- **Install.** Each card has an **Install** button (`form.addIntegration.catalog.installButton.show`, default `true`). Turn it off and clicking the card starts the install instead. The table view always shows the button. Change the text with `installButton.label`.
- **Search and filter.** Search matches pack names, descriptions and connectors. The filter icon beside the search box works like the main list's; in the catalog the environment filter keeps packs that are already installed in that environment (`form.addIntegration.catalog.filter.show`, which follows `integrations.filter.show`).
- **Size.** The modal fits `--boomi-catalog-columns` cards across (default 3). On a narrower screen the cards shrink instead of dropping a column; on phones they stack.
- **Paging.** The catalog is paged and searched on the server (`catalog.pageSize`, default 12, maximum 100). Connector icons are resolved only for the visible page.

### The install step

Choosing a pack opens the install step: the selected card, the environment to install into, and the instance name for multi-install packs.

| Option (`form.addIntegration.…`) | Default | Effect |
|---|---|---|
| `showEnvironmentSelect` | `true` | `false` installs into `defaultEnvironmentId` without asking. |
| `defaultEnvironmentId` | `environmentSelect.environmentId` | Environment to preselect or use when the selector is hidden. |
| `hideEnvironmentSelectWhenSingle` | `false` | Hide the selector when only one environment is available. |
| `showTargetEnvironment` | `true` | Show "Installing into *Environment*" in the selected card (`targetEnvironmentLabel` changes the label). |
| `allowDuplicateIntegrationNames` | `false` | Allow an instance name that is already used. |

For **single-install** packs the environment list leaves out environments that already have the pack, preselects when one remains, and disables Install when none do. That prevents duplicate instances.

---

## 5. After install: the setup wizard

After an install, agents open **Run Agent** and every integration, **single-install packs included**, opens the setup wizard. The same wizard opens from a card's Edit.

The wizard has up to three steps: **Make Connections**, **Map Fields** and **Set Schedule / Run**. When [Cross Reference Tables](#10-cross-reference-tables) is turned on, a **Cross Reference Tables** step sits between Map Fields and Set Schedule / Run. Before it opens, it checks the integration and leaves out:

- **Make Connections** when there are no connections and no process properties to set (settings that a rule hides do not count; dynamic process properties count only where they are shown);
- **Map Fields** when there are no maps.

At [`uiVersion`](#2-ui-versions-adopting-new-ui-per-component) `'1.10.0'` or later the first step is named for what it holds: **Configure Settings** when the pack has settings and no connections, **Connections & Settings** when it has both, and **Make Connections** when it has connections only. Earlier UI versions always say **Make Connections**. In the new look the panel header follows the step: "Set the values this integration uses." under **Configure Settings**, and "Provide the connections and settings this integration uses." under **Connections & Settings**. A title or description set under `components[<key>].updateConnections` still wins. The settings themselves are described in the [Settings guide](./SettingsGuide.md).

**Set Schedule / Run** is always the last step. If a check fails, the step is kept so the step itself can show the error.

A schedule is optional. An integration with none opens this step empty, with an **Add** button, and finishing the step without adding one saves no schedule. To remove every schedule, delete the cards and save (this needs the updated EmbedKit server).

Single-install packs keep their settings in one record for the whole environment, shared by every single-install integration installed there. **Edit Connections** (and the wizard's connections step) lists only the connections and process properties of the integration's own processes, as for a multi-install integration, so other integrations' settings never show and a save changes only the values shown. This needs the matching `@boomi/embedkit-sdk` and EmbedKit server releases; every EmbedKit version from 1.5.1 on sends the same connections request fields and gets the same answer. The `isSingleInstall` field sent by EmbedKit 1.7 and later is still accepted (map requests still use it; for connections it no longer changes the answer). Versions before 1.7 rejected single-install connections with `Code [1004]`. The settings screen shows a single-install pack's dynamic process properties only when you ask for them, because they are shared by every single-install integration in the environment: see [Dynamic process properties](./SettingsGuide.md#7-dynamic-process-properties).

### Default mappings

During install the server copies the publisher's default mappings into the new instance's maps, so **Map Fields** opens with them drawn. The result is reported through the `map.defaults.seeded` event (`seeded`, `skipped`, `failed`). A failed map simply opens undrawn; check `failed[].error` for the platform's reason.

---

## 6. Limiting environments

There are two layers. The **session scope** limits everything the session can see; the **UI options** limit what a single component offers.

### Session scope (login)

Your server sends the login body to `POST /api/v1/auth/login`. Add `environments` to limit the session:

```js
const LOGIN_BODY = {
  url, parentAccountId, childAccountId, accountGroup, apiUserName, apiToken,
  environments: ['19f7dd46-d6e7-4ef4-a7aa-11373222ab6c', '743851be-51d1-4fec-a1fd-df141c77d1d9'],
};
```

The list can be fixed in your server's configuration or worked out when the user signs in (for example the tenant's environment from your SSO); it is the same field either way.

| Effect of `environments` | |
|---|---|
| Environment dropdowns | Only the listed environments. |
| Integrations list | Only instances attached to at least one listed environment. Each instance's `environments` holds only its in-scope attachments. |
| Add Integration catalog | Installed counts and "Installed in N environments" count only listed environments. |
| Filters | Environment options come from the listed environments only. A remembered filter drops environments that are no longer offered. |
| Connections, settings, maps, cross reference tables, schedules, Run | Only in the listed environments, for integrations attached to one of them. |
| Install | Only into a listed environment. |
| Uninstall | Removes only the listed environments' attachments when the integration is also attached elsewhere; otherwise uninstalls it. |
| Execution history | Only runs on the runtimes of the listed environments. |
| Agent chat (process agents) | Messages only to agents installed in a listed environment. Direct Agent Studio agents are not environment specific and are not checked. |
| Outside the list | A request that names an environment, integration or runtime outside the list is refused with 403 `ENVIRONMENT_OUT_OF_SCOPE`; nothing is read or changed. Lists are filtered instead. |
| Validation | Login fails with `422 Environment scope invalid: <ids>` when an id is not an environment of the child account. |

The list belongs to the account the session acts as (the child account in the login). Every login of that account replaces it, and it applies from the next request; one account's login never changes another's, and all users of one account share its latest list. Omit `environments`, or send an empty array, for every environment in the child account. Add `requireEnvironmentScope: true` to the login body to refuse a login without a list instead.

### Per-component options

| Option (`components[key].…`) | Values | Effect |
|---|---|---|
| `environmentSelect.includeEnvironments` | `'ALL'` (default), `'PROD'`, `'TEST'` | Which classifications environment dropdowns list. `'ALL'` lists every environment, including ones the platform reports without a classification. |
| `environmentSelect.environmentId` | environment id | Dropdowns list only this environment; also the default install target. |
| `environmentSelect.onlineOnly` | `true` / `false` (default `false`) | Dropdowns list only environments whose runtime is ONLINE. The server checks every environment before it pages the list. Without it, dropdowns skip the runtime check and load faster. |
| `form.addIntegration.showEnvironmentSelect` + `defaultEnvironmentId` | `false` + id | Always install into one environment without asking. |
| `form.addIntegration.hideEnvironmentSelectWhenSingle` | `true` | Hide the dropdown when only one environment is available. |

These options narrow what one component offers. They never widen the session scope.

---

## 7. Flags reference

Defaults depend on the component's `uiVersion`. All paths are under `components[componentKey]`.

| Flag | Type | Before 1.7.0 | At 1.7.0+ | What it does |
|------|------|--------------|-----------|--------------|
| `uiVersion` | `string` | — | — | Release whose UI the component renders. |
| `integrations.integration.showType` | `boolean` | `true` | `false` | Type row on cards (main list and catalog). |
| `integrations.integration.editButton.show` | `boolean` | `true` | `false` | Edit button on integration cards; off makes the card open Edit. |
| `integrations.integration.editButton.label` | `string` | `'Edit'` | `'Edit'` | Edit button and menu item text. |
| `integrations.integration.showEdit` | `boolean` | `true` | `true` | `false` turns editing off entirely. |
| `integrations.integration.showControls` | `boolean` | `true` | `true` | The ⋮ actions menu. |
| `integrations.integration.showEnvironment` | `boolean` | `false` | `true` | Environment row on cards and the table's Environment column. |
| `integrations.integration.unattachedLabel` | `string` | `'Unattached'` | `'Unattached'` | Text of the pill for integrations attached to no environment. |
| `integrations.integration.showConnectors` | `boolean` | `false` | `true` | Connector icons on cards; the list only requests them when on. |
| `integrations.integration.connectorIconSize` | `number` | `36` | `36` | Connector icon size in px. |
| `integrations.filter.show` | `boolean` | `false` | `true` | Filter icon beside the list's search box. |
| `integrations.table.sortable` | `boolean` | `false` | `true` | Sortable table headers. |
| `integrations.sort.show` | `boolean` | follows `integrations.table.sortable` | follows `integrations.table.sortable` | Sort by menu beside the grid/table toggle. |
| `integrations.sort.options` | `string[]` | all five | all five | Options the menu offers, in order: `'name'`, `'description'`, `'environment'`, `'created'`, `'lastViewed'`. |
| `integrations.sort.default` | `{ by, dir }` | none | none | Starting sort, for example `{ by: 'lastViewed', dir: 'desc' }`. A choice the user already made wins. |
| `form.addIntegration.layout` | `'catalog' \| 'form'` | `'form'` | `'catalog'` | Add Integration experience. |
| `form.addIntegration.catalog.showType` | `boolean` | follows `showType` | follows `showType` | Type row on catalog cards. |
| `form.addIntegration.catalog.installButton.show` | `boolean` | `true` | `true` | Install button on catalog cards; off makes the card start the install. |
| `form.addIntegration.catalog.installButton.label` | `string` | `'Install'` | `'Install'` | Install button text (cards and table). |
| `form.addIntegration.catalog.filter.show` | `boolean` | follows `integrations.filter.show` | follows `integrations.filter.show` | Filter icon in the catalog. |
| `form.addIntegration.catalog.defaultView` | `'grid' \| 'table'` | `'grid'` | `'grid'` | Initial catalog view. |
| `form.addIntegration.catalog.showViewToggle` | `boolean` | `true` | `true` | Card/table switch. |
| `form.addIntegration.catalog.pageSize` | `number` | `12` | `12` | Packs per catalog page (max 100). |
| `form.addIntegration.catalog.connectorIconSize` | `number` | `36` | `36` | Catalog connector icon size in px. |
| `form.addIntegration.catalog.searchPlaceholder` | `string` | built-in | built-in | Catalog search placeholder. |
| `form.addIntegration.showTargetEnvironment` | `boolean` | `true` | `true` | "Installing into" panel on the install step. |
| `form.addIntegration.hideEnvironmentSelectWhenSingle` | `boolean` | `false` | `false` | Hide the environment dropdown when only one is available. |
| `environmentSelect.includeEnvironments` | `'ALL' \| 'PROD' \| 'TEST'` | `'ALL'` | `'ALL'` | Environment classifications offered. |
| `environmentSelect.environmentId` | `string` | — | — | Offer only this environment. |
| `environmentSelect.onlineOnly` | `boolean` | `false` | `false` | Offer only environments whose runtime is ONLINE. |
| `crossReferenceTables.enabled` | `boolean` | `false` | `false` | Turns on [Cross Reference Tables](#10-cross-reference-tables): the menu item, the setup wizard step and the Map Fields link. Only `true` counts. |
| `crossReferenceTables.menuLabel` | `string` | `'Edit Cross Reference Tables'` | `'Edit Cross Reference Tables'` | Text of the item in the integration's ⋮ menu. |
| `crossReferenceTables.title` | `string` | `'Cross Reference Tables'` | `'Cross Reference Tables'` | Screen title and wizard step name. |
| `crossReferenceTables.unavailableTables` | `'disabled' \| 'hidden'` | `'disabled'` | `'disabled'` | A table that cannot be edited here is listed greyed out with the reason, or left out. |
| `crossReferenceTables.wizardStep` | `boolean` | `true` when enabled | `true` when enabled | Only `false` removes the step from the Edit wizard. |
| `crossReferenceTables.showHistory` | `boolean` | `true` | `true` | Only `false` hides the "Last saved" line and makes no request for it. |
| `crossReferenceTables.showDuplicateKeyWarning` | `boolean` | `true` | `true` | Only `false` hides the duplicate key chip and highlight. Blank keys still warn. |
| `crossReferenceTables.showReset` | `boolean` | `true` | `true` | Only `false` hides **Reset to defaults**. |

Login body (not `boomi.config.js`): `environments: string[]` sets the session scope (see [section 6](#6-limiting-environments)).

---

## 8. Customizing the look

Everything in these components is styled through `--boomi-*` CSS variables, so you can restyle it from `boomi.config.js` without touching EmbedKit's CSS. Set variables globally in `cssVars`, per theme in `cssVarsByTheme`, or per component in `cssVarsByKey`:

```js
cssVarsByKey: {
  integrationsPage: {
    '--boomi-integration-card-width': '18rem',
    '--boomi-integration-card-title-font-size': '1.0625rem',
    '--boomi-integration-card-env-unattached-bg': '#fee2e2',
    '--boomi-integration-card-env-unattached-fg': '#b91c1c',
    '--boomi-filter-badge-bg': '#0f766e',
    '--boomi-catalog-columns': '4',
  },
},
```

| Area | Token family | Class hooks |
|------|--------------|-------------|
| Integration cards | `--boomi-integration-card-*` (width, title, description, environment row, unattached pill, focus ring, connectors) | `.boomi-integration-card` and its `__header`, `__type`, `__title-row`, `__title`, `__menu`, `__desc`, `__connectors`, `__footer`, `__env-row`, `__env`, `__env--unattached`, `__actions`, `__edit`; `--clickable`, `--ui-1-7` |
| List grid and toolbar | `--boomi-integration-grid-*`, `--boomi-list-toolbar-gap`, `--boomi-list-toolbar-padding`, `--boomi-list-search-padding` | `.boomi-integration-grid`, `.boomi-list-search` |
| Integrations table | `--boomi-integrations-table-*` (radius, shadow, header and cell padding, fonts, column widths) | `.boomi-integrations-table`, `__th--name/--description/--environment/--history`, `__td--…` |
| Sorting | `--boomi-sort-icon-size`, `--boomi-sort-icon-opacity`, `--boomi-sort-active-fg` | `.boomi-sort`, `.boomi-sort--active`, `.boomi-sort__icon` |
| Filter | `--boomi-filter-*` (button, badge, panel, legend, options) and the menu tokens | `.boomi-filter`, `__button`, `__badge`, `__panel`, `__group`, `__legend`, `__option` |
| Catalog | `--boomi-catalog-*` (columns, search width, grid gaps, table, installed bar, Install button) | `.boomi-catalog-item`, `.boomi-catalog-grid`, `.boomi-catalog-toolbar`, `.boomi-catalog-table`, `.boomi-catalog-card__select` |
| Connector icons | `--boomi-connector-icon-*` | `.boomi-connector-icon`, `.boomi-connector-stack` |
| Scrollbars (1.7) | `--boomi-scrollbar-*` | — |
| Setup wizard | `--boomi-wizard-loading-padding` | `.boomi-wizard-loading` |
| Map Fields search | `--boomi-map-search-*` (row, Prev / Next, count, hit outline and ring) | `.boomi-map-search`, `.boomi-map-search-nav`, `.boomi-map-search-btn`, `.boomi-map-search-count`; cards get `.is-search-hit` / `.is-current-hit` |
| Searchable dropdown | `--boomi-options-search-*`, `--boomi-options-searchable-max-height` | `.boomi-options--searchable`, `.boomi-options-search`, `.boomi-options-search-input` |
| Cross Reference Tables | `--boomi-crt-*` (text, borders, headers, row stripes, focus, key warnings, find matches) | `.boomi-crt-screen`, `.boomi-crt-grid`, `.boomi-crt-chip`, `.boomi-crt-savebar` and the other `.boomi-crt-*` classes |

Every token, with its default, is listed in [ConfigurationReference.md → CSS Design Tokens](./ConfigurationReference.md#9-css-design-tokens). Defaults reproduce the shipped look, so you only set what you want to change.

---

## 9. Server API for list sorting and filtering

The EmbedKit UI calls these for you. They are documented for hosts that call embedkit-server directly.

### `GET /api/v1/integration-packs`

| Parameter | Type | Description |
|---|---|---|
| `renderType` | `agent \| integration \| all` | Which packs to list. |
| `search` | string | Matches instance and pack names. |
| `page`, `pageSize` | number | 1-based page; page size up to 100 (default 12). |
| `includeConnectors` | boolean | Attach `connectors[]` to each instance on the page. |
| `sortBy` | `name \| description \| environment` | Order of the whole list before paging. |
| `sortDir` | `asc \| desc` | Default `asc`. |
| `filterEnvironmentIds` | comma-separated ids | Keep instances attached to any of these environments (within the session scope). |
| `filterConnectorTypes` | comma-separated types | Keep instances whose pack uses any of these connector types. |
| `includeFacets` | boolean | Add `facets: { environments: [{ id, name, classification }], connectors: [{ type, displayName, iconKey, iconUrl }] }`, computed before the environment and connector filters. |

Each instance carries `environments: [{ id, name, classification }]` (in-scope attachments; an empty array means unattached) and `environmentId` (the first of them).

### `GET /api/v1/integration-packs/eligible`

Takes `renderType`, `notAllowedIds`, `search`, `page`, `pageSize`, `includeConnectors` and the same `filterEnvironmentIds` (packs installed in those environments), `filterConnectorTypes` and `includeFacets`.

---

## 10. Cross Reference Tables

A cross reference table is a lookup table the publisher ships with an integration, for example one that turns a code from one system into the value another system expects. Every customer starts with the publisher's default rows and can keep their own copy. The **Cross Reference Tables** screen lets your users read the defaults and edit their copy without leaving your app.

It is opt-in, part of the Integration method only (the CDN embed does not include it), and needs the matching `@boomi/embedkit-sdk` and EmbedKit server releases (see [Requirements and older servers](#requirements-and-older-servers)).

### Turning it on

```js
// boomi.config.js
export default {
  components: {
    integrationsPage: {
      renderType: 'integration',
      crossReferenceTables: { enabled: true },
    },
  },
};
```

Off, or not set, nothing changes for your users, and it does not depend on `uiVersion`. The other options (`menuLabel`, `title`, `unavailableTables`, `wizardStep`, `showHistory`, `showDuplicateKeyWarning` and `showReset`) are in the [flags reference](#7-flags-reference) and the [Configuration Reference](./ConfigurationReference.md#cross-reference-tables-crossreferencetables).

### Where it appears

| Entry point | What the user sees |
|---|---|
| The integration's ⋮ menu | **Edit Cross Reference Tables**, after **Edit Map(s)**. |
| The setup wizard (after install, and from **Edit**) | A **Cross Reference Tables** step between **Map Fields** and **Set Schedule / Run**, for every integration while the feature is on (a pack without editable tables says "No editable cross reference tables"). `wizardStep: false` removes it. |
| Map Fields | **Open Cross Reference Table** in the menu of a Cross Ref Lookup card opens the screen on that table (only for a lookup that names its table directly, not one inside a User Defined function). In the wizard it moves to the step, so with `wizardStep: false` the wizard's Map Fields step does not show it; **Edit Map(s)** still does. |

### Using the screen

Each process keeps its own copy of a table, so the screen works on one process at a time: pick a **Process** (the integration's own processes, never sub-processes), then a **Table**. Each table shows **Default** or **Overridden** and its row count, and a dot marks unsaved edits. A table that cannot be edited here (runtime specific, unreadable definition, or an unsupported format) is greyed out with the reason, or left out when `unavailableTables` is `'hidden'`. Chips under the dropdowns show the processes that share the table, its match type (**Exact**, **Wildcard** or **Regex**, set by the publisher), key warnings and its size.

A table opens read only with the publisher's default rows. **Override** creates the user's own copy, which no longer follows later changes to the defaults. The grid works like a spreadsheet (keyboard editing, copy and paste, undo and redo, find and replace, row insert, move and delete, full screen), and the keyboard icon lists every shortcut. The first column is the key: a blank key or a duplicate key (compared ignoring case) shows a warning chip that jumps to the flagged row, and does not stop a save (`showDuplicateKeyWarning: false` turns off the duplicate warning, and blank keys still warn). Column headers and match type come from the publisher, and a table has at most 20 columns and 10,000 rows. **Reset to defaults** shows the defaults again; nothing is written until the user saves, and the button then reads **Restore defaults** (`showReset: false` removes the button). **Cancel** and **Save**, with a line saying what Save will do, are in a bar above the toolbar, so they are also there in full screen.

### Saving

**Save** writes the whole open table for the open process and reads it back, so the screen shows what Boomi now holds, then shows a toast. A wait window covers the screen while it runs. A table over the server's limit (`CRT_SAVE_BODY_LIMIT_MB`, see [Server settings](#server-settings)) is refused before anything is sent. A failed save shows a **Could not save** dialog with one plain sentence, for example "Boomi is busy right now. Try again in a moment."

**Tables shared by several processes.** When other processes of the integration use the same table, **Save** is a split button with **Save to this process** and **Save to other processes that share this table...**. The second opens a confirmation that lists each other process and what will happen there (its unsaved changes or own rows are replaced, it gets its own copy, or it already has these rows). The saves run one after another with a result for each, and **Retry** tries the failures again, except a process whose table someone else changed after it was loaded (reload the table and save again). Nothing is rolled back: a process that was saved stays saved. Restoring defaults works the same way.

**Single-install integrations** keep one copy of each table for the whole environment, so there is no "other processes" item: saving or restoring a table in one process changes it in all of them (the others update on screen, unless they have unsaved edits). Two single-install integrations in one environment that use the same table also share one copy.

**When someone else changed the table.** If the table changed after your user opened it (in Boomi, or by another user of your app), saving shows **This table was changed** with **Overwrite**, **Reload table** (discards the unsaved edits) and **Keep editing**.

### The "Last saved" line

Under the chips one line says when the open table was last saved and by whom (`Last saved by <email> on <date>`, `Defaults restored by <email> on <date>` after a restore, or `Last saved on <date>` when no user is known). `showHistory: false` hides it and makes no request for it.

It is built from the server's own record of saves made through the plugin (kept per table) and the last save Boomi recorded for the environment. Boomi records saves per environment, not per table: for a table the plugin has a record of, the line uses it unless Boomi shows a newer save (made in its own interface); for a table with no plugin record, the line comes from Boomi's last save of the environment, and only for a table that has rows of its own. The user is the account your EmbedKit server uses to talk to Boomi, so with one service account the line names that account (set `showHistory: false` if you would rather not show it); a save made in Boomi's interface names the person. Names need the Boomi right to view audit logs; without it the line falls back to the `userId` you pass to `BoomiPlugin()`, if any. Nothing is shown when the server cannot say (an older server, a failure, or nothing recorded).

### In the setup wizard

The step shows the same screen without its own **Cancel**; the wizard's **Back**, **Cancel** and **Next** apply. **Next** does not save: the user saves with the step's own **Save**. If any table has unsaved edits, leaving the step asks **Discard and continue** or **Keep editing**, and the wizard stays on the step while a save is running.

### Where tables come from

The tables listed are the ones the publisher ticked as overrideable on the **top-level published process** (the Cross Reference tab of its Extensions dialog), wherever they are used: a table used only inside a sub-process is listed if it is ticked on the top-level process. Publishers: tick the tables on the top-level process, not only on a sub-process. Which tables a customer can edit is decided in the publisher's account, not by EmbedKit configuration.

### Requirements and older servers

Publish `@boomi/embedkit-sdk` first, then deploy embedkit-server, then upgrade EmbedKit (the order of the [upgrade checklist](#11-upgrade-checklist)). With the feature on and an older server (or one on an older SDK), the screen shows **Could not load cross reference tables**: "This server does not support cross reference tables yet. Update the embedkit server and try again." with a **Try again** button, and no "Last saved" line. Saving needs an API token that can edit environment extensions.

### Server settings

All optional, set as environment variables on the EmbedKit server.

| Setting | Default | What it does |
|---|---|---|
| `CRT_SAVE_BODY_LIMIT_MB` | `8` (minimum `1`) | Largest save request in MB; other routes keep 1 MB. The screen reads this limit from the server. |
| `CRT_SAVE_LOCK_WAIT_SECONDS` | `10` | How long a save waits for another save of the same customer account and environment before answering that one is still running. `0` tries once. |
| `CRT_SAVE_LOCK_TTL_SECONDS` | `120` (minimum `10`) | How long a save's lock lasts if the server never releases it, for example after stopping mid-save. Set it longer than your slowest save, or a save still running when its lock ends no longer holds it. |
| `CRT_HISTORY_CACHE_SECONDS` | `60` | How long the answer from Boomi's audit log is reused; `0` turns reuse off. It is kept per server instance: a save drops it at once on that instance, which then asks Boomi on every read for 30 seconds because the audit log can lag. Other instances can serve the older answer until it expires. |
| `CRT_DEFINITION_CACHE_MB` | `64` | Memory for kept table definitions (headers and default rows) read from the publisher's account; `0` turns the cache off. |
| `CRT_DEFINITION_FRESH_SECONDS` | `30` | How long a kept definition is used before the server checks for a publisher change; `0` checks on every request. |

### Events, dialogs and look

Saving or restoring emits `crossReference.table.saved` or `crossReference.table.reset` once for each process written, with ids and counts only, never cell values (see [Events & Callbacks](./ConfigurationReference.md#10-events--callbacks)). The confirmations for leaving with unsaved edits, **Reset to defaults**, deleting several rows and the wizard's unsaved edits use the standard `confirm` dialog, so your `confirm` handler covers them, with `source.componentName` set to `'CrossReferenceTables'` (see [Cross reference table confirmations](./ConfigurationReference.md#cross-reference-table-confirmations)). The wait window, the conflict prompt and the shared-table confirmation are built in. Colors come from the `--boomi-crt-*` tokens (see [Cross Reference Tables tokens](./ConfigurationReference.md#cross-reference-tables)).

---

## 11. Upgrade checklist

1. **Deploy in order.** Publish `@boomi/embedkit-sdk` first, then embedkit-server, then the EmbedKit UI or CDN bundle. The UI's catalog, filters and sorting need the new server routes, and the server needs the new SDK.
2. **Nothing changes until you opt in.** Existing components keep the 1.6.1 UI. Set `uiVersion: '1.7.0'` on one component, test it, then roll out.
3. **Allow connector icons.** Pages with a strict `img-src` Content Security Policy must allow the Boomi platform host (for example `https://api.boomi.com`), or icons fall back to EmbedKit's own glyphs.
4. **Pin the CDN version.** The CDN quick start loads an unversioned URL, which always serves the latest release. Pin a version (`@boomi/embedkit-cdn@1.7.0`) so future releases reach you only when you choose.
5. **Changes that apply to everyone** (no opt-in): environment dropdowns set to `ALL` now list environments without a classification; single-install packs open the setup wizard and can edit connections; the wizard skips empty steps; screen titles fall back to the pack name; scroll areas no longer rubber-band. See the release notes.
6. **Cross Reference Tables is opt-in.** Nothing changes until you set `crossReferenceTables.enabled: true` on a component. It needs the matching `@boomi/embedkit-sdk` and EmbedKit server releases, deployed in the order of step 1. Turn it on for one component and try it on an integration that has cross reference tables before rolling it out. Publishers must tick the tables on the top-level published process (see [Where tables come from](#where-tables-come-from)). The same release also adjusts the integration cards for every embed (see the release notes).
