# The save warning stays until the recipe and the brewery are both kept — Tier B

Status: landed 2026-12-12 in run R2, batch R2-B1, on branch
claude/charming-babbage-cjrkgk, as "The save warning stays until the latest
save of the recipe and of the brewery were both kept"; agreed 2026-12-12,
built the same day. Raised by the batch reviewer of run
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

Choices the sentences did not make, as claims for the inspector:

- **Two records, one notice.** `App.jsx` holds `recipeSaveRefused` and
  `brewerySaveRefused` in place of the one `saveRefused`; the notice shows
  while either is on (`saveRefused` is now their "or", read only where the
  notice is drawn). The recipe autosave sets the recipe's record; every
  brewery save sets the brewery's: `changeBrewery` (a figure, "Use this
  recipe's figures", deleting one of My ingredients, a brewery file
  imported), "Forget my brewery figures", and saving one of My ingredients.
  A save sets only its own document's record, from its own result.
  `persistence.js` is unchanged.
- **Unchanged paths.** Saving one of My ingredients over a stored brewery
  that cannot be read still returns before any write and leaves both records
  as they were. "Not now", the unreadable copy kept aside, the brewery's
  save-back at load and Reset's removal still set neither (SR-S4). Storage
  that cannot be reached: the autosave at open is refused, so the recipe's
  record is on from the start, as before (SR-S3).
- **Two of the seven existing scenarios amended.** The item's scenario note
  says the existing seven still pass; two of them asserted SR-S2's "the
  latest save decides", which SW-S2 replaces, and no build of SW-S2 can pass
  them as written. Each assertion was changed to SW-S2 and nothing else:
  *the next kept save clears it* — after a refused brewery save, a kept
  recipe save now leaves the warning (was: clears it), and a kept brewery
  save is added after it, which clears it; *the saved documents are
  unchanged byte for byte* — after the recipe is kept again, the warning is
  now expected to stay (was: gone), the brewery's latest save having been
  refused; its byte-for-byte checks are as they were. Both amended
  assertions fail against the unchanged `App.jsx` (run). Read as SW-S2
  overriding the scenario note, not as a re-opened decision.
- **Per-document refusal in the test's storage.** The stand-in gains
  `refusingKeys`: writes (setItem, removeItem) to a listed key throw, the
  rest are kept; `refusing` still refuses every write. The three scenarios
  are added to `apps/recipe/test/save-refused-shown.test.js` as their own
  `describe` named after this item, reusing its helpers.
- **SPEC rule 13.** "it goes at the next of those saves the browser keeps"
  became: the page stores two documents, the recipe and the brewery (its
  figures and My ingredients); the notice shows while the latest save of
  either was refused, and goes only when the latest save of the recipe and
  of the brewery were both kept; a kept save of one does not clear it while
  the other's latest save was refused.
- **Other documents.** `docs/items/save-refused-shown.md`: SR-S2 now
  misled, so it carries a line saying SW-S2 replaces it (its status and
  builder's notes are left as the record of R1). `docs/TEST_COVERAGE.md`:
  the new row, and the R1 row's two clauses that described the amended
  assertions brought in line. The notice component's own comment ("while
  the latest save of the recipe, the brewery's figures or My ingredients
  was refused") still reads true under SW-S1 and is left as it was.
- Numbers introduced: none (75, 70 and 80 min in the scenarios are figures
  the brewer types).
- **Proof.** Recorded failure: the three new scenarios failed against the
  unchanged code, each at a warning expected still shown after the other
  document's kept save (`expected false to be true`). After the change:
  10/10 in the file; `npm test` engine 265 + 2 expected fail (267), app
  450/450; build and lint pass; e2e 23/23 with `BREW_CHROMIUM` set to the
  pre-installed headless shell. Far end, the built app in Chromium with the
  browser refusing one document's writes: the recipe refused, an edit shows
  the warning; a brewery figure kept, still shown; "Forget my brewery
  figures" kept (the brewery document removed), still shown; the recipe
  kept again, gone. The brewery refused, a figure change shows it; a recipe
  edit kept, still shown; the brewery kept, gone.
- **Inspection.** PASS on the first round (Opus 5.5, 2026-12-12); no FAIL
  rounds. The inspector confirmed the reading of the two amended scenarios
  (SW-S2 replacing SR-S2's "the latest save decides").
  Batch review (R2-B1) confirmed two findings in the test file, fixed in
  "A refused save of My ingredients keeps the warning after a kept recipe
  save" (Tier D, advisor confirmed): no scenario could tell which record a
  refused My ingredients save sets (a new scenario, shown to fail on both of
  the reviewer's mutations), and the header comment still gave SR-S2's
  wording (now SW-S2's).
