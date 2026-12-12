# The save warning stays until the recipe and the brewery are both kept — Tier B

Status: agreed 2026-12-12, not started. Raised by the batch reviewer of run
R1 (R1-Q1) and decided by the owner on 2026-12-12 ("follow your
recommendation on saving"). Built in run R2, batch R2-B1, its only item
(docs/ROADMAP.md, Sessions).

## Why

The page stores two documents: the recipe, and the brewery (its figures
and My ingredients, which are saved together). The warning from
"A save the browser refuses is shown" (`docs/items/save-refused-shown.md`,
SR-S2) follows the latest save of either. So a kept brewery save clears it
while the recipe's own last save was refused. For example, storage is full,
a recipe edit is refused and the warning shows. The brewer then presses
"Forget my brewery figures", which removes the brewery document and needs
no space, so it is kept and the warning goes. The recipe on screen is still
not stored, and closing the tab loses it without a word. That is the case
SR-Q1 was meant to prevent.

## Sentences — what must be true afterwards

- **SW-S1** The warning shows while the latest save of the recipe was
  refused, or while the latest save of the brewery (its figures or My
  ingredients) was refused.
- **SW-S2** A kept save of one of the two does not clear the warning while
  the other's latest save was refused. The warning goes only when the latest
  save of each was kept.
- **SW-S3** Everything else in SR-S1, SR-S3 and SR-S4 is unchanged: the
  wording, the Export button, the warning from the start when the browser
  refuses writes, none when it keeps them, the saves not reported ("Not now",
  the brewery's save-back at load, Reset's removal), and no figure, saved
  document or file format changes.

## Decisions — agreed 2026-12-12

| id | Question | Decision | Rule |
|---|---|---|---|
| SW-Q1 (R1-Q1) | Should a kept save of the brewery's figures or My ingredients clear the warning while the recipe's own last save was refused? | No: the warning stays until the latest save of each is kept | Work lost unseen is worse than a warning (SR-Q1) |
| M1 | Builder model | Opus 5.5, high effort | CLAUDE.md, Models (Tier B) |
| M2 | Inspector model | Opus 5.5, default effort, a fresh session | CLAUDE.md, Models |
| SP | Silent properties (durability, atomicity, idempotence, ordering, storage disabled, schema migration, multi-tab) | Ordering is the case itself: the order of a recipe save and a brewery save no longer decides the warning. Storage disabled: both saves are refused, so the warning shows, as before. Multi-tab: each tab reports its own saves only; a brewery document reloaded from another tab changes neither record. Atomicity, durability, migration: unchanged, no format change | SW-S2, SR-S4 |

Numbers: none introduced.

## Scenarios — to be written first, must fail before

Added to `apps/recipe/test/save-refused-shown.test.js` (or a new file named
after this item), with a storage whose writes can be refused per document:
*a refused recipe save is not cleared by a kept brewery save* (Forget with
nothing in My ingredients, and a brewery figure change; SW-S2); *a refused
brewery save is not cleared by a kept recipe save* (SW-S2); *the warning
goes once both latest saves are kept* (SW-S1, SW-S2). The existing seven
scenarios still pass (SW-S3).

## Notes for the builder

- `apps/recipe/src/App.jsx` holds one on/off state, set by the recipe
  autosave, `changeBrewery`, `onForgetBrewery` and `saveMyIngredient`. Make
  it two (recipe refused, brewery refused); the warning shows when either is
  on. `persistence.js` should need no change.
- Saving one of My ingredients over a brewery document that cannot be read
  returns early today and leaves the warning as it was; keep that.
- SPEC rule 13's sentence on a refused save gains that the warning goes
  only when the latest save of the recipe and of the brewery were both kept.
- Update the item file `docs/items/save-refused-shown.md` only if a
  sentence there now misleads; SW-S2 replaces SR-S2's "goes at the next one
  the browser keeps".
- Far end: in the built app with a storage that refuses the recipe's writes
  only, an edit shows the warning; "Forget my brewery figures" leaves it on.

## Builder's notes

(to be filled in by the builder)
