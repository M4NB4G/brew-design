// lime-counts-its-calcium.test.js
// Scenarios for run R1, batch R1-B1, item 1, "Lime counts its own calcium"
// (docs/items/lime-counts-its-calcium.md, LC-S1 to LC-S4, LC-Q1, SP).
//
// The stout water of the outside review (2026-12-11): reverse-osmosis water
// (Ca 1, Mg 1, Na 1, SO4 0, Cl 1, alkalinity 5) to the stout target (Ca 100,
// Mg 20, Na 50, SO4 75, Cl 100, alkalinity 173, RA 90), 5 gal. Before the
// change, with pickling lime: 1.92 g of lime and a predicted RA of 50.8
// against 90, the lime sized as if it added no calcium.
//
// Ordering (SP): the lime's dose is right only if lime is the last step that
// adds calcium. It is: the table-salt top-up after it adds sodium and
// chloride only, and with this water it adds nothing (chloride is at 100).

import { describe, it, expect } from 'vitest';
import { solveAdditions, predictFinalProfile, saltTotals } from '../../src/water/solver.js';
import { residualAlkalinity } from '../../src/water/ra.js';

const STOUT_WATER = { Ca: 1, Mg: 1, Na: 1, SO4: 0, Cl: 1, Alkalinity: 5 };
const STOUT_TARGET = { Ca: 100, Mg: 20, Na: 50, SO4: 75, Cl: 100, Alk: 173, RA: 90 };
const GAL = 5;

const solve = (raiseAlkSource, source = STOUT_WATER) =>
  solveAdditions({ source, target: STOUT_TARGET, volumeGallons: GAL, raiseAlkSource });
const ra = (ions) => residualAlkalinity(ions.Alk, ions.Ca, ions.Mg);
const lime = (r) => r.additions.filter((a) => a.salt === 'pickling_lime');

// Worked by hand, independent of the code (the item file's working, kept to
// full precision). Lime per g/gal: Ca 142.9 mg/L, alkalinity 357.5 mg/L as
// CaCO3 (the engine's salt table, Palmer-Kaminski App. C).
//
// The water before the lime (the same salts as with baking soda):
//   calcium chloride, two passes, takes chloride from 1 to 100: 99/127.4 g/gal,
//   adding Ca 72 x 99/127.4 = 55.9498 -> Ca 1 + 55.9498 = 56.9498;
//   Epsom takes Mg from 1 to 20 -> Mg 20; no gypsum (SO4 75.27 already);
//   alkalinity 5.
// RA before the lime: 5 - 56.9498/1.4 - 20/1.7 = 5 - 40.6784 - 11.7647 = -47.4431
// Shortfall to RA 90: 90 - (-47.4431) = 137.4431
// Net RA per g/gal of lime: 357.5 - 142.9/1.4 = 357.5 - 102.0714 = 255.4286
// Lime: 137.4431 / 255.4286 = 0.538088 g/gal x 5 gal = 2.69044 g
// After: Ca 56.9498 + 142.9 x 0.538088 = 56.9498 + 76.8928 = 133.8426
//        alkalinity 5 + 357.5 x 0.538088 = 5 + 192.3665 = 197.3665
//        RA 197.3665 - 133.8426/1.4 - 11.7647 = 197.3665 - 95.6018 - 11.7647 = 90.0000
const HAND = { limeG: 2.69044, ca: 133.8426, alk: 197.3665, ra: 90.0 };

describe('lime counts its own calcium (R1-B1 item 1)', () => {
  it('LC-S1: lime brings the residual alkalinity to the target, counting its own calcium', () => {
    const r = solve('pickling_lime');
    const added = lime(r);
    expect(added).toHaveLength(1);
    // 2.69 g of lime (1.92 g before), hand pin above.
    expect(added[0].grams).toBeCloseTo(HAND.limeG, 4);
    // The predicted water: RA 90 (50.8 before), Ca 134, alkalinity 197.
    expect(ra(r.finalIons)).toBeCloseTo(HAND.ra, 4);
    expect(r.finalIons.Ca).toBeCloseTo(HAND.ca, 3);
    expect(r.finalIons.Alk).toBeCloseTo(HAND.alk, 3);
    // The Water tab's predicted profile is the one worked out from the
    // recommended salts: it reads the same.
    const tab = predictFinalProfile({ source: STOUT_WATER, additions: saltTotals(r.additions), acids: r.acids, volumeGallons: GAL });
    expect(ra(tab)).toBeCloseTo(HAND.ra, 4);
    expect(tab.Ca).toBeCloseTo(HAND.ca, 3);
    expect(tab.Alk).toBeCloseTo(HAND.alk, 3);
    // Lime is the last step that adds calcium (SP): nothing after it.
    const last = r.additions.length - 1;
    const limeAt = r.additions.findIndex((a) => a.salt === 'pickling_lime');
    expect(r.additions.slice(limeAt + 1).every((a) => !a.adds.Ca)).toBe(true);
    expect(limeAt).toBe(last);
  });

  it('LC-S2: calcium may finish above its target with lime', () => {
    const r = solve('pickling_lime');
    // Calcium 134 against the style's 100 (LC-Q1: residual alkalinity wins),
    // shown as it is.
    expect(r.finalIons.Ca).toBeGreaterThan(STOUT_TARGET.Ca);
    expect(r.finalIons.Ca).toBeCloseTo(HAND.ca, 3);
    // No new message: the lime's reason is the one it had before.
    expect(lime(r)[0].reason).toBe('Raise alkalinity (also adds Ca²⁺)');
    expect(r.additions.map((a) => a.reason)).toEqual([
      'Hit Cl⁻ target (first pass); provides Ca²⁺',
      'Hit Mg²⁺ target',
      'Hit Cl⁻ target (second pass — remaining Ca headroom after SO₄)',
      'Raise alkalinity (also adds Ca²⁺)',
    ]);
  });

  it('LC-S3: the predicted profile equals the profile worked out again from the additions', () => {
    for (const raise of ['pickling_lime', 'baking_soda']) {
      const r = solve(raise);
      const again = predictFinalProfile({
        source: STOUT_WATER,
        additions: saltTotals(r.additions),
        acids: r.acids,
        volumeGallons: GAL,
      });
      for (const ion of ['Ca', 'Mg', 'Na', 'SO4', 'Cl', 'Alk']) {
        expect(again[ion], `${raise} ${ion}`).toBeCloseTo(r.finalIons[ion], 9);
      }
    }
  });

  it('LC-S4: baking soda is unchanged, and so is lime chosen where no raising salt is needed', () => {
    // Recorded from the unchanged code (2026-12-12): the stout water with
    // baking soda.
    const soda = solve('baking_soda');
    expect(saltTotals(soda.additions)).toEqual({
      calcium_chloride: expect.closeTo(3.8854003139717426, 12),
      epsom: expect.closeTo(3.6538461538461537, 12),
      baking_soda: expect.closeTo(4.371452508311872, 12),
    });
    expect(soda.acids).toEqual({});
    expect(soda.finalIons).toEqual({
      Ca: expect.closeTo(56.94976452119309, 12),
      Mg: expect.closeTo(20, 12),
      Na: expect.closeTo(64.21120327018967, 12),
      SO4: expect.closeTo(75.26923076923076, 12),
      Cl: expect.closeTo(100, 12),
      Alk: expect.closeTo(142.44310911177652, 12),
    });

    // Recorded from the unchanged code (2026-12-12): hard water (Ca 80, Mg 12,
    // Na 30, SO4 60, Cl 50, alkalinity 300) to the stout target with lime
    // chosen: acid, no lime.
    const hard = solve('pickling_lime', { Ca: 80, Mg: 12, Na: 30, SO4: 60, Cl: 50, Alkalinity: 300 });
    expect(lime(hard)).toHaveLength(0);
    expect(saltTotals(hard.additions)).toEqual({
      calcium_chloride: expect.closeTo(0.9542721996080206, 12),
      magnesium_chloride: expect.closeTo(1.2698412698412698, 12),
      gypsum: expect.closeTo(0.508819538670285, 12),
    });
    expect(hard.acids.lactic_88).toBeCloseTo(4.060948818317408, 12);
    expect(hard.finalIons).toEqual({
      Ca: expect.closeTo(100, 12),
      Mg: expect.closeTo(20, 12),
      Na: expect.closeTo(30, 12),
      SO4: expect.closeTo(75, 12),
      Cl: expect.closeTo(97.70533183648855, 12),
      Alk: expect.closeTo(173.19327731092437, 12),
    });
  });
});
