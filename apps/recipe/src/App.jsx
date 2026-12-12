// App.jsx
// Owns the single canonical recipe-state object plus the display settings
// (mode, Pro-mode gravity, volume and malt weight units, temperature unit)
// and the active tab (Recipe · Water · Options;
// not persisted). The Water tab's entries are the recipe's own (`recipe.water`,
// water-state.js), saved and reset with it (Water saved with the recipe). Derives all stats once via computeRecipe and passes plain props
// down to cleanly separated section components. No brewing math and no unit
// conversion live here — those are in selectors.js and display.js
// respectively.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  defaultRecipeState,
  DEFAULT_DISPLAY,
  hasBreweryFigures,
  breweryBannerShown,
  bannerDismissalAfter,
  breweryFiguresFromRecipe,
  newRecipe,
  switchMode,
  withMaltWeights,
  solveUndoable,
} from './state.js';
import { computeRecipe, computeWater, solveTargetOG, computeCost } from './selectors.js';
import { mashWaterChanged, grainBillChanged, MASH_PH_MALT_FIELDS } from './water-state.js';
import { emptyFields, emptyFieldsLine } from './empty-fields.js';
import {
  loadStartingState,
  savePersisted,
  clearPersisted,
  exportRecipeDocument,
  recipeFileName,
  importRecipeFile,
  loadBrewery,
  readStoredBrewery,
  loadBannerDismissed,
  saveBannerDismissed,
  exportBreweryDocument,
  breweryFileName,
  importBreweryFile,
  saveBrewery,
  clearBrewery,
  breweryImportQuestion,
  savedCount,
  BREWERY_KEY,
} from './persistence.js';
import { saveOffer, withMyIngredient, withoutMyIngredient } from './ingredient-search.js';
import Header from './components/Header.jsx';
import TabBar from './components/TabBar.jsx';
import IdentitySection, { NotesSection } from './components/IdentitySection.jsx';
import StatsBar from './components/StatsBar.jsx';
import EmptyFieldsLine from './components/EmptyFieldsLine.jsx';
import GristTable from './components/GristTable.jsx';
import VolumesSection from './components/VolumesSection.jsx';
import HopsSection from './components/HopsSection.jsx';
import YeastCard from './components/YeastCard.jsx';
import YeastSection from './components/YeastSection.jsx';
import CostCard from './components/CostCard.jsx';
import OptionsSection from './components/OptionsSection.jsx';
import WaterTab from './components/water/WaterTab.jsx';
import BreweryBanner from './components/BreweryBanner.jsx';
import RecipeSheet from './components/RecipeSheet.jsx';
import Footer from './components/Footer.jsx';
import ReferencesPage from './components/ReferencesPage.jsx';
import PageError from './components/PageError.jsx';
import SaveRefusedNotice from './components/SaveRefusedNotice.jsx';
import { MyIngredientsContext } from './components/IngredientSearch.jsx';
import { colors } from './components/shared/styles.js';

// window.localStorage itself can throw when storage is blocked; treat that as
// no storage. persistence.js handles a null storage as a no-op.
function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// The saved recipe; with none, a new recipe from the brewery's figures.
function loadInitialState() {
  return loadStartingState(browserStorage());
}

export default function App() {
  // Loaded once (lazy initializer); the three states below seed from it.
  const [initial] = useState(loadInitialState);
  const [recipe, setRecipe] = useState(initial.recipe);
  const [mode, setMode] = useState(initial.mode); // 'home' | 'pro'
  const [proGravityUnit, setProGravityUnit] = useState(initial.proGravityUnit); // Pro: 'plato' | 'sg'
  const [temperatureUnit, setTemperatureUnit] = useState(initial.temperatureUnit); // 'F' | 'C'
  const [proVolumeUnit, setProVolumeUnit] = useState(initial.proVolumeUnit); // Pro: 'bbl' | 'gal'
  const [proMaltUnit, setProMaltUnit] = useState(initial.proMaltUnit); // Pro: 'lb' | 'sack'
  const [tab, setTab] = useState('recipe'); // 'recipe' | 'water' | 'options'; every load opens on Recipe
  // The References page (references-page.md, RF-S1): opened from the footer,
  // left by its Back; not saved, every load opens on the app.
  const [referencesOpen, setReferencesOpen] = useState(false);
  const openReferences = (open) => {
    setReferencesOpen(open);
    window.scrollTo(0, 0);
  };
  const [fileMessage, setFileMessage] = useState(''); // an import refusal, shown under the header controls
  // The brewery's figures (Options tab, My brewery): kept apart from the
  // recipe, and read only when a new recipe is made.
  const [brewery, setBrewery] = useState(() => loadBrewery(browserStorage()));
  // The printed sheet reads the brewery's figures (Pro unit choices, K): a
  // change saved in another tab of this browser is read here too.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === BREWERY_KEY || e.key === null) setBrewery(loadBrewery(browserStorage()));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  // The Water tab's entries are the recipe's (saved by the autosave below),
  // changed only through water-state.js's steps; its open screen is not saved.
  const water = recipe.water;
  const setWater = (step) => setRecipe((r) => ({ ...r, water: step(r.water) }));
  const [waterScreen, setWaterScreen] = useState('water'); // 'water' | 'style' | 'salts' | 'notes'

  const derived = useMemo(() => computeRecipe(recipe), [recipe]);
  // The empty number boxes, named under the stats bar (null when none).
  const emptyLine = useMemo(() => emptyFieldsLine(emptyFields(recipe, derived)), [recipe, derived]);
  // The water figures read the recipe's grain, mash water and pre-boil volume.
  const waterFigures = useMemo(() => computeWater(recipe.water, recipe), [recipe]);
  // The Cost card's figures (cost of a batch): read by no other figure.
  const cost = useMemo(() => computeCost(recipe), [recipe]);

  // A save the browser refuses is shown (SR-S1; SW-S1, SW-S2): one record per
  // stored document, whether the latest save of the recipe was refused, and
  // whether the latest save of the brewery (its figures or My ingredients)
  // was. The notice shows while either is; a kept save of one leaves the
  // other's as it was. Each save sets its own document's record from its
  // result; "Not now" sets neither (SR-S4).
  const [recipeSaveRefused, setRecipeSaveRefused] = useState(false);
  const [brewerySaveRefused, setBrewerySaveRefused] = useState(false);
  const saveRefused = recipeSaveRefused || brewerySaveRefused;

  // Autosave on every change (scope table P6: synchronous, no debounce); it
  // runs as the page opens too, so a browser refusing writes shows it at once (SR-S3).
  useEffect(() => {
    const kept = savePersisted(browserStorage(), { recipe, mode, proGravityUnit, temperatureUnit, proVolumeUnit, proMaltUnit });
    setRecipeSaveRefused(!kept);
  }, [recipe, mode, proGravityUnit, temperatureUnit, proVolumeUnit, proMaltUnit]);

  // A refusal message lasts until the next action: an edit, or a header action below.
  useEffect(() => {
    setFileMessage('');
  }, [recipe, mode, proGravityUnit, temperatureUnit, proVolumeUnit, proMaltUnit]);

  // Export (recipe file S1, S2, S7): the saved document, handed to the browser
  // as a download named from the recipe name and today's date. Reads only.
  const exportRecipe = () => {
    setFileMessage('');
    const blob = new Blob([exportRecipeDocument({ recipe, mode, proGravityUnit, temperatureUnit, proVolumeUnit, proMaltUnit })], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = recipeFileName(recipe.name, new Date());
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url));
  };

  // Import (S3–S6): read the chosen file; a refusal is shown and nothing
  // changes; a readable file is confirmed, then replaces recipe and display
  // settings, and the autosave above makes it the working copy.
  const importRecipe = async (file) => {
    setFileMessage('');
    let text;
    try {
      text = await file.text();
    } catch {
      text = ''; // an unreadable file is refused like any other non-recipe
    }
    const result = importRecipeFile(text, { recipe: defaultRecipeState(), ...DEFAULT_DISPLAY }, () =>
      window.confirm(
        `Replace the recipe and settings on screen with the recipe in "${file.name}"? The saved copy will be replaced.`,
      ),
    );
    if (result.outcome === 'refused') setFileMessage(result.message);
    if (result.outcome !== 'replaced') return;
    setRecipe(result.state.recipe);
    setMode(result.state.mode);
    setProGravityUnit(result.state.proGravityUnit);
    setTemperatureUnit(result.state.temperatureUnit);
    setProVolumeUnit(result.state.proVolumeUnit);
    setProMaltUnit(result.state.proMaltUnit);
  };

  // Reset to defaults (P9): confirm, remove the saved copy, start a new
  // recipe from the brewery's figures where they are set; the confirm names
  // them once any are (brewery defaults K4).
  const resetToDefaults = () => {
    setFileMessage('');
    const to = hasBreweryFigures(brewery) ? "your brewery's figures" : 'defaults';
    if (!window.confirm(`Reset the recipe and settings to ${to}? The saved copy will be removed.`)) return;
    clearPersisted(browserStorage());
    const fresh = newRecipe(brewery);
    setRecipe(fresh.recipe);
    setMode(fresh.mode);
    setProGravityUnit(fresh.proGravityUnit);
    setTemperatureUnit(fresh.temperatureUnit);
    setProVolumeUnit(fresh.proVolumeUnit);
    setProMaltUnit(fresh.proMaltUnit);
  };

  // The brewery's figures: each change is saved at once, and never touches
  // the recipe on screen or its saved copy (S4). Each change starts from the
  // stored brewery, read again (the copy on screen where none can be read),
  // so a change made in another tab — a figure or one of My ingredients — is
  // kept (My ingredients, K').
  // "Not now" on the My brewery banner (S4b item 4): kept in this browser.
  const [bannerDismissed, setBannerDismissed] = useState(() => loadBannerDismissed(browserStorage()));
  const dismissBanner = (dismissed) => {
    setBannerDismissed(dismissed);
    saveBannerDismissed(browserStorage(), dismissed);
  };
  // Ingredients storage did not keep are not offered (MI-S8): the list on
  // screen changes only with a kept write. Returns whether it was kept.
  const changeBrewery = (next) => {
    const dismissed = bannerDismissalAfter(next, bannerDismissed);
    if (dismissed !== bannerDismissed) dismissBanner(dismissed);
    const kept = saveBrewery(browserStorage(), next);
    setBrewerySaveRefused(!kept);
    setBrewery(kept ? next : { ...next, ingredients: brewery.ingredients });
    return kept;
  };
  const updateBrewery = (step) => changeBrewery(step(loadBrewery(browserStorage(), brewery)));
  const setBreweryFigure = (key, value) => updateBrewery((b) => ({ ...b, [key]: value }));
  const setBreweryTemp = (kind, tempF) =>
    updateBrewery((b) => ({ ...b, measurementTempF: { ...b.measurementTempF, [kind]: tempF } }));
  const setBreweryWater = (key, value) => updateBrewery((b) => ({ ...b, water: { ...b.water, [key]: value } }));
  // "Use this recipe's figures" rewrites the figures and keeps My ingredients.
  const useRecipeFigures = () =>
    updateBrewery((b) => ({
      ...breweryFiguresFromRecipe(recipe, mode, proGravityUnit, temperatureUnit, proVolumeUnit, proMaltUnit),
      ingredients: b.ingredients,
    }));
  // Forget clears the figures and keeps My ingredients (MI-Q14).
  const forgetBrewery = () => {
    if (
      !window.confirm(
        "Forget your brewery's figures? A new recipe will start from the built-in figures; the recipe on screen is unchanged. My ingredients are kept.",
      )
    )
      return;
    const cleared = clearBrewery(browserStorage(), brewery);
    setBrewerySaveRefused(!cleared.kept);
    setBrewery(cleared.brewery);
  };

  // My ingredients (MI-S2, MI-S4, MI-S5', MI-S8, YS-S2): saving a malt, hop or strain from
  // its name box asks first when it replaces one of the brewer's own, then
  // keeps it with the stored brewery, read again first; the recipe is not
  // touched. With storage off, or a stored brewery that cannot be read, it is
  // not kept and says so; what was not kept, the boxes do not offer. Returns
  // what the name box says, or null when nothing was saved.
  const saveMyIngredient = (field, row) => {
    const offer = saveOffer(field, row, brewery.ingredients);
    if (!offer?.entry) return null;
    const { name } = offer.entry;
    if (offer.replaces && !window.confirm(`Replace "${name}" in My ingredients with these figures? No recipe changes.`)) return null;
    const storage = browserStorage();
    const stored = readStoredBrewery(storage);
    if (stored.status === 'unreadable') {
      return { kept: false, message: `${name} could not be kept: the brewery saved in this browser could not be read, so it is not in My ingredients.` };
    }
    const base = stored.brewery ?? brewery;
    const next = { ...base, ingredients: withMyIngredient(base.ingredients, field, offer.entry) };
    if (stored.status === 'unavailable' || !saveBrewery(storage, next)) {
      setBrewerySaveRefused(true);
      return { kept: false, message: `${name} could not be kept: this browser is not keeping this site's data, so it is not in My ingredients.` };
    }
    setBrewerySaveRefused(false);
    setBrewery(next);
    return { kept: true, message: `Saved to My ingredients.` };
  };
  const deleteMyIngredient = (list, name) =>
    updateBrewery((b) => ({ ...b, ingredients: withoutMyIngredient(b.ingredients, list, name) }));

  // The brewery file (S4b item 5): Export hands the browser the brewery's
  // document; Import asks first, then replaces the brewery's figures through
  // the usual brewery change (saved at once) and never the recipe. A refusal
  // is shown on Options until the next brewery-file action.
  const [breweryFileMessage, setBreweryFileMessage] = useState('');
  const exportBrewery = () => {
    setBreweryFileMessage('');
    const blob = new Blob([exportBreweryDocument(brewery)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = breweryFileName(new Date());
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url));
  };
  const importBrewery = async (file) => {
    setBreweryFileMessage('');
    let text;
    try {
      text = await file.text();
    } catch {
      text = ''; // an unreadable file is refused like any other
    }
    // The one question names how many of My ingredients go (MI-Q13).
    const result = importBreweryFile(text, (incoming) =>
      window.confirm(breweryImportQuestion(file.name, loadBrewery(browserStorage(), brewery), incoming)),
    );
    if (result.outcome === 'refused') setBreweryFileMessage(result.message);
    if (result.outcome !== 'replaced') return;
    const n = savedCount(result.brewery);
    if (!changeBrewery(result.brewery) && n > 0) {
      setBreweryFileMessage(`The file's ${n} saved ingredient${n === 1 ? '' : 's'} could not be kept: this browser is not keeping this site's data, so they are not in My ingredients.`);
    }
  };

  // The Pro/Home switch (S6e, PD-S1, PD-S2): asks whether to scale the recipe
  // to that side's batch; the scale and the switch are one step, one autosave.
  const changeMode = (next) => {
    const out = switchMode({ recipe, mode, proVolumeUnit }, next, brewery, (question) => window.confirm(question));
    setRecipe(out.recipe);
    setMode(out.mode);
  };

  // Design to a target OG (IS-S3, IS-S6): Solve writes every malt's weight in
  // one step (one autosave) and keeps the weights from before; "Undo solve"
  // puts them back, offered until the next edit. Neither is saved.
  const [solved, setSolved] = useState(null); // { before, after, target, unit }
  const solve = (targetOG, shares, typed) => {
    const out = solveTargetOG(recipe, targetOG, shares);
    if (out.ok) {
      // New weights return the brewer's own acid; "Undo solve" puts back the
      // weights only (GA-S3).
      const next = { ...withMaltWeights(recipe, out.weightsLb), water: grainBillChanged(recipe.water) };
      setRecipe(next);
      setSolved({ before: recipe.malts.map((m) => m.weightLb), after: next, ...typed });
    }
    return out;
  };
  const undoSolve = () => {
    if (!solveUndoable(solved, recipe)) return;
    setRecipe(withMaltWeights(recipe, solved.before));
    setSolved(null);
  };

  // Top-level scalar field setter.
  // A new mash water, when it is the treated water, returns the brewer's own
  // salt and acid amounts to the recommendation (water treatment K); when it
  // is not, the acid (GA-S1).
  const setField = (field, value) => {
    setRecipe((r) => ({ ...r, [field]: value }));
    if (field === 'mashWaterGal') setWater(mashWaterChanged);
  };

  // Row helpers for the array fields (malts, kettleAdditions, dryHops).
  // A malt figure the predicted mash pH reads, or a malt added or removed,
  // returns the brewer's own acid to the recommendation in the same step
  // (GA-S1, K).
  const setRow = (field, index, key, value) => {
    setRecipe((r) => ({
      ...r,
      [field]: r[field].map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    }));
    if (field === 'malts' && MASH_PH_MALT_FIELDS.includes(key)) setWater(grainBillChanged);
  };
  const addRow = (field, row) => {
    setRecipe((r) => ({ ...r, [field]: [...r[field], row] }));
    if (field === 'malts') setWater(grainBillChanged);
  };
  const removeRow = (field, index) => {
    setRecipe((r) => ({ ...r, [field]: r[field].filter((_, i) => i !== index) }));
    if (field === 'malts') setWater(grainBillChanged);
  };

  const setYeast = (key, value) =>
    setRecipe((r) => ({ ...r, yeast: { ...r.yeast, [key]: value } }));

  // Water back (WB-S1): on or off, its volume (gal) and its measurement
  // temperature (degF; the Volumes card converts a °C entry).
  const setWaterBack = (key, value) =>
    setRecipe((r) => ({ ...r, waterBack: { ...r.waterBack, [key]: value } }));

  // Measurement temperature (degF; the Volumes card converts a °C entry) for one corrected volume kind.
  const setMeasurementTemp = (kind, tempF) =>
    setRecipe((r) => ({ ...r, measurementTempF: { ...r.measurementTempF, [kind]: tempF } }));

  // An error drawing a tab or the References page shows a message in its
  // place (PageError); a change to any of these after it draws it again.
  const pageKeys = [tab, recipe, mode, proGravityUnit, temperatureUnit, proVolumeUnit, proMaltUnit, brewery];

  return (
    <MyIngredientsContext.Provider value={{ mine: brewery.ingredients, onSave: saveMyIngredient }}>
    <div style={{ minHeight: '100vh', paddingBottom: '4rem' }}>

      {/* Header with the recipe actions (Export, Import, Reset, Print) and the Pro/Home, °F/°C and Pro unit toggles */}
      <Header
        mode={mode}
        onMode={changeMode}
        proGravityUnit={proGravityUnit}
        onProGravityUnit={setProGravityUnit}
        temperatureUnit={temperatureUnit}
        onTemperatureUnit={setTemperatureUnit}
        proVolumeUnit={proVolumeUnit}
        onProVolumeUnit={setProVolumeUnit}
        proMaltUnit={proMaltUnit}
        onProMaltUnit={setProMaltUnit}
        onReset={resetToDefaults}
        onExport={exportRecipe}
        onImportFile={importRecipe}
        fileMessage={fileMessage}
      />

      {/* A save the browser refuses (SR-S1): under the header, on every page, until the next kept save */}
      {saveRefused && <SaveRefusedNotice onExport={exportRecipe} />}

      {referencesOpen ? (
        <main style={{ maxWidth: '900px', margin: '0 auto', padding: '1rem 1.25rem' }}>
          <PageError resetKeys={pageKeys}>
            <ReferencesPage onBack={() => openReferences(false)} temperatureUnit={temperatureUnit} />
          </PageError>
        </main>
      ) : (
        <>
      {/* Recipe · Water · Options tabs (Brew Water Chem's row, in its position) */}
      <TabBar tab={tab} onTab={setTab} />

      {/* Persistent stats bar — sticky so it remains visible while editing, on both tabs;
          a region a screen reader names (docs/items/boxes-and-access.md, BA3-S4) */}
      <div
        role="region"
        aria-label="Recipe figures"
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          background: colors.cardBg,
          borderBottom: `1px solid ${colors.border}`,
        }}
      >
        <div style={{ maxWidth: '900px', margin: '0 auto', padding: '0.65rem 1.25rem' }}>
          <StatsBar derived={derived} mode={mode} proGravityUnit={proGravityUnit} />
          <EmptyFieldsLine text={emptyLine} />
        </div>
      </div>

      <main style={{ maxWidth: '900px', margin: '0 auto', padding: '1rem 1.25rem' }}>
        {/* My brewery banner (S4b item 4): on every tab while every brewery figure is blank */}
        {breweryBannerShown(brewery, bannerDismissed) && (
          <BreweryBanner onSetUp={() => setTab('options')} onNotNow={() => dismissBanner(true)} />
        )}

        <PageError resetKeys={pageKeys}>
        {tab === 'recipe' && (
          <>
            <IdentitySection name={recipe.name} style={recipe.style} setField={setField} />

            <VolumesSection
              recipe={recipe}
              grist={derived.grist}
              postBoilVolGal={derived.postBoilVolGal}
              postBoilMeasuredGal={derived.postBoilMeasuredGal}
              postBoilMeasuredShown={derived.postBoilMeasuredShown}
              refVolumesGal={derived.refVolumesGal}
              warnings={derived.warnings}
              fermentGal={derived.fermentGal}
              pitchGal={derived.pitchGal}
              knockOut={derived.knockOut}
              mode={mode}
              proGravityUnit={proGravityUnit}
              proVolumeUnit={proVolumeUnit}
              temperatureUnit={temperatureUnit}
              setField={setField}
              setMeasurementTemp={setMeasurementTemp}
              setWaterBack={setWaterBack}
            />

            <GristTable
              malts={recipe.malts}
              efficiency={recipe.efficiency}
              grist={derived.grist}
              predictedOG={derived.stats.OG}
              waterBackOn={recipe.waterBack.on}
              setRow={setRow}
              addRow={addRow}
              removeRow={removeRow}
              setField={setField}
              onMaltPick={() => setWater(grainBillChanged)}
              mode={mode}
              proMaltUnit={proMaltUnit}
              proGravityUnit={proGravityUnit}
              solved={solveUndoable(solved, recipe) ? solved : null}
              onSolve={solve}
              onUndoSolve={undoSolve}
            />

            <YeastCard
              yeast={recipe.yeast}
              apparentAttenuation={recipe.apparentAttenuation}
              temperatureUnit={temperatureUnit}
              setYeast={setYeast}
              setField={setField}
            />

            <HopsSection
              kettleAdditions={recipe.kettleAdditions}
              dryHops={recipe.dryHops}
              hops={derived.hops}
              waterBackOn={recipe.waterBack.on}
              mode={mode}
              temperatureUnit={temperatureUnit}
              setRow={setRow}
              addRow={addRow}
              removeRow={removeRow}
            />

            <YeastSection
              yeast={recipe.yeast}
              derived={derived}
              mode={mode}
              setYeast={setYeast}
            />

            <CostCard
              recipe={recipe}
              cost={cost}
              mode={mode}
              proVolumeUnit={proVolumeUnit}
              proMaltUnit={proMaltUnit}
              setRow={setRow}
              setYeast={setYeast}
              addRow={addRow}
              removeRow={removeRow}
            />

            <NotesSection notes={recipe.notes} setField={setField} />
          </>
        )}

        {tab === 'water' && (
          <WaterTab
            water={water}
            figures={waterFigures}
            mode={mode}
            proVolumeUnit={proVolumeUnit}
            screen={waterScreen}
            onScreen={setWaterScreen}
            setWater={setWater}
          />
        )}

        {tab === 'options' && (
          <OptionsSection
            mode={mode}
            proVolumeUnit={proVolumeUnit}
            temperatureUnit={temperatureUnit}
            brewery={brewery}
            setBreweryFigure={setBreweryFigure}
            setBreweryTemp={setBreweryTemp}
            setBreweryWater={setBreweryWater}
            onDeleteIngredient={deleteMyIngredient}
            onUseRecipeFigures={useRecipeFigures}
            onForgetBrewery={forgetBrewery}
            onExportBrewery={exportBrewery}
            onImportBreweryFile={importBrewery}
            breweryFileMessage={breweryFileMessage}
          />
        )}
        </PageError>
      </main>
        </>
      )}

      {/* Persyn attribution (Brew Water Chem's footer); on screen only, inside #root */}
      <Footer onReferences={() => openReferences(true)} />

      {/* The print-only recipe sheet, from the same derived values; portaled
          beside the app root so the print rules can hide the root alone. */}
      {createPortal(
        <RecipeSheet
          recipe={recipe}
          derived={derived}
          water={waterFigures}
          mode={mode}
          proGravityUnit={proGravityUnit}
          temperatureUnit={temperatureUnit}
          proVolumeUnit={proVolumeUnit}
          proMaltUnit={proMaltUnit}
          brewery={brewery}
        />,
        document.body,
      )}

    </div>
    </MyIngredientsContext.Provider>
  );
}
