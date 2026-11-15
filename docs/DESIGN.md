# Curri design rules

Every dashboard page follows these rules. Read this file before touching UI. The components and patterns named here live in `components/ui/` and `components/ui/patterns/`, and `/dev/ui` (development only) renders all of them with sample data.

The plan behind this is `docs/REDESIGN_PLAN.md` in the parent repo.

## Tokens

All styling goes through the MUI theme (`styles/theme.ts`). Never write a hex colour, a raw font family or a pixel radius in a component: ESLint (`design/raw-values-in-sx`) warns on hex, rgb and hsl colours, named colours and literal font sizes in `sx` and `style`.

### Colour roles

Each theme is one main colour, its tint, greys and status colours. There is no secondary colour: `palette.secondary` is a copy of primary, so a stray `color="secondary"` stays on palette.

| Role | Use it for |
|------|-----------|
| `primary.main` | The one primary button, focus rings, selected borders, progress |
| `primary.contrastText` | Text and icons on `primary.main` (dark on amber). Every colour's `contrastText` reads at 4.5:1 on its `main`: the theme keeps the palette's value when it does, otherwise white or black |
| `getFilledShade(primary)` | The second shade of a filled control (gradient end, hover): `light` or `dark`, whichever `contrastText` reads on. Never put `contrastText` on `primary.dark` directly |
| `primary.soft` | Tint fill: selected chips, the active nav item, soft buttons, inserted text |
| `primary.line` | The border that goes with `primary.soft` |
| `primary.text` | The accent as text (links, counts, costs, labels); reads at 4.5:1 on both backgrounds, on its own `soft` fill and on a focused menu item (dark Paper is lighter by elevation) |
| `success`, `warning`, `error`, `info` | Status only; each has `.soft`, `.line` and `.text` like primary |
| `text.primary`, `text.secondary` | Body text and muted text |
| `background.default` | The page, canvases, thumbnails |
| `background.paper` | Cards, panels, menus |
| `background.alternate` | Hover fills, tags |
| `divider` | Every hairline border |

`styles/__tests__/themeContrast.test.ts` checks every theme in the registry: button text on the main colour, every colour's `contrastText` on its `main`, both text greys on both backgrounds, and every `.text` shade on both backgrounds, its soft fill and a focused menu item.

### Type roles

| Role | Where |
|------|-------|
| Display (`theme.tokens.font.display`, Bricolage Grotesque) | `h1` to `h3`: page titles and section headings |
| Body (`theme.tokens.font.body`, Geist) | Everything else, through the Typography variants |
| Mono (`theme.tokens.font.mono`, Geist Mono) | Numbers, costs, counts, scores |
| `eyebrow` variant (mono, small, uppercase, letter-spaced) | The label above a group of content, like "Requirements" in the Job tab; set its colour with `color="text.secondary"` |
| `monogram` variant (display, weight 650) | The letter in a company's tile |

Use Typography variants (`h3` for a page title, `h6` for a panel title, `body2` for UI text, `caption` for meta rows) instead of font sizes.

### Radius, shadows, motion

- `theme.tokens.radius`: `sm` 6 (chips, inputs), `md` 10 (buttons, search), `lg` 14 (cards, panels, menus), `xl` 18 (dialogs), `pill` 999 (fully round tags and requirement chips). In `sx`, write `` `${theme.tokens.radius.lg}px` ``: a bare number in `sx` is multiplied by `shape.borderRadius`.
- `theme.tokens.shadow`: `sm` for a card at rest, `md` for menus and popovers, `lg` for floating bars and panels.
- `theme.tokens.motion`: `fast` 150, `base` 200, `slow` 300 ms, and one `easing`. Anything that moves uses these.
- Spacing is MUI's 8px `theme.spacing`.
- `theme.tokens.publicType` (public site only): `hero` for the h1 title, `section` for each section's h2, `lede` for the paragraph under a title.
- `theme.tokens.paper`: CV paper colours, the same in every theme (`bg`, `ink`, `muted`, `line`, `accent`, `mark`), plus `okBg`/`okInk` for the coverage badge, and `tipBg` and `rule`, which only archived components still read (the home page's sample session draws the real CV view, so it uses neither). The overlays on the CV paper use the rest: `hover` (the 2px ring on a hovered line), `editBg` (the edited line's fill, with a `primary.main` ring), `insBg`/`insLine` and `delInk`/`delBg` (Curri's inserted and deleted text), `reviewLine` (the outline of its Accept and Undo buttons, Accept filled with `ink`), `skeleton` (a section Curri has not written yet) and `pageRule` (the dashed rule between pages when page breaks are hidden). The line toolbar is an `ink` pill over the line.

## Components

| Component | Use it for |
|-----------|-----------|
| `PageHeader` | The title row of every page: title, one sentence, the page's actions |
| `Toolbar` | Search plus one group of filter chips (single choice, `aria-pressed`) above a collection; the search's `onClear` adds a Clear search button while it has text |
| `ViewMenu`, `ViewSection`, `ToggleChip` | The View button at the end of a collection's `Toolbar` and its popover: `ViewSection`s of `ToggleChip`s (sort, its order, group by, filters) and switches. The button carries a count badge while `activeCount` filters are on, and the popover ends in Clear filters (`onClear`). The CVs page and the Templates page both use it; active filters show below the toolbar as `FilterPill`s |
| `EntityCard` | A CV, template or other entity in a grid: thumbnail, title, meta, tags, actions, menu, optional selection, and an optional `href` that makes the thumbnail and title links (a new tab works). `thumbnailSize` is `small` (210px preview area, the default) or `medium` (322px, for the Templates page, where the page is the point) |
| `EntityMenu` | The menu on every entity: its actions, then Delete with an inline confirm |
| `AddToChatButton` | The Add to chat icon button; takes a `ChatContextInput` (cv, job, template, profile) |
| `Inspector`, `InspectorGroup` | The side panel of a workspace: tabs, a scrolling body, collapsible groups with a count; pass `open` and `onToggle` to open groups from outside (a search opening the groups it matches) |
| `InlineEditable` | Any text the user can change in place |
| `Suggestion` | A change Curri proposes, shown as a tracked change with Accept and Undo. `block` (default) for paragraphs, lists and facts: the change, then the reason with the buttons under it. `inline` for a short value inside a line (a location, a date): old struck, new marked and small Accept and Undo on the same line, the reason as their description and tooltip |
| `MatchRing` | A job's match score: Strong match from 80, Good match from 60, Stretch below (`MATCH_TIER_THRESHOLDS`: the Jobs match filter and the backend use the same tiers and names) |
| `RequirementChip` | One job requirement marked met, partial or missing, with an optional note |
| `StatusDot` | A status in a meta row: Draft, Ready, Finalized, Archived, and the application stages |
| `EmptyState` | A list or panel with nothing in it: icon, title, one sentence, one action |
| `SettingsSection`, `SettingRow` | A panel of the Settings and Billing pages (title, one sentence, its controls) and one setting inside it, its control on the right |
| `InlineConfirm` | A confirm in place of a dialog, under the control that opened it: focuses its first field or action, closes on Escape, puts focus back on that control and announces changes politely |
| `SliderRow` | A number set with a slider in a panel: its label, a mono number field with the unit (typed values apply on Enter or blur, past the slider's ends too; arrow keys step it, Shift for ten steps; shown while dragging too; a slider that starts at 0 or above refuses negatives), the slider under them; `mixed` reads "Mixed" while it stands for values that differ (the four page margins) |
| `SelectRow` | One choice out of a list in a panel: its label, a compact select on the right; options can show in their own face or weight, with a mono hint, under group headings (named font weights, CSS keywords) |
| `FontPicker` | A font out of the fonts a CV can use (`AVAILABLE_FONTS`), each in its own face, web fonts then system fonts; a font not on the list shows first as the one in use. Loads the web fonts' faces once per page |
| `ColorPicker` | A colour in a panel: its label, a swatch with its hex. The swatch opens a popover: saturation and brightness in one area (drag, or arrow keys with Shift for big steps, Home and End for no or full saturation), a hue slider, a hex field (Enter or blur, eight digits for alpha; Escape closes without applying it) and preset swatch groups. Writes hex |
| `SwatchPicker` | One colour out of a few: round swatches as a radio group (arrow keys move the choice), the chosen one ringed in `primary.main`; the presets inside `ColorPicker` |
| `SwitchRow` | A setting that is on or off inside a panel or inspector group: its label on the left, the switch on the right |
| `EdgeToggle` | The slim tab (18px by 44px) on the right edge of an open side panel, flush against its border with only its outer corners rounded, and a chevron pointing left: it closes the panel and exists only while the panel is open. `SidePanel` renders it, so a new side panel gets it from there |
| `CompanyTile` | A company's first letter on a small square tile (22px, `size` for others), the only company mark; decorative, the name is always written beside it |

### Template gallery

The Templates page, the template pickers and Browse all share the pieces in `components/dashboard/templates/gallery/`. `/dev/ui` shows the medium card, `TemplateSheet` and `TemplateSkeletons`; the rest read the templates API and show on the Templates page.

| Component | Use it for |
|-----------|-----------|
| `TemplateSheet` | One template page on paper (`theme.tokens.paper.bg`, A4 ratio): blank without an image, never a spinner, a short fade only when the image was not already loaded. `TemplateThumbnail` follows the same rule |
| `TemplateSkeletons` | Cards sized like the medium `EntityCard` while a page of templates loads |
| `TemplateGallery` (`useTemplateGallery`) | The toolbar and content of the Templates page and Browse all: Your templates, a row per style (most used first) and All templates, or, with Group by Photo, Your templates, With photo and Without photo; or a paged grid (24, Show more) for a chip (All, Yours), See all, a search or Group by None. The style and photo rows load in batches of 6 from one request (`useTemplateRows`): the next batch is asked for when the end of the loaded rows comes within 800px of the scrolling view (the page, or Browse all's dialog). A style is a group: its id is the address (`?group=modern`), and a style that is not in use opens All. Each row scrolls sideways: Previous and Next arrows at the end of its heading (only while some cards don't fit) slide it by one set of cards (as many as fit, sets at fixed places), and touch or a trackpad scrolls it too. The row starts with its first cards; the first Next or a scroll near the end loads the group in pages of 24, which replace them in place. A grid has a heading row: a back button (All styles in the Styles view, else All templates), the label and the count. The View menu holds Sort by (Date added, Name, each both ways), Group by (Styles, Photo, None) and the filters (Has a photo spot, Styles in use with counts); sort, grouping and collapsed rows are kept in the browser (`templateGalleryStore`). A chip and See all push the address (Back works), typing a search replaces it. A changed view mounts out of sight and loads while the previous one stays on screen (`ViewSwitch`; a skeleton shows only on the first load, and a later batch of rows never holds the view), then fades in and rises; another group starts at the top, and coming back to the rows returns to the place they were left at; cards lift 2px on hover. A plain click on a card previews it; a ctrl or middle click opens the workspace |
| `TemplatePreview` | A template large on a sample CV: its first two pages (the card image before they exist) in a dialog with a floating bar (Previous, `n of N`, Next, title, actions, Close). It walks the whole list it was opened from and fetches the page holding the index on demand. Arrow keys step |
| `TemplatePickerBox` (`useTemplatePicker`) | The template picker of the Design tab, New CV and New template: a Search templates field over a bordered box that scrolls. Without a search: Your most used (up to 6, by how many of the user's CVs use each, `GET /templates/most-used`, with "N CVs" under the name), then More templates (the rest, newest first, pages of 24 as the box scrolls); no headings while the user has no CVs. A search shows only its results. The chosen template is shown first when it is on no loaded page, and the box scrolls to it (never the page). One radiogroup: arrow keys, Home and End cross both sections. Each place draws its own tile (`renderTile`) |
| `BrowseTemplatesDialog` | Browse all from a picker (the Design tab, New CV, New template): the gallery in the app's dialog; the preview's action is Choose this template |

### Public site

The public pages (home, features, pricing, blog) are built from `components/public/`, also shown in `/dev/ui`.

| Component | Use it for |
|-----------|-----------|
| `PublicSection` | One band of a page: 96px above and below (64px on phones), content in `PublicContainer`; `alt` for every other band, `bleed` for full width |
| `PublicContainer` | The public site's one column: up to 1200px with a 16px gutter |
| `SectionHead` | The top of a section: eyebrow, title (h2, or h1 when it heads the page) and an optional sentence |
| `DisplayTitle` | A big display title, h1 for the hero or h2 for a section; `eyebrow` draws the eyebrow inside the heading |
| `Eyebrow` | The small mono label above a title, in the accent |
| `Lede` | The paragraph under a hero or page title |
| `FaqList` | Questions that open to their answers; pages pass the same items to `FAQStructuredData` |
| `CtaBand` | A page's closing band: a title and one primary button |
| `Logo`, `LogoMark` | The mark and the name linking home; the mark alone |
| `LanguageMenu` | The language button and its menu: each live locale by its native name, a link to the page being read in that locale with its query string kept. Signed in, a choice is saved as the account's language before the page loads (the dashboard follows it). `variant`: `footer` (the name, opens up), `bar` (globe and code in the top bar, from 761px), `row` (the phone menu's last row). Draws nothing while one locale is live |
| `Marquee` | An endless row of cards under an edge mask (the job band, the templates band): `children(copy)` draws the items, called twice, the second copy hidden and `inert`; `duration` in seconds per loop, `paused` for the page's Pause button. It also pauses on hover and focus, and with reduced motion it scrolls by hand and shows each item once |
| `Segmented` | A single choice as a row of segments (a radiogroup; arrow keys move the choice): the pricing model, top-up amounts |
| `CostEstimate` | What a first month costs, on home and /pricing: model, CVs and import controls, a mono total, a credit meter and the lines. Pass `model` when the page has its own model control |

`components/public/constants.ts` holds the public layout values: `NARROW` and `WIDE` (the 760px breakpoint; the top bar's links alone move into its menu below 960px, where they and the language button stop fitting), `NAV_HEIGHT` (the navbar, for anything sticky below it), the sign-up and log-in links, and `focusRing` for custom links and summaries.

## Page patterns

| Pattern | Layout | Pages |
|---------|--------|-------|
| `CollectionLayout` | Header, toolbar, a grid of cards, a bulk bar while cards are selected | CVs, Templates, Jobs, Applications |
| `SidePanel` | A 400px panel on the left of a page (`SIDE_PANEL_WIDTH`). It opens from its own button on the page (Filters, Panel), never from an edge control, and while open an `EdgeToggle` tab on its right edge closes it. Docked beside the page while its container is wide enough (`dockedMinWidth`, a prop), floating over the page's left side when narrower, never below it. Closed, nothing is left at the page's edge | Workspace inspector, Jobs filters |
| `WorkspaceLayout` | The inspector in a `SidePanel` (docks from 880px of container width; open by default, the open or closed choice remembered in localStorage) and a canvas whose toolbar starts with a Panel button that opens and closes it (pressed while open); on phones the inspector stacks under the canvas, with no Panel button | CV workspace, template workspace |
| `DocumentLayout` | A sticky outline on the left (each section's entry count, and a dot with the count of Curri's pending suggestions) and one document column up to 820px | Profile |
| `FlowLayout` | One column up to 860px, steps top to bottom | New CV, New template |
| `DetailPanel` | A 640px panel on the right for one item, over the dimmed page: a 56px header (`CompanyTile`, the title, a muted line, Close), the item's actions in a row under it that stays in view, then its sections (`DetailSection`), which scroll. Close, Escape or a click on the dimmed page closes it; full width on phones | Job details, Application details |

Workspace and Document decide by their container's width, not the window's, so they still fit when the chat panel is open. Every side panel behaves the same way: docked when there is room, floating when tight, opened by its own toolbar button (pressed while open), closed by that button, its edge tab, its X or Escape. Floating, it takes focus when it opens, and focus goes back to its button when it closes. Every pattern works at phone width with a 16px gutter and no horizontal page scroll.

On phones the dashboard has a bottom nav (Jobs, CVs, Templates, Applications, Profile) and a round + above it that opens the create menu (New CV, New template). The + hides in workspaces, on the create pages, while the chat sheet is open and while a bulk bar shows (`useBulkBarPresence`).

## Interaction rules

- **Edit in place.** Text changes where it is shown, with `InlineEditable`. There is no Edit button and no edit dialog.
- **No forms in modals.** A form is a page (`FlowLayout`) or a panel, never a dialog.
- **Delete is confirmed inline.** The menu's Delete turns into "Delete this X? Delete / Keep" inside the menu, never a dialog.
- **Curri's suggestions are tracked changes.** Old text struck out, new text inserted, Accept and Undo: inside the line itself on the CV paper, and with `Suggestion` in the profile. A line with a pending change can't be edited until it is accepted or undone. A profile section holding suggestions says so on its heading, with a chip that jumps to the first one.
- **Every entity has Add to chat and the standard menu.** Jobs, CVs, templates, profile entries and application cards each show `AddToChatButton` and `EntityMenu`.
- **The chat is open in workspaces and closed on collections.** Its progress shows in the top bar while it is closed.
- **Nothing sits on or above the page in a workspace.** Notices about a CV or a template go first in the side panel (the template check note tops the template workspace's Design tab). The exception is a control that acts on one element of the page: the line toolbar and the photo toolbar.
- **Money is dollars and cents.** Show amounts like `$4.82`, in the mono font.
- **One primary button per screen.** Everything else is outlined, text or an icon button.
- **Empty states have one action.** The single next step, never a list of options.
- **Scroll areas have the slim scrollbar.** Give a scrolling element `thinScrollbarSx` (`components/jobs/JobsDialog.tsx`): a 10px pill thumb, no arrow buttons. The CV and template page frame gets the same rule from `StyleGenerator.generateScrollbarCSS`. Never set `scrollbar-width` or `scrollbar-color` outside the helper: Chromium then drops the `::-webkit-scrollbar` rules and draws its thick bar with arrows.

## Adding a page or a component

1. Pick the pattern that fits the page (collection, workspace, document or flow). A new pattern goes the same way as a new component (step 3).
2. Compose the page from the components above. Style with palette roles and `theme.tokens` only.
3. A new shared component goes in `components/ui/` (one file, typed props, a test in `components/ui/__tests__/`), and is added to `/dev/ui` and to the Components table in this file before any page uses it.
4. Run `npm run lint` and `npm test`, then check the page in two themes (one dark, one light) and at phone width.
