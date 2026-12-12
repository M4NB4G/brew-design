# Lime counts its own calcium — Tier A

Status: landed 2026-12-12 in run R1, batch R1-B1, on branch
claude/charming-babbage-cjrkgk, as "With pickling lime, the recommended lime
brings the residual alkalinity to the style's target, counting the calcium
the lime adds"; agreed 2026-12-12 ("agree to all"). Planned by the
session that reviewed the outside review of 2026-12-11; built in run R1,
batch R1-B1, first of its two items (docs/ROADMAP.md, Sessions).

## Why

An outside review (2026-12-11) found that with pickling lime chosen to raise
alkalinity, the Water tab's recommended salts miss the style's residual
alkalinity. The solver sizes the lime from the alkalinity the target needs,
worked out from the calcium before the lime, and then the lime adds calcium,
which lowers residual alkalinity by Kolbach's equation (RA = alkalinity −
Ca/1.4 − Mg/1.7, the app's own). Confirmed 2026-12-12 on the reviewed commit:
reverse-osmosis water (Ca 1, Mg 1, Na 1, SO₄ 0, Cl 1, alkalinity 5) to the
stout target (Ca 100, Mg 20, Na 50, SO₄ 75, Cl 100, alkalinity 173, RA 90),
5 gal, lime: 1.92 g of lime, predicted RA 50.8 against 90. With baking soda
the same water reaches 90.0, because baking soda adds no calcium.

## Sentences — what must be true afterwards

- **LC-S1** With pickling lime chosen to raise alkalinity, the recommended
  lime brings the predicted water's residual alkalinity to the style's
  target, counting the calcium the lime adds. For the water above: 2.69 g of
  lime, residual alkalinity 90, calcium 134, alkalinity 197.
- **LC-S2** With lime, calcium may finish above the style's calcium target;
  the predicted profile shows it as it is, with no new message.
- **LC-S3** The profile the Water tab predicts equals the profile worked out
  again from the recommended additions and acid.
- **LC-S4** With baking soda chosen, or no raising salt needed, every figure
  is as before. Every figure that changes is one that recommends lime (the
  mash's salts, the kettle's salts, the reference batches), and each change
  is listed in the commit with its value before and after.

## Decisions — agreed 2026-12-12 ("agree to all")

| id | Question | Decision | Rule |
|---|---|---|---|
| LC-Q1 (D1) | Lime cannot reach the residual alkalinity target without taking calcium above the style's calcium target. Which wins? | Residual alkalinity; calcium is shown as it is | Holding calcium at its target leaves the stout at RA 29.6 against 90, worse than today's 50.8 (working below). Alkalinity is what lime is chosen for; the calcium is its side effect, as sodium is baking soda's |
| M1 | Builder model | Opus 5.5, high effort | CLAUDE.md, Models (Tier A) |
| M2 | Inspector model | Opus 5.5, default effort, a fresh session | CLAUDE.md, Models |
| SP | Silent properties (durability, atomicity, idempotence, ordering, storage disabled, schema migration, multi-tab) | Ordering: the dose is right only if lime is the last step that adds calcium; it is today (the table-salt top-up after it adds sodium and chloride only). The scenario states it. Nothing is stored, so no format change and no migration | The solver's step order (its header comment) |

## Working for the pins (by hand, independent of the code)

Lime per g/gal: Ca 142.9 mg/L, alkalinity 357.5 mg/L as CaCO₃ (the engine's
salt table). Each g/gal raises RA by 357.5 − 142.9/1.4 = 357.5 − 102.07 =
255.43.

Stout water before the lime (the baking-soda run, same salts): Ca 56.9,
Mg 20.0, alkalinity 5. Alkalinity needed for RA 90 at that calcium:
90 + 56.9/1.4 + 20/1.7 = 90 + 40.64 + 11.76 = 142.40; RA before the lime
5 − 40.64 − 11.76 = −47.40; shortfall 90 − (−47.40) = 137.40.
Lime: 137.40 / 255.43 = 0.5379 g/gal × 5 gal = **2.69 g**.
After: Ca 56.9 + 142.9 × 0.5379 = **133.8**; alkalinity 5 + 357.5 × 0.5379
= **197.3**; RA 197.3 − 95.6 − 11.76 = **89.9** (90 within rounding).

Holding calcium at 100 instead (LC-Q1, the option not taken): headroom 43.1,
lime 43.1 / 142.9 = 0.3016 g/gal; alkalinity 5 + 107.8 = 112.8; RA
112.8 − 71.43 − 11.76 = 29.6.

## Scenarios — to be written first, must fail before

`packages/engine/test/water/lime-counts-its-calcium.test.js`: *lime brings
the residual alkalinity to the target, counting its own calcium* (the stout
water, LC-S1, the hand pins above with the working beside them); *calcium
may finish above its target with lime* (LC-S2); *the predicted profile equals
the profile worked out again from the additions* (LC-S3, with lime and with
baking soda); *baking soda is unchanged* (LC-S4, the stout water with baking
soda, its figures as recorded from the unchanged code).

## Notes for the builder

- The change is in `packages/engine/src/water/solver.js`, step 4, the
  pickling-lime branch: size the lime from the RA shortfall over the net RA
  each g/gal gives (alkalinity − Ca/1.4), and set the predicted alkalinity
  from the grams, as the baking-soda branch does, not from the target.
- Existing tests that pin a lime figure will move: the engine's
  `solver.test.js` (the hand-traced 0.4196 g case has no calcium in its
  traced RA; re-derive it by hand), `reference-batches/batches.json`, and
  `apps/recipe/test/kettle-salts-when-acid-aims.test.js` (lime in the kettle,
  0.1145 g at 6.0). Each moved figure is re-pinned by hand working, never by
  copying the new output, and listed in the commit (LC-S4).
- The same defect is in brew-water-chem's solver; that repository is fixed
  separately (outside this repository's rules), with this item's stout water
  as its shared case.
- Far end: the Water tab with the stout water, lime chosen, shows 2.7 g of
  lime and the predicted profile's RA 90.

## Builder's notes

Choices the sentences did not make, as claims for the inspector:

- **The change.** In the solver's step 4 lime branch the grams are the RA
  shortfall over the net RA per g/gal, 357.5 − 142.9/1.4 (both figures read
  from the engine's salt table, 1.4 Kolbach's, as `ra.js` has it), and the
  predicted alkalinity is added from the grams, as baking soda's is. The
  shortfall is the solver's existing `alkDelta`
  (target RA + Ca/1.4 + Mg/1.7 − alkalinity), which is the same quantity as
  target RA − RA now. The branch still runs only when that is above 5, as
  before. The header comment's step 4 says lime is sized by its net RA and
  must stay the last calcium step (SP).
- **No new number.** The change adds no literal: 1.4 is Kolbach's divisor,
  already in the solver and `ra.js`; 357.5 and 142.9 are read from the salt
  table, not written.
- **LC-S3 and LC-S4 held before**, by their nature: the old code set the
  alkalinity to the target's, which happened to equal the grams' own, so the
  solver's profile already matched the profile worked out from its
  additions; the new code adds alkalinity from the grams, and LC-S3 guards
  that. LC-S4 pins baking soda's figures, and lime chosen on hard water
  that needs acid (no lime), as recorded from the unchanged code. LC-S1 and
  LC-S2 failed before (1.92 g against 2.69 g; calcium 111.9 against 133.8).
- **LC-S1 also checks the profile the Water tab shows** (the one worked out
  from the recommended salts, as the tab does) and that lime is the last
  addition that carries calcium (SP).
- **LC-S2's "no new message"** is checked as the solver's reasons being the
  four they were; the app adds no line (no app file changed).
- **Figures that moved (LC-S4)**, each re-pinned by hand in its test:
  `solver.test.js`'s traced lime case 0.41958 g → 0.58725 g
  (150 / 255.4286; Ca 133.918, alkalinity 259.941, RA at its target), and
  `kettle-salts-when-acid-aims.test.js`'s lime in the kettle at 6.0,
  0.11446 g → 0.16020 g (the amber ale's shortfall 10.2296 over 255.4286,
  times the kettle's 4 gal of lime's worth, 7 − 0.75 × 4). No other test
  moved. `reference-batches/batches.json` did not move: its batches carry
  no lime (0.0 g each), and the parity test reads the profile from fixed
  additions, not the solver. The mash's lime recommendation moves for every
  water and style where lime is chosen and needed; no other test pins one.
- **A historical comment left as it is:** `selectors.js`'s KA FLAG cites
  the amber ale's kettle calcium before KA ("76.06 → 71.97") with the old
  lime; 71.97 (no lime in the kettle while the acid aims) is unchanged, and
  the 76.06 is a before-figure of that item. Not edited (Tier B file, not in
  this item).
- **SPEC.md rule 10** gains one sentence stating LC-S1 and LC-S2.
- **Far end** (2026-12-12, built app, Chromium): RO water, Stout / Imperial
  Stout, pickling lime, the built-in recipe. At the default target 5.4 the
  acid aims and no lime is recommended (AA-Q7, unchanged); the target was
  typed 5.8 so the mash reads at or below it and the raising salt follows
  the style. The Alkalinity Raise card shows "rec 2.7 g" of lime; the
  predicted profile Calcium 134 (tgt 100), Residual Alk +90 (tgt +90),
  Total Alkalinity 197 (tgt 173); no console messages.
