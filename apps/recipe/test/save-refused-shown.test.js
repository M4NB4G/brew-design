// @vitest-environment jsdom
/* global window, document, MouseEvent -- jsdom's browser globals, as the other whole-app tests read them */
// save-refused-shown.test.js
// Scenarios for "A save the browser refuses is shown"
// (docs/items/save-refused-shown.md, SR-S1 to SR-S4, decisions SR-Q1, SR-Q2
// and SP). The recipe, the brewery's figures and My ingredients are saved to
// the browser as the brewer works; when the browser refuses one of those
// saves, a notice stays on the page with an Export button, and goes only when
// the latest save of the recipe and of the brewery were both kept (SW-S2,
// docs/items/save-warning-each-document.md, in place of SR-S2's "until the
// next save it keeps"). The app is drawn whole, in jsdom, over a stand-in for the
// browser's storage whose writes can be refused (storage full, site data
// switched off, a private window), as a browser refuses them: by throwing.
//
// No number is introduced: 75 min and 12 gal are figures the brewer types,
// and 7 is the brewery document's format tag.

import { afterEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../src/App.jsx';
import { emptyBreweryFigures } from '../src/state.js';
import {
  STORAGE_KEY,
  BREWERY_KEY,
  BANNER_KEY,
  UNREADABLE_KEY,
  exportBreweryDocument,
  exportRecipeDocument,
  loadStartingState,
} from '../src/persistence.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const NOTICE = 'Changes are not being saved in this browser. Export the recipe to keep a copy.';

// --- The browser's storage ---------------------------------------------------
// A key-value store whose writes the browser can refuse. `refusing` refuses
// every write (setItem and removeItem throw, as a full or blocked storage
// does); `refusingKeys` refuses the writes of the documents under those keys
// only (one document refused, the other kept); reads go on working. `off` is
// storage that cannot be reached at all (window.localStorage itself throws).

const realStorage = Object.getOwnPropertyDescriptor(window, 'localStorage');
let store; // { map, refusing, writes }

function makeStore(entries = {}) {
  const map = new Map(Object.entries(entries));
  const s = { map, refusing: false, refusingKeys: new Set(), writes: 0 };
  const refuse = () => {
    const e = new Error('The quota has been exceeded.');
    e.name = 'QuotaExceededError';
    throw e;
  };
  s.storage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      if (s.refusing || s.refusingKeys.has(k)) refuse();
      s.writes += 1;
      map.set(k, String(v));
    },
    removeItem: (k) => {
      if (s.refusing || s.refusingKeys.has(k)) refuse();
      s.writes += 1;
      map.delete(k);
    },
    clear: () => map.clear(),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  };
  return s;
}

function installStore(s, { off = false } = {}) {
  store = s;
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get() {
      if (off) throw new Error('storage is off');
      return s.storage;
    },
  });
}

function restoreStorage() {
  if (realStorage) Object.defineProperty(window, 'localStorage', realStorage);
  else delete window.localStorage;
}

// --- The app, drawn whole ------------------------------------------------------

let root;
let host;
let downloads; // { name, blob } for every file handed to the browser

function mount({ stored = {}, refusing = false, off = false } = {}) {
  const s = makeStore(stored);
  s.refusing = refusing;
  installStore(s, { off });
  downloads = [];
  window.scrollTo = () => {};
  window.confirm = () => true;
  window.matchMedia = (query) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {} });
  // The browser's download: the file's bytes and its name.
  let lastBlob = null;
  URL.createObjectURL = (blob) => {
    lastBlob = blob;
    return 'blob:download';
  };
  URL.revokeObjectURL = () => {};
  window.HTMLAnchorElement.prototype.click = function click() {
    downloads.push({ name: this.download, blob: lastBlob });
  };
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root.render(createElement(App)));
}

afterEach(() => {
  if (root) act(() => root.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
  restoreStorage();
});

const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();

// The notice: the element on the page carrying its sentence, or null.
function notice() {
  return [...host.querySelectorAll('[role="alert"], [role="status"]')].find((el) => text(el).includes(NOTICE)) ?? null;
}
const noticeShown = () => notice() !== null;

function click(el) {
  act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
}

function button(label, within = host) {
  const found = [...within.querySelectorAll('button')].find(
    (b) => text(b) === label || b.getAttribute('aria-label') === label,
  );
  if (!found) throw new Error(`no button "${label}"`);
  return found;
}

function setValue(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const set = Object.getOwnPropertyDescriptor(proto, 'value').set;
  act(() => {
    set.call(el, String(value));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

// A box named by aria-label, or by the text of the label around it.
function box(name) {
  const els = [...host.querySelectorAll('input, select, textarea')];
  const found =
    els.find((el) => el.getAttribute('aria-label') === name) ??
    els.find((el) => {
      const label = el.closest('label');
      return label && label.querySelector('span') && text(label.querySelector('span')) === name;
    });
  if (!found) throw new Error(`no box named "${name}"`);
  return found;
}
const type = (name, value) => setValue(box(name), value);

// The recipe's name: an edit of the recipe on screen.
const nameRecipe = (name) => type('Name', name);

// A malt typed by hand (row 1's FGDB and colour, then its name), and its
// name box's "Save to my ingredients" chosen.
function typeHousePale() {
  type('FGDB (%), Pale 2-Row', 79);
  type('Color (°L), Pale 2-Row', 3);
}
function saveHousePaleToMyIngredients() {
  // Typed afresh, so the name box offers its lines again.
  type('Malt 1 name', 'House Pal');
  type('Malt 1 name', 'House Pale');
  const id = box('Malt 1 name').getAttribute('aria-controls');
  const list = id ? document.getElementById(id) : null;
  const save = list && [...list.querySelectorAll('li')].find((li) => text(li).startsWith('Save to my ingredients'));
  if (!save) throw new Error('no save line under "Malt 1 name"');
  click(save);
}

const storedRecipe = () => store.map.get(STORAGE_KEY);
const snapshot = () => new Map(store.map);

describe('A save the browser refuses is shown', () => {
  // SR-S1
  it('a refused recipe save shows the notice', () => {
    mount();
    // The browser keeps the save made as the page opens: no notice.
    expect(storedRecipe()).toBeDefined();
    expect(noticeShown()).toBe(false);

    // The browser starts refusing; the brewer edits the recipe.
    store.refusing = true;
    nameRecipe('Refused Pale');
    const n = notice();
    expect(n).not.toBeNull();
    expect(text(n)).toContain(NOTICE);
    expect(() => button('Export', n)).not.toThrow();
    // It stays: a further edit, another tab of the page, still shown.
    nameRecipe('Refused Pale II');
    click(button('Water'));
    expect(noticeShown()).toBe(true);
    click(button('Options'));
    expect(noticeShown()).toBe(true);
  });

  // SR-S1
  it("the notice's Export downloads the recipe on screen", async () => {
    mount();
    nameRecipe('Kept Pale');
    store.refusing = true;
    nameRecipe('Unsaved Pale');
    const kept = storedRecipe();
    expect(JSON.parse(kept).recipe.name).toBe('Kept Pale');

    // The notice's Export and the header's Export hand the browser the same file.
    click(button('Export', notice()));
    click(button('Export', host.querySelector('header')));
    expect(downloads.length).toBe(2);
    const [fromNotice, fromHeader] = downloads;
    const noticeBytes = await fromNotice.blob.text();
    const headerBytes = await fromHeader.blob.text();
    expect(noticeBytes).toBe(headerBytes);
    expect(fromNotice.name).toBe(fromHeader.name);
    expect(fromNotice.name).toMatch(/^Unsaved Pale \d{4}-\d{2}-\d{2}\.json$/);
    // It is the recipe on screen, not the last copy the browser kept.
    expect(JSON.parse(noticeBytes).recipe.name).toBe('Unsaved Pale');
    expect(noticeBytes).not.toBe(kept);
    // Exporting changes nothing stored and leaves the notice.
    expect(storedRecipe()).toBe(kept);
    expect(noticeShown()).toBe(true);
  });

  // SR-S2, SR-Q2: the brewery's figures and My ingredients, as the recipe
  it('a refused brewery save shows the notice', () => {
    mount();
    click(button('Options'));
    expect(noticeShown()).toBe(false);

    // A brewery figure the browser refuses.
    store.refusing = true;
    type('Boil time (min)', 75);
    expect(noticeShown()).toBe(true);
    // The next brewery save it keeps clears it.
    store.refusing = false;
    type('Boil time (min)', 70);
    expect(JSON.parse(store.map.get(BREWERY_KEY)).brewery.boilTimeMin).toBe(70);
    expect(noticeShown()).toBe(false);

    // "Forget my brewery figures", refused (the figures stay stored).
    store.refusing = true;
    click(button('Forget my brewery figures'));
    expect(JSON.parse(store.map.get(BREWERY_KEY)).brewery.boilTimeMin).toBe(70);
    expect(noticeShown()).toBe(true);
    store.refusing = false;
    click(button('Forget my brewery figures'));
    expect(store.map.has(BREWERY_KEY)).toBe(false);
    expect(noticeShown()).toBe(false);

    // One of My ingredients, refused: its own line says so, and so does the notice.
    click(button('Recipe'));
    typeHousePale();
    store.refusing = true;
    saveHousePaleToMyIngredients();
    expect(host.textContent).toMatch(/House Pale could not be kept/);
    expect(noticeShown()).toBe(true);
    // Kept on the next try: the notice goes.
    store.refusing = false;
    saveHousePaleToMyIngredients();
    expect(JSON.parse(store.map.get(BREWERY_KEY)).brewery.ingredients.malts.map((m) => m.name)).toEqual(['House Pale']);
    expect(noticeShown()).toBe(false);
  });

  // SR-S2
  it('the next kept save clears it', () => {
    mount();
    store.refusing = true;
    nameRecipe('Refused Pale');
    expect(noticeShown()).toBe(true);
    // Every refused save keeps it on screen.
    nameRecipe('Refused Pale II');
    expect(noticeShown()).toBe(true);

    // Writes allowed again; nothing is saved until the next change: still shown.
    store.refusing = false;
    expect(noticeShown()).toBe(true);
    nameRecipe('Kept Pale');
    expect(JSON.parse(storedRecipe()).recipe.name).toBe('Kept Pale');
    expect(noticeShown()).toBe(false);

    // A refused brewery save after a kept recipe save shows it; a kept
    // recipe save after it leaves it, the brewery's latest save being
    // refused (SW-S2, in place of SR-S2's "the latest save decides"); the
    // next kept brewery save clears it.
    click(button('Options'));
    store.refusing = true;
    type('Boil time (min)', 75);
    expect(noticeShown()).toBe(true);
    store.refusing = false;
    click(button('Recipe'));
    nameRecipe('Kept Pale II');
    expect(noticeShown()).toBe(true);
    click(button('Options'));
    type('Boil time (min)', 70);
    expect(noticeShown()).toBe(false);
  });

  // SR-S3, rule 17
  it('opening with a saved recipe that cannot be read shows no notice, and opening with writes refused shows it', () => {
    // A saved recipe that cannot be read: a new recipe, the copy kept aside, no notice.
    mount({ stored: { [STORAGE_KEY]: '{not json' } });
    expect(store.map.get(UNREADABLE_KEY)).toBe('{not json');
    expect(JSON.parse(storedRecipe())).toEqual(JSON.parse(exportRecipeDocument(loadStartingState(makeStore().storage))));
    expect(noticeShown()).toBe(false);
    act(() => root.unmount());
    host.remove();

    // A browser that refuses writes: the same new recipe opens, and the notice is there from the start.
    mount({ stored: { [STORAGE_KEY]: '{not json' }, refusing: true });
    expect(store.map.get(STORAGE_KEY)).toBe('{not json');
    expect(box('Name').value).toBe('');
    expect(noticeShown()).toBe(true);
    act(() => root.unmount());
    host.remove();

    // Storage that cannot be read at all: a new recipe, and nothing is being saved: the notice.
    mount({ off: true });
    expect(box('Name').value).toBe('');
    expect(() => button('Options')).not.toThrow();
    expect(noticeShown()).toBe(true);
    act(() => root.unmount());
    host.remove();

    // A browser that keeps writes, nothing saved before: no notice.
    mount();
    expect(storedRecipe()).toBeDefined();
    expect(noticeShown()).toBe(false);
  });

  // SR-S4, SP (atomicity)
  it('the saved documents are unchanged byte for byte', async () => {
    const brewery = exportBreweryDocument({ ...emptyBreweryFigures(), fermentVolGal: 12 });
    mount({ stored: { [BREWERY_KEY]: brewery } });
    nameRecipe('Kept Pale');
    const before = snapshot();

    // Refused saves leave every stored document as the browser last kept it.
    store.refusing = true;
    nameRecipe('Unsaved Pale');
    click(button('Options'));
    type('Boil time (min)', 75);
    expect(noticeShown()).toBe(true);
    expect(snapshot()).toEqual(before);
    expect(store.map.get(BREWERY_KEY)).toBe(brewery);

    // Kept again: the recipe document is the header's Export file, byte for
    // byte, as before this change; the brewery's is its own document.
    store.refusing = false;
    click(button('Recipe'));
    nameRecipe('Kept Pale II');
    // The brewery's latest save was refused, so the notice stays (SW-S2).
    expect(noticeShown()).toBe(true);
    click(button('Export', host.querySelector('header')));
    expect(await downloads.at(-1).blob.text()).toBe(storedRecipe());
    expect(Object.keys(JSON.parse(storedRecipe()))).toEqual(['version', 'recipe', 'mode', 'proGravityUnit', 'temperatureUnit', 'proVolumeUnit', 'proMaltUnit']);
    expect(store.map.get(BREWERY_KEY)).toBe(brewery);
    expect([...store.map.keys()].sort()).toEqual([BREWERY_KEY, STORAGE_KEY].sort());
  });

  // SR-S4: "Not now" on the brewery banner is not a save the notice reports.
  it('a refused "Not now" on the brewery banner shows no notice', () => {
    mount();
    expect(host.textContent).toContain('Set up My brewery so new recipes start from your equipment.');
    store.refusing = true;
    click(button('Not now'));
    expect(store.map.has(BANNER_KEY)).toBe(false);
    expect(noticeShown()).toBe(false);
    // A refused recipe save after it is shown as any other.
    nameRecipe('Refused Pale');
    expect(noticeShown()).toBe(true);
  });
});

// Scenarios for "The save warning stays until the recipe and the brewery are
// both kept" (docs/items/save-warning-each-document.md, SW-S1 to SW-S3,
// decision SW-Q1). The page stores two documents, the recipe and the brewery
// (its figures and My ingredients); the warning shows while the latest save
// of either was refused, and a kept save of one does not clear it while the
// other's latest save was refused. The browser here refuses one document's
// writes and keeps the other's.
describe('The save warning stays until the recipe and the brewery are both kept', () => {
  // SW-S2: the recipe refused, the brewery kept.
  it('a refused recipe save is not cleared by a kept brewery save', () => {
    mount();
    expect(noticeShown()).toBe(false);

    // The browser refuses the recipe's writes only; the brewer edits the recipe.
    store.refusingKeys.add(STORAGE_KEY);
    nameRecipe('Unsaved Pale');
    expect(noticeShown()).toBe(true);

    // A brewery figure, kept: the recipe is still not stored, the warning stays.
    click(button('Options'));
    type('Boil time (min)', 75);
    expect(JSON.parse(store.map.get(BREWERY_KEY)).brewery.boilTimeMin).toBe(75);
    expect(noticeShown()).toBe(true);

    // "Forget my brewery figures" with nothing in My ingredients removes the
    // brewery document, which needs no space: kept, and the warning stays.
    click(button('Forget my brewery figures'));
    expect(store.map.has(BREWERY_KEY)).toBe(false);
    expect(noticeShown()).toBe(true);
    expect(JSON.parse(storedRecipe()).recipe.name).not.toBe('Unsaved Pale');
  });

  // SW-S2: the brewery refused, the recipe kept.
  it('a refused brewery save is not cleared by a kept recipe save', () => {
    mount();
    // The browser refuses the brewery's writes only; the brewer changes a brewery figure.
    store.refusingKeys.add(BREWERY_KEY);
    click(button('Options'));
    type('Boil time (min)', 75);
    expect(store.map.has(BREWERY_KEY)).toBe(false);
    expect(noticeShown()).toBe(true);

    // A recipe edit, kept: the brewery's figure is still not stored, the warning stays.
    click(button('Recipe'));
    nameRecipe('Kept Pale');
    expect(JSON.parse(storedRecipe()).recipe.name).toBe('Kept Pale');
    expect(noticeShown()).toBe(true);

    // One of My ingredients refused, then a recipe edit kept: still shown.
    typeHousePale();
    saveHousePaleToMyIngredients();
    expect(host.textContent).toMatch(/House Pale could not be kept/);
    nameRecipe('Kept Pale II');
    expect(noticeShown()).toBe(true);
  });

  // SW-S1, SW-S2: one of My ingredients is a brewery save. Refused first,
  // while nothing else is refused, it is the brewery's latest save, so a kept
  // recipe edit after it leaves the warning; kept, it clears it.
  it('a refused My ingredients save is not cleared by a kept recipe save', () => {
    mount();
    // The browser refuses the brewery's writes only; the recipe's are kept.
    store.refusingKeys.add(BREWERY_KEY);
    typeHousePale();
    expect(noticeShown()).toBe(false);

    // One of My ingredients refused: its own line says so, and the warning shows.
    saveHousePaleToMyIngredients();
    expect(host.textContent).toMatch(/House Pale could not be kept/);
    expect(store.map.has(BREWERY_KEY)).toBe(false);
    expect(noticeShown()).toBe(true);

    // A recipe edit, kept: My ingredients are still not stored, the warning stays.
    nameRecipe('Kept Pale');
    expect(JSON.parse(storedRecipe()).recipe.name).toBe('Kept Pale');
    expect(noticeShown()).toBe(true);

    // The brewery kept again: saving it once more is kept, and the warning goes.
    store.refusingKeys.clear();
    saveHousePaleToMyIngredients();
    expect(JSON.parse(store.map.get(BREWERY_KEY)).brewery.ingredients.malts.map((m) => m.name)).toEqual(['House Pale']);
    expect(noticeShown()).toBe(false);
  });

  // SW-S1, SW-S2: the warning goes only when the latest save of each was kept.
  it('the warning goes once both latest saves are kept', () => {
    mount();
    // Both refused: a recipe edit and a brewery figure.
    store.refusing = true;
    nameRecipe('Unsaved Pale');
    click(button('Options'));
    type('Boil time (min)', 75);
    expect(noticeShown()).toBe(true);

    // The recipe kept again, the brewery still refused: shown.
    store.refusing = false;
    store.refusingKeys.add(BREWERY_KEY);
    click(button('Recipe'));
    nameRecipe('Kept Pale');
    expect(JSON.parse(storedRecipe()).recipe.name).toBe('Kept Pale');
    expect(noticeShown()).toBe(true);

    // The brewery kept too: both latest saves kept, the warning goes.
    store.refusingKeys.clear();
    click(button('Options'));
    type('Boil time (min)', 70);
    expect(JSON.parse(store.map.get(BREWERY_KEY)).brewery.boilTimeMin).toBe(70);
    expect(noticeShown()).toBe(false);

    // The other order: the brewery kept first, then the recipe.
    store.refusing = true;
    type('Boil time (min)', 75);
    click(button('Recipe'));
    nameRecipe('Unsaved Pale');
    expect(noticeShown()).toBe(true);
    store.refusing = false;
    store.refusingKeys.add(STORAGE_KEY);
    click(button('Options'));
    type('Boil time (min)', 80);
    expect(JSON.parse(store.map.get(BREWERY_KEY)).brewery.boilTimeMin).toBe(80);
    expect(noticeShown()).toBe(true);
    store.refusingKeys.clear();
    click(button('Recipe'));
    nameRecipe('Kept Pale II');
    expect(JSON.parse(storedRecipe()).recipe.name).toBe('Kept Pale II');
    expect(noticeShown()).toBe(false);
  });
});
