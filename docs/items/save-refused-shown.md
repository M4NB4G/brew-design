# A save the browser refuses is shown — Tier B

Status: agreed 2026-12-12 ("agree to all"), not started. Planned by the
session that reviewed the outside review of 2026-12-11; built in run R1,
batch R1-B1, second of its two items (docs/ROADMAP.md, Sessions).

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
  goes at the next one the browser keeps.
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

(Filled in at commit.)
