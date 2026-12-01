# Settings: process properties and dynamic process properties

Integration packs carry settings your users fill in: **process properties** (the values of Process Property components) and **dynamic process properties** (values a process reads at run time). This guide explains how EmbedKit shows and saves them, and how `processProperties` in `boomi.config.js` shapes the screen.

- Every other option: [Configuration Reference](./ConfigurationReference.md)
- UI versions and the setup wizard: [Integrations Guide](./IntegrationsGuide.md)
- What changed: [Release Notes](./ReleaseNotes.md)

---

## Table of Contents

1. [Where settings appear, and the two looks](#1-where-settings-appear-and-the-two-looks)
2. [What every embed gets](#2-what-every-embed-gets)
3. [The new look](#3-the-new-look)
4. [The `processProperties` option](#4-the-processproperties-option)
5. [Rules](#5-rules)
6. [Precedence and edge cases](#6-precedence-and-edge-cases)
7. [Dynamic process properties](#7-dynamic-process-properties)
8. [Dates and Persist-on properties](#8-dates-and-persist-on-properties)
9. [Moving from the old config](#9-moving-from-the-old-config)
10. [Compatibility](#10-compatibility)
11. [Events](#11-events)
12. [Examples](#12-examples)

---

## 1. Where settings appear, and the two looks

Settings show on the same screen as the pack's connections (if it has any):

- **Edit Connections**, from an integration's card.
- The first step of the **setup wizard**, after an install and from Edit.
- The **agent configure panel**, shown when an agent still needs settings and from the agent's Settings button (not for `boomi-direct` agents).

There are two looks. Today's look is the default, so upgrading changes nothing a user sees except the [secret box](#2-what-every-embed-gets).

| | Today's look | New look |
|---|---|---|
| Turned on by | nothing | `components[<key>].uiVersion: '1.10.0'` or later |
| Layout | one card ("Process Properties", "Agent Properties" on the agent panel) | one card per component, plus a dynamic section |
| Inputs | a text box per property (a password box for secrets) | [typed inputs](#3-the-new-look) |
| Required | every process property | nothing, unless a rule says so |
| Help text | not shown | under the field |
| Use default toggle | no | yes |
| Label position | above the input | above the input, or on the left with `processProperties.labelPosition` |
| Dynamic process properties | not shown | shown |
| First wizard step | **Make Connections** | **Configure Settings** (settings, no connections), **Connections & Settings** (both), **Make Connections** (connections only) |

**Which key.** Edit Connections and the wizard use the `componentKey` of the component that renders the list. The agent panel uses the agent pack's id, the same key as `agents[<packId>]`, so for an agent write `components['<packId>'].uiVersion` (only `uiVersion` is read from that entry). Settings hidden by a rule do not count when the wizard picks its step title. In the new look the panel header follows the step: **Configure Settings** shows "Set the values this integration uses.", and **Connections & Settings** shows "Provide the connections and settings this integration uses." A title or description you set under `components[<key>].updateConnections` still wins.

**Explicit options win.** `uiVersion` only sets defaults. `processProperties.helpText` and `processProperties.showDynamic` override the look's default in both looks, and every other option is independent of the version. Rules work in both looks.

---

## 2. What every embed gets

These need no configuration and no `uiVersion` change.

- **Save writes only what the user changed.** Before, Save sent every value on the screen, which could overwrite values that other processes of the same integration held. Now an untouched field is never written. An edit to a component's property goes to every process that uses that component. This needs the matching server (see [Compatibility](#10-compatibility)).
- **Shared keys stay one box in today's look.** Process properties that share a key across components (a copied component keeps its keys) show as one box, as in 1.9.1. Changing the box saves the value to every component that holds that key; an unchanged box writes nothing. A small "shared" icon next to the label has the tooltip "Shared property. Saving updates it in: <component names>." The box is hidden only when every property behind it is hidden, read-only when any is, and required when any is. The new look is unaffected, and its card per component with separate values is the way to keep different values for the same key.
- **A proper secret box.** A property of type `PASSWORD` is a password input with an eye button. The eye shows only what the user typed, never a stored value. When a secret is already stored, the box is empty with the placeholder "Saved. Type to replace." and a "?" button next to the label explains it. Leaving the box empty keeps the stored secret (it is never written), and a stored secret counts as filled for a required field. A rule's `placeholder` replaces the placeholder text. In the new look, removing a stored secret goes through **Use default**.

---

## 3. The new look

**One card per component**, titled with the component's name (or `processProperties.groups['<component name>'].title`). Every card is visible, and a key held by several components is a separate field, with its own value, in each card. Fields keep the author's order unless a rule sets `order`. A card whose fields are all hidden is not shown.

**Typed inputs**

| Property | Input |
|---|---|
| String | text box |
| Number | number box |
| Boolean | checkbox |
| Date | date picker, date only ([details](#8-dates-and-persist-on-properties)) |
| With allowed values | drop-down: labels shown, values saved. Only listed values, unless a rule sets `allowCustom: true`, which adds an **Other value** entry with a soft warning |
| Password | password box, as in [section 2](#2-what-every-embed-gets) |

Inputs get a width that fits their type (text and password 32rem, drop-down 24rem, date 14rem, number 12rem) and fill the card on narrow screens. Change the widths with `--boomi-settings-input-max-width-text`, `-secret`, `-select`, `-date` and `-number` (see [Settings tokens](./ConfigurationReference.md#settings-new-look)). Today's look keeps full-width inputs.

**Help text** is the property's help text from Boomi. `processProperties.helpText` (or a rule's `helpText` for one field) chooses `'below'` (under the field), `'popover'` (a "?" button next to the label, closed with Escape or an outside click) or `'none'`. Rules can match help text with `helpTextRegex` whatever the display.

**Use default.** Every editable, non-required process property has a **Use default** toggle, as on Boomi's own screen. On, the input is disabled and shows the value the record carries, or "Uses the default" when it carries none. EmbedKit does not read the component's definition, so it cannot show a default the record does not carry. Off, the field is editable. The toggle starts on when the record says so, or says nothing and has no value (a fresh install). On wide screens the toggles line up in one column that starts after the widest input type (32rem by default), so changing a width token moves the column with it. On screens up to 640px the toggle sits at the bottom right of the label.

| What the user does | What Save writes |
|---|---|
| Leaves a field alone | nothing; the field keeps following the author's default |
| Types or picks a value | that value |
| Switches Use default on | the field returns to the author's default |
| Switches Use default off | the value in the box, as the customer's own value, typed or not. An already-empty box writes nothing |
| Clears a process property | the property returns to the author's default (the platform stores no empty value for a property) |
| Clears a dynamic process property | an empty value, which acts as not set |
| Secret: types a value | the new secret. An empty box writes nothing |
| Hidden or read-only field | nothing; the stored value is kept as it is |

**Nothing is required** unless a rule says `required: true`, which means "the user must give their own value": the toggle is hidden and an empty value blocks Save. An agent whose pack has only optional settings does not ask for them before opening its chat. To require every process property again, use `{ match: { labelRegex: '^' }, required: true }`. `labelRegex` never matches a dynamic property, whereas an empty `match` would also make every dynamic property required.

**A notice** appears on a field whose stored values differ between the processes that use its component; a change applies to all of them.

---

## 4. The `processProperties` option

A top-level key of `boomi.config.js`. Every option is off until configured.

| Key | Type | Default | Effect |
|---|---|---|---|
| `rules` | `Rule[]` | `[]` | Per-field changes. See [Rules](#5-rules). |
| `helpText` | `'below' \| 'popover' \| 'none'` | `'below'` in the new look, `'none'` in today's | How help text shows. |
| `showDynamic` | `boolean` | `true` in the new look, `false` in today's | Show dynamic process properties. |
| `showSingleInstallDynamic` | `boolean` | `false` | Also show them for single-install packs. See [section 7](#7-dynamic-process-properties). |
| `showSource` | `boolean` | `false` | New look: a line on each card saying how many processes use its values ("used by 2 processes"), with ", shared by single-install packs" added for a single-install pack. |
| `labelPosition` | `'top' \| 'left'` | `'top'` | New look: `'left'` puts the label of every field on the Connections & Settings form (connection fields and process properties) to the left of its input on screens wider than 640px. Label column width: `--boomi-settings-label-width` (12rem). Help text and errors stay under the input. On phones the label stays on top. |
| `title` | `string` | `'Process Properties'` (`'Agent Properties'` on the agent panel) | Today's look: heading of the single card. |
| `groups` | `Record<componentName, { title?: string }>` | `{}` | New look: card title per component, keyed by component name. |

```js
processProperties: {
  helpText: 'popover',
  groups: { 'Advanced Settings': { title: 'Advanced' } },
  rules: [ /* see below */ ],
}
```

---

## 5. Rules

A rule is `{ match, ...attributes }`. `match` picks fields; the attributes say what to do with them.

### `match`

Every selector is optional and they are **all AND-ed**. An empty `match: {}` applies to every field, dynamic ones included.

| Selector | Matches | Compared |
|---|---|---|
| `label` | the property's label (its key when it has no label) | exact, case-sensitive |
| `labelRegex` | the same label | regex |
| `helpTextRegex` | the help text (a field without help text never matches) | regex |
| `component` | the component's name | exact, case-sensitive |
| `componentRegex` | the component's name | regex |
| `key` | the property's key inside its component | exact, case-sensitive |
| `dpp` | a dynamic property's name | exact, without case |
| `dppRegex` | a dynamic property's name | regex |
| `type` | `STRING`, `NUMBER`, `BOOLEAN`, `DATE` or `PASSWORD` | without case |
| `pack` | the integration pack's name (not the name a user gave the installed integration) | exact, case-sensitive |

`label`, `labelRegex`, `component`, `componentRegex`, `key` and `type` never match a dynamic property. `dpp` and `dppRegex` never match a process property. `helpTextRegex` and `pack` match both.

**Regex.** Plain text is a case-sensitive pattern. Write `'/pattern/flags'` for flags, for example `'/^debug/i'` (`g` and `y` are ignored). A pattern that starts with `/` and has a closing `/` followed by letters is read as this form, so to match text that begins with a slash, start with `^`: `'^/api'`.

### Attributes

| Attribute | Type | Effect |
|---|---|---|
| `label` | `string` | Replaces the label. `$1`, `$2`... take the groups captured by the rule's own regex. |
| `hidden` | `boolean` | Hides the field. Its stored value is sent unchanged and it never blocks Save. |
| `readOnly` | `boolean` | Shows the field but does not let the user change it. |
| `required` | `boolean` | The user must give their own value. Default: `true` for process properties in today's look, otherwise `false`. |
| `order` | `number \| string` | Position inside a card. Text such as `'$1'` takes a number from a captured group. |
| `validation` | `string` | A regex (plain pattern text, no `/.../` form) the value must match, checked on blur and on Save when the value is not empty, or when the field is required. |
| `placeholder` | `string` | Placeholder of text, number and password boxes. |
| `stripMatch` | `boolean` | Removes the first match of the rule's own regex from what the user sees: the label for `labelRegex`, the help text for `helpTextRegex`, the name for `dppRegex`. No effect with other selectors. |
| `helpText` | `'below' \| 'popover' \| 'none'` | Help text display for these fields. |
| `allowCustom` | `boolean` | Drop-down fields only: adds the **Other value** entry. A custom value is written with the platform's value check turned off for that write, because the platform otherwise rejects a value outside the list. |
| `inputMode` | HTML `inputmode` | Mobile keyboard hint on text, number and password boxes. |
| `wrapClass`, `labelClass`, `inputClass`, `helperClass`, `errorClass` | `string` | Extra CSS classes on the field wrapper, label, input, help text and error text. |
| `attrs` | `object` | Extra HTML attributes on the text, number, date and password boxes and the **Other value** box (not on the checkbox or the drop-down itself). `id`, `name`, `type`, `required`, `readOnly`, `value`, `defaultValue`, `onChange`, `onBlur`, `className`, `placeholder`, `pattern`, `inputMode`, `aria-invalid` and `aria-describedby` are not accepted. |

EmbedKit gives no meaning to text in labels, help text or names by itself. A convention such as a leading underscore or a `(locked)` suffix exists only if you write a rule for it.

---

## 6. Precedence and edge cases

Every matching rule applies. Rules that set different attributes combine; for the same attribute **the later rule wins**. Matching always uses the platform's original label, help text, component name and name, so a rename or strip by one rule never changes what a later rule matches. Today's `form[...]` entries apply first (see [section 9](#9-moving-from-the-old-config)), so any rule overrides them.

| Case | Behavior |
|---|---|
| `hidden` and `readOnly` | Hidden wins. |
| Hidden or read-only field, empty | Never required; never blocks Save or the "not configured" check. Its stored value is sent unchanged. |
| Every field of a component hidden | The card is not shown. |
| `order` | Within a card. Ordered fields first, lowest first. Ties, and fields without an order, keep the platform's order, and unordered fields follow the ordered ones. To put a field last, give the others an order too. |
| `order: '$1'` captures a non-number | `order` is ignored and a console warning is logged. |
| `$1` and the rule has no such group | The text stays as written. With several regex selectors in one rule, groups come from the first present of `labelRegex`, `dppRegex`, `helpTextRegex`, `componentRegex`. |
| `stripMatch` on a label rule and a help text rule | Each strips only from the text its own regex matched. |
| A `label` attribute (from a rule or the old config) | Replaces the text; `stripMatch` then has nothing to change in the label. |
| Stripping leaves an empty label | The key is shown (a dynamic property's name). |
| Invalid regex, unknown selector, or no `match` object | The whole rule is skipped, so a typo never widens it. A console warning is logged. |
| Unknown attribute, or one of the wrong type, or an invalid `validation` regex | Only that attribute is skipped, with a console warning. |
| Same key in two components | `key` matches both. Add `component` to target one. |
| A dynamic property and a process property with the same name | They never clash: `dpp` and `label`/`key` are separate selectors. |
| Case | Case-sensitive, except `dpp` and `type`. Use `/pattern/i` for a case-insensitive regex. |

Warnings appear once in the browser console, prefixed `[EmbedKit] processProperties:`.

---

## 7. Dynamic process properties

- **When they show.** In the new look, or with `processProperties.showDynamic: true`. They appear in a **Dynamic Process Properties** card after the component cards, use the same rules (`dpp`, `dppRegex`, `helpTextRegex`, `pack`, and the attributes) and the same Save.
- **Never required** unless a rule says so. An empty value means the process decides ("Set by the process"). There is no Use default toggle.
- **Run time.** A saved value reaches the process run, but a step in the process that sets the same property replaces it. Clearing a field stores an empty value, which behaves exactly like not set, so it is safe.
- **Single-install packs are hidden by default.** Single-install packs in one environment share one record, so their dynamic process properties are shared by every single-install integration in that environment: changing one value would change it for all of them. `showSingleInstallDynamic: true` (together with `showDynamic`) shows them, and the card then carries a fixed warning: "These values are shared by every single-install integration in this environment. Changing one changes it for all of them."
- **Names that differ only in case** (`DPP_Shared` and `dpp_shared`) are one field, shown with the first spelling, because Boomi matches names without case.
- A hidden dynamic property keeps its stored value.

---

## 8. Dates and Persist-on properties

**Dates.** A date property shows the browser's date picker, date only, never a time. Boomi's own Extensions screen stores a picked date as local midnight in the browser's time zone, and EmbedKit does the same: in a browser at UTC-7, picking 15 March 2026 stores `2026-03-15T07:00:00Z`. A stored date is shown as its local day, so for the same user both screens agree. An untouched date is never written, so a default saved from another time zone is not altered.

**Persist-on properties.** For a process property with Persist on in Boomi, a saved value is ignored at run time. EmbedKit shows and saves it like any other property; it simply has no effect.

---

## 9. Moving from the old config

These paths keep working as aliases and apply before the rules. Rules override them for the same attribute.

| Old path | Still does |
|---|---|
| `form['processPropForm-combined'][<key>]` | `label`, `placeholder`, `inputMode`, `wrapClass`, `labelClass`, `inputClass`, `helperClass`, `errorClass`, `attrs`. Its `validation` only sets the HTML `pattern` attribute. |
| `form.connectorForm[<key>].validation` | A regex checked on blur and on Save (for connection fields it is keyed by field id). |

The old config reaches process properties only, never dynamic ones.

```js
// Before
form: {
  'processPropForm-combined': {
    '<key>': { label: 'Tenant', placeholder: 'ABC', inputClass: 'wide' },
  },
  connectorForm: { '<key>': { validation: '^[A-Z]{3}$' } },
},

// After
processProperties: {
  rules: [
    { match: { key: '<key>' }, label: 'Tenant', placeholder: 'ABC', inputClass: 'wide', validation: '^[A-Z]{3}$' },
  ],
},
```

`<key>` is the property's key inside its component, as the platform names it (often an opaque id). Use `label` or `labelRegex` to match by what the user sees. A `validation` moved from `processPropForm-combined` into a rule is now enforced, where before it only set the HTML pattern.

---

## 10. Compatibility

- **Server.** Save-only-what-changed, the new look and dynamic process properties need `embedkit-server` **1.6.0** or later (built on `@boomi/embedkit-sdk` **1.7.0**). With an older server the screen keeps today's look and today's save even when `uiVersion` asks for the new look, and logs one console warning. Rules still apply.
- **Nothing to change.** A partner who changes no configuration sees today's screen, except the secret box.
- **Rollout.** Raise `uiVersion` on one component, test it, then roll out. See [UI versions](./IntegrationsGuide.md#2-ui-versions-adopting-new-ui-per-component).

---

## 11. Events

`connection.extensions.updated` keeps `updatedFieldKeys` as it was and adds two optional fields, present from 1.10.0 (arrays, empty when nothing of that kind changed):

| Field | Type | Meaning |
|---|---|---|
| `updatedProperties` | `{ componentId: string; key: string }[]` | The process properties the user changed. |
| `updatedDynamicPropertyNames` | `string[]` | The dynamic process properties the user changed. |

They carry identifiers only, never values. See [Events & Callbacks](./ConfigurationReference.md#10-events--callbacks).

---

## 12. Examples

**Adopt the new look on one component.**

```js
components: { myIntegrations: { renderType: 'integration', uiVersion: '1.10.0' } },
```

**Naming conventions of your own.** A pack author writes the labels; you decide what a marker means. Put exact targets last so they win.

```js
processProperties: {
  rules: [
    { match: { labelRegex: '^_' }, hidden: true },                                    // "_Internal Id" is hidden
    { match: { labelRegex: '\\s*\\(locked\\)$' }, readOnly: true, stripMatch: true },   // "Region (locked)" is read-only, shown as "Region"
    { match: { labelRegex: '^\\[(\\d+)\\]\\s*' }, order: '$1', stripMatch: true },     // "[2] Region" comes second, shown as "Region"
    { match: { helpTextRegex: '#hidden' }, hidden: true },
    { match: { type: 'PASSWORD' }, hidden: true },
    { match: { componentRegex: '^_' }, hidden: true },                                 // whole components
    { match: { pack: 'Contact Sync', labelRegex: '^Debug ' }, hidden: true },
    { match: { component: 'Advanced Settings' }, order: 900 },
    { match: { key: 'Region' }, allowCustom: true },                                   // drop-down that accepts an own value
    { match: { key: 'TenantName' }, label: 'Tenant', required: true, validation: '^[A-Z]{3}$' },
  ],
}
```

**Rules without the new look.** Rules are not tied to `uiVersion`. This makes Region optional on today's screen, where every property is required by default:

```js
processProperties: { rules: [{ match: { key: 'Region' }, required: false }] }
```

**Dynamic process properties.** Hide internal ones and order the rest by a number prefix (`1_RunLabel` shows as "RunLabel", first):

```js
processProperties: {
  rules: [
    { match: { dppRegex: '^(INTERNAL_|_)' }, hidden: true },
    { match: { dppRegex: '^(\\d+)_' }, order: '$1', stripMatch: true },
  ],
}
```

**The agent panel.** For an agent pack with id `my-agent-id`:

```js
components: { 'my-agent-id': { uiVersion: '1.10.0' } },
agents:     { 'my-agent-id': { form: { configureAgent: { title: 'Agent settings' } } } },
```
