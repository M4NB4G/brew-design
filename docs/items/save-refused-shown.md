# A save the browser refuses is shown — Tier B

Status: landed 2026-12-12 in run R1, batch R1-B1, on branch
claude/charming-babbage-cjrkgk, as "When the browser refuses to save the recipe, the brewery's figures or My ingredients, a notice stays on screen with an Export button until the next save it keeps"; agreed 2026-12-12 ("agree to
all"). Planned by the session that reviewed the outside review of
2026-12-11; built in run R1, batch R1-B1, second of its two items
(docs/ROADMAP.md, Sessions).

## Why

The recipe saves to the browser on every change, and a save the browser
refuses (storage full, site data switched off, a private window that blocks
it) is ignored without a word: SPEC rule 13 says storage "falls back
silently". The brewer keeps working, closes the tab, and the work is gone
with nothing having said so (outside review, 2026-12-11). The brewery's
figures are the same: a refused save leaves them on screen until reload.
My ingredients already says when one is not kept (MI-S8).

## Sentences — what must be true afterwards

- **SR-S1** When the browser refuses to save the recipe, the brewery's
  figures or My ingredients, the page shows a notice that stays on screen:
  "Changes are not being saved in this browser. Export the recipe to keep a
  copy." with an Export button that downloads the recipe on screen as the
  header's Export does.
- **SR-S2** The notice stays while the latest of those saves was refused, and
  goes at the next one the browser keeps. *Replaced by SW-S2
  (`docs/items/save-warning-each-document.md`, 2026-12-12): it goes only
  when the latest save of the recipe and of the brewery were both kept.*
- **SR-S3** Opening the app is otherwise unchanged: a saved recipe that
  cannot be read, or storage that cannot be read, still opens a new recipe
  (rule 17). The page saves the recipe as it opens, so a browser that refuses
  writes shows the notice from the start; one that accepts writes shows none.
- **SR-S4** No figure, no saved document and no file format changes; the
  "Not now" on the brewery banner is not a save this notice reports.

## Decisions — agreed 2026-12-12 ("agree to all")

| id | Question | Decision | Rule |
|---|---|---|---|
| SR-Q1 (D2) | Should the page say when the browser refuses a save? | Yes: a notice that stays, with Export. SPEC rule 13's "falls back silently" becomes "says so" for saving; loading stays silent | Work lost unseen is worse than a notice |
| SR-Q2 (D3) | Which saves does it cover? | The recipe, the brewery's figures and My ingredients | Each can be lost the same way |
| M1 | Builder model | Opus 5.5, high effort | CLAUDE.md, Models (Tier B) |
| M2 | Inspector model | Opus 5.5, default effort, a fresh session | CLAUDE.md, Models |
| SP | Silent properties (durability, atomicity, idempotence, ordering, storage disabled, schema migration, multi-tab) | Storage disabled is the case itself. Atomicity: one browser save writes the whole document or nothing, so a refused save leaves the last kept copy as it was. Multi-tab: each tab reports its own saves only; a save kept in another tab does not clear this tab's notice. No format change, no migration | SR-S2, SR-S4 |

Numbers: none introduced.

## Scenarios — to be written first, must fail before

`apps/recipe/test/save-refused-shown.test.js`, with a storage whose writes
throw: *a refused recipe save shows the notice* (an edit, SR-S1); *the
notice's Export downloads the recipe on screen* (SR-S1); *a refused brewery
save shows the notice* (SR-S2's three kinds); *the next kept save clears it*
(writes allowed again, then an edit, SR-S2); *opening with a saved recipe
that cannot be read shows no notice, and opening with writes refused shows
it* (SR-S3); *the saved documents are
unchanged byte for byte* (SR-S4).

## Notes for the builder

- `savePersisted` (`apps/recipe/src/persistence.js`) returns nothing and
  swallows the error; return whether it was kept, as `saveBrewery` already
  does, and keep "never throws".
- `App.jsx` calls `savePersisted` in the autosave effect, `saveBrewery` in
  `changeBrewery`, `saveMyIngredient`, and through `clearBrewery`. One piece
  of state ("the latest save was refused") set from each result.
- The notice is a component under `components/` styled from
  `components/shared/styles.js` (SPEC 14); place it under the header, where
  the page error's line sits. Its Export calls the same handler as the
  header's Export.
- SPEC rule 13: the sentence ending "where storage falls back silently"
  gains that a refused save is shown (SR-S1, SR-S2), loading unchanged.
- Far end: in the built app, with site data blocked for the page (or a
  storage stub that throws), an edit shows the notice; allowing writes and
  editing again clears it.

## Builder's notes

Choices the sentences did not make, as claims for the inspector:

- **Where the notice sits.** Directly under the header, above the tab row
  and the stats bar, outside the switch to the References page, so it shows
  on every tab and on the References page alike. "Where the page error's
  line sits" was read as "under the header": the page error's own message
  sits below the tabs, inside the page.
- **How it looks and reads.** The design warning's look from
  `shared/styles.js` (`tokens.warning`: amber edge, warning text), not the
  brewery banner's grey notice, since work is at risk. `role="alert"`, so a
  screen reader announces it when it appears. Its Export is the header's
  own handler (`exportRecipe`), so the file, bytes and name, is the same.
- **One piece of state.** `saveRefused` in `App.jsx`, set from the result
  of each save the item names: the autosave (which also runs as the page
  opens, SR-S3), every brewery change (`changeBrewery`: a figure, "Use this
  recipe's figures", deleting one of My ingredients, a brewery file
  imported), "Forget my brewery figures", and saving one of My ingredients.
- **`clearBrewery` reports whether it was kept.** It now returns
  `{ brewery, kept }` in place of the brewery alone; App is its only caller
  that reads the return, and no test reads it. `savePersisted` returns
  `true`/`false` and still never throws.
- **What counts as the browser refusing.** A write that throws, and storage
  that cannot be reached at all (`window.localStorage` itself throws): the
  page then opens a new recipe and shows the notice from the start. Saving
  one of My ingredients over a stored brewery that cannot be read is refused
  by the app, not the browser (no write is tried, MI-S8): the notice is left
  as it was; its own line still says it could not be kept.
- **Writes not reported**, being best-effort and not a save of the recipe,
  the brewery or My ingredients: the banner's "Not now" (SR-S4), the
  unreadable copy kept aside at load, the brewery's save-back after an
  upgrade at load, and Reset's removal of the saved recipe (the autosave
  that follows it reports).
- **Scenarios.** The item's six, with SR-S4's split in two: *the saved
  documents are unchanged byte for byte* and *a refused "Not now" on the
  brewery banner shows no notice* — seven in all. Storage is a stand-in
  whose `setItem` and `removeItem` throw while refusing, reads going on.
- **Lint.** The test names jsdom's globals in a `/* global */` comment
  rather than joining `eslint.config.js`'s list, to stay inside the item's
  files.
- **`npm run e2e` here** needs `BREW_CHROMIUM` set to the pre-installed
  headless shell (`/opt/pw-browsers/chromium_headless_shell-1243/...`):
  the repository's Playwright 1.56.1 looks for build 1194. An environment
  matter, not a code one; 23/23 with it set.
- Numbers introduced: none.
- **Proof.** Recorded failure: 7 of 7 scenarios failed against the
  unchanged code (no notice was ever shown). After the change: 7/7; `npm
  test` engine 265 + 2 expected fail (267), app 447/447; build, lint and
  e2e (23/23) pass. Far end, on the built app in Chromium: a refused edit
  shows the notice, its Export gives the header's file byte for byte, a
  kept save clears it, a browser with site data blocked opens with it, one
  keeping writes opens without it; axe finds nothing in the notice.
- **Inspection.** PASS on the first round (Opus 5.5, 2026-12-12); no FAIL
  rounds.
