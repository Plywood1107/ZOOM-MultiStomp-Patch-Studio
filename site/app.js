const FEATURES = {
  fs: { label: 'Footswitch', hint: 'Controlled by the footswitch' },
  sync: { label: 'Tempo sync', hint: 'Can sync to tempo' },
  st: { label: 'Stereo', hint: 'Stereo output' },
  dry: { label: 'Mix dry/wet', hint: 'Dry signal can be blended in' }
};
const FW_SOURCE_URL = PEDAL.fwSourceUrl;
const KNOBS = 4;
const SLOTS = PEDAL.maxEffects; // effects in one patch

// The CHARACTER line of an effect in the Effects List (MS-200D+: MID BOOST, BRIGHT, FAT, MID SCOOP, FLAT), when the pedal has one
const CHARACTER_OF = index => (typeof EFFECT_CHARACTER !== 'undefined' && EFFECT_CHARACTER[index]) || null;
const slugify = text => text.toLowerCase().replace(/\+/g, '-plus-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const effects = EFFECTS_DATA.map(([name, category, model, description, tags, params], index) => {
  // No firmware entry: a Handy Guitar Lab additional effect whose ID is not known, so the builder cannot use it
  const [dspRaw, lcd, fxId, zd2, version] = FIRMWARE_DATA[index] ?? [null, '', null, null, null];
  return {
    index, name, category, model, description, tags, params, lcd, fxId, zd2, version, character: CHARACTER_OF(index),
    extra: !fxId,
    dsp: dspRaw === null ? null : dspRaw * DSP_SCALE,
    slug: slugify(name),
    image: `assets/effects/fx-${String(index).padStart(3, '0')}.png`,
    haystack: [name, lcd, category, model, description, CHARACTER_OF(index), ...params.map(p => p[0])].join(' ').toLowerCase()
  };
});

const lcdBadge = (effect, text = escapeHtml(effect.lcd)) => !effect.lcd || effect.lcd.replace(/\s/g, '').toLowerCase() === effect.name.replace(/\s/g, '').toLowerCase() ? '' : `<code class="fx-lcd" title="Name on the pedal display">${text}</code>`;
const dspLevel = dsp => dsp < 10 ? 'low' : dsp < 20 ? 'mid' : dsp < 40 ? 'high' : 'max';
const dspText = dsp => `${dsp.toFixed(1)}%`;
// PEDAL.idsPending: a pedal whose effect IDs and DSP loads are not known yet (MS-200D+): no effect is an add-on, all wait for their IDs
// PEDAL.noBuilder: a pedal without Patch builder (MS-80IR+): no "Add to patch"; an effect without an ID only lacks its DSP load
const EXTRA_LABEL = PEDAL.dspPending
  ? '<span class="Label" title="The effect ID is known, but its DSP load is not verified on this pedal">DSP unverified</span>'
  : PEDAL.idsPending || PEDAL.noBuilder
  ? '<span class="Label" title="The effect ID and DSP load of this effect are not known yet">DSP not known yet</span>'
  : '<span class="Label" title="Additional effect downloaded with Handy Guitar Lab. Its ID is not known yet, so the Patch builder cannot use it.">Handy Guitar Lab add-on</span>';
const dspMeter = (dsp, wide = false) => dsp === null ? EXTRA_LABEL : `<span class="dsp${wide ? ' dsp--wide' : ''}" data-level="${dspLevel(dsp)}" title="Estimated DSP load: ${dspText(dsp)} of capacity"><span class="dsp-bar"><span style="width:${Math.min(dsp, 100)}%"></span></span><span class="dsp-val">${dspText(dsp)}</span></span>`;

const state = { query: '', category: null, character: null, features: new Set(), favOnly: false, sort: 'zoom', view: 'list', visible: [] };
// The characters in the order the Effects List brings them; a pedal without them has no Character filter
const CHARACTERS = [...new Set(effects.map(effect => effect.character).filter(Boolean))];
try { state.view = localStorage.getItem(`${PEDAL.id}-view`) === 'grid' ? 'grid' : 'list'; } catch {}

// Favorite effects (a star): kept in this browser only, as a list of effect slugs
const FAV_KEY = `${PEDAL.id}-favorites`;
const favorites = new Set();
try { for (const slug of JSON.parse(localStorage.getItem(FAV_KEY)) ?? []) favorites.add(slug); } catch {}
const saveFavorites = () => { try { localStorage.setItem(FAV_KEY, JSON.stringify([...favorites])); } catch {} };

const $ = selector => document.querySelector(selector);
const escapeHtml = text => String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const icon = (paths, size = 16) => `<svg viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true">${paths}</svg>`;
const ICON_X = '<path fill="currentColor" d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.75.75 0 1 1 1.06 1.06L9.06 8l3.22 3.22a.75.75 0 1 1-1.06 1.06L8 9.06l-3.22 3.22a.75.75 0 0 1-1.06-1.06L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06Z"/>';
const ICON_CHECK = '<path fill="currentColor" d="M13.78 4.22a.75.75 0 0 1 0 1.06l-7.25 7.25a.75.75 0 0 1-1.06 0L2.22 9.28a.75.75 0 0 1 1.06-1.06L6 10.94l6.72-6.72a.75.75 0 0 1 1.06 0Z"/>';
const ICON_SLIDERS = '<path fill="currentColor" d="M5.75 7.5a.75.75 0 0 1 .75.75v1.5h1a.75.75 0 0 1 0 1.5h-1v3a.75.75 0 0 1-1.5 0v-3h-1a.75.75 0 0 1 0-1.5h1v-1.5a.75.75 0 0 1 .75-.75Zm4.5-6a.75.75 0 0 1 .75.75v3h1a.75.75 0 0 1 0 1.5h-1v7.5a.75.75 0 0 1-1.5 0v-7.5h-1a.75.75 0 0 1 0-1.5h1v-3a.75.75 0 0 1 .75-.75Z"/>';
const ICON_SEARCH = '<path fill="currentColor" d="M10.68 11.74a6 6 0 0 1-7.92-8.98 6 6 0 0 1 8.98 7.92l3.04 3.04a.75.75 0 0 1-1.06 1.06ZM11.5 7a4.5 4.5 0 1 0-9 0 4.5 4.5 0 0 0 9 0Z"/>';
const ICON_EXTERNAL = '<path fill="currentColor" d="M9.25 2a.75.75 0 0 1 0-1.5h5.5a.75.75 0 0 1 .75.75v5.5a.75.75 0 0 1-1.5 0V3.06L7.28 9.78a.75.75 0 0 1-1.06-1.06L12.94 2H9.25ZM2.75 3h3a.75.75 0 0 1 0 1.5h-3a1.25 1.25 0 0 0-1.25 1.25v7.5a1.25 1.25 0 0 0 1.25 1.25h7.5a1.25 1.25 0 0 0 1.25-1.25v-3a.75.75 0 0 1 1.5 0v3A2.75 2.75 0 0 1 10.25 16h-7.5A2.75 2.75 0 0 1 0 13.25v-7.5A2.75 2.75 0 0 1 2.75 3Z"/>';
const ICON_STAR = '<path fill="currentColor" d="M8 .25a.75.75 0 0 1 .67.42l1.88 3.8 4.2.61a.75.75 0 0 1 .42 1.28l-3.04 2.96.72 4.18a.75.75 0 0 1-1.09.79L8 12.32l-3.76 1.97a.75.75 0 0 1-1.09-.79l.72-4.18L.83 6.36a.75.75 0 0 1 .42-1.28l4.2-.61L7.33.67A.75.75 0 0 1 8 .25Z"/>';
const favButton = (effect, label = false) => `<button type="button" class="${label ? 'btn btn-sm fav-btn' : 'fav-star'}" data-fav="${effect.slug}" aria-pressed="${favorites.has(effect.slug)}" title="Favorite effect">${icon(ICON_STAR, label ? 14 : 16)}${label ? '<span>Favorite</span>' : '<span class="sr-only">Favorite</span>'}</button>`;
const ICON_PLUS = '<path fill="currentColor" d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z"/>';

const modelSearchLink = model => `<a class="model-search" data-model-search href="https://www.google.com/search?q=${encodeURIComponent(model)}" target="_blank" rel="noopener noreferrer" aria-label="Search Google for ${escapeHtml(model)}" title="Search Google for this reference model">${icon(ICON_EXTERNAL, 13)}</a>`;

function highlight(text) {
  const safe = escapeHtml(text);
  if (!state.query) return safe;
  const pattern = new RegExp(`(${escapeHtml(state.query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig');
  return safe.replace(pattern, '<mark>$1</mark>');
}
const categoryLabel = category => `<span class="Label Label--cat" style="--c:${CATEGORIES[category].color}">${CATEGORIES[category].label}</span>`;
const characterLabel = effect => effect.character ? `<span class="Label" title="Character in the ZOOM Effects List">${escapeHtml(effect.character)}</span>` : '';
const featureLabel = key => `<span class="Label" title="${FEATURES[key].hint}">${FEATURES[key].label}</span>`;

function matches(effect, { ignoreCategory = false, ignoreCharacter = false } = {}) {
  if (!ignoreCategory && state.category && effect.category !== state.category) return false;
  if (state.favOnly && !favorites.has(effect.slug)) return false;
  if (!ignoreCharacter && state.character && effect.character !== state.character) return false;
  for (const feature of state.features) if (!effect.tags.includes(feature)) return false;
  return !state.query || effect.haystack.includes(state.query);
}

function renderFilters() {
  const base = effects.filter(effect => matches(effect, { ignoreCategory: true }));
  const categories = [[null, 'All', null, base.length], ...Object.entries(CATEGORIES).map(([key, { label, color }]) => [key, label, color, base.filter(effect => effect.category === key).length])];
  $('#category-list').innerHTML = categories.map(([key, label, color, count]) => `<li><button class="filter-item" data-category="${key ?? ''}" aria-pressed="${state.category === key}" ${count || state.category === key ? '' : 'disabled'}>${color ? `<span class="dot" style="--c:${color}"></span>` : ''}<span class="name">${label}</span><span class="Counter">${count}</span></button></li>`).join('');
  $('#fav-list').innerHTML = `<li><button class="filter-item" data-favorites aria-pressed="${state.favOnly}" title="Show only the effects you starred"><span class="check">${icon(ICON_STAR, 12)}</span><span class="name">Favorites</span><span class="Counter">${base.filter(effect => favorites.has(effect.slug)).length}</span></button></li>`;
  const scoped = effects.filter(effect => (!state.category || effect.category === state.category) && (!state.query || effect.haystack.includes(state.query)));
  $('#feature-list').classList.add('feature-list');
  $('#feature-list').innerHTML = Object.entries(FEATURES).map(([key, { label, hint }]) => {
    const count = scoped.filter(effect => effect.tags.includes(key)).length;
    return `<li><button class="filter-item" data-feature="${key}" aria-pressed="${state.features.has(key)}" title="${hint}"><span class="check">${icon(ICON_CHECK, 12)}</span><span class="name">${label}</span><span class="Counter">${count}</span></button></li>`;
  }).join('');
  if (CHARACTERS.length) {
    let list = $('#character-list');
    if (!list) { // added after Features, only on the pages of a pedal whose Effects List has a CHARACTER line
      const group = document.createElement('div');
      group.className = 'filter-group';
      group.innerHTML = '<h2 class="filter-heading" title="The CHARACTER line of each effect in the ZOOM Effects List">Character</h2><ul class="filter-list feature-list" id="character-list"></ul>';
      $('#feature-list').closest('.filter-group').after(group);
      list = $('#character-list');
    }
    const inScope = effects.filter(effect => matches(effect, { ignoreCharacter: true }));
    list.innerHTML = CHARACTERS.map(character => `<li><button class="filter-item" data-character="${escapeHtml(character)}" aria-pressed="${state.character === character}"><span class="check">${icon(ICON_CHECK, 12)}</span><span class="name">${escapeHtml(character)}</span><span class="Counter">${inScope.filter(effect => effect.character === character).length}</span></button></li>`).join('');
  }
}

function sorted(list) {
  if (state.sort === 'az') return [...list].sort((a, b) => a.name.localeCompare(b.name));
  if (state.sort === 'params') return [...list].sort((a, b) => b.params.length - a.params.length || a.index - b.index);
  if (state.sort === 'dsp-asc') return [...list].sort((a, b) => (a.dsp ?? Infinity) - (b.dsp ?? Infinity) || a.index - b.index);
  if (state.sort === 'dsp-desc') return [...list].sort((a, b) => (b.dsp ?? -1) - (a.dsp ?? -1) || a.index - b.index);
  return list;
}

function renderList() {
  state.visible = sorted(effects.filter(effect => matches(effect)));
  const list = $('#fx-list');
  list.dataset.view = state.view;
  $('#result-count').textContent = `${state.visible.length} ${state.visible.length === 1 ? 'effect' : 'effects'}`;

  const chips = [];
  if (state.query) chips.push(`<button class="chip" data-clear="query">“${escapeHtml(state.query)}” ${icon(ICON_X, 12)}</button>`);
  if (state.category) chips.push(`<button class="chip" data-clear="category">${CATEGORIES[state.category].label} ${icon(ICON_X, 12)}</button>`);
  if (state.character) chips.push(`<button class="chip" data-clear="character">${escapeHtml(state.character)} ${icon(ICON_X, 12)}</button>`);
  if (state.favOnly) chips.push(`<button class="chip" data-clear="favorites">Favorites ${icon(ICON_X, 12)}</button>`);
  state.features.forEach(key => chips.push(`<button class="chip" data-clear="feature" data-key="${key}">${FEATURES[key].label} ${icon(ICON_X, 12)}</button>`));
  if (chips.length > 1) chips.push('<button class="clear-link" data-clear="all">Clear filters</button>');
  $('#active-filters').innerHTML = chips.join('');

  if (!state.visible.length) {
    list.innerHTML = `<li class="blankslate">${icon(ICON_SEARCH, 24)}<h3>No effects found</h3><p>${state.favOnly && !favorites.size ? 'You have no favorites yet. Click the star of an effect to add it.' : 'Try another term or remove some filters.'}</p><button class="btn btn-sm" data-clear="all">Clear filters</button></li>`;
    return;
  }
  list.innerHTML = state.visible.map(effect => {
    const paramChips = effect.params.map(([name]) => `<span class="param-chip${state.query && name.toLowerCase().includes(state.query) ? ' hit' : ''}">${escapeHtml(name)}</span>`).join('');
    return `<li class="fx-row">${favButton(effect)}<div class="fx-link" role="link" tabindex="0" data-slug="${effect.slug}" style="--cat:${CATEGORIES[effect.category].color}">
      <img class="fx-thumb" src="${effect.image}" alt="" loading="lazy" width="56" height="70" />
      <div class="fx-main">
        <div class="fx-title"><span class="fx-name">${highlight(effect.name)}</span>${lcdBadge(effect, highlight(effect.lcd))}${categoryLabel(effect.category)}${characterLabel(effect)}</div>
        ${effect.model ? `<div class="fx-model">Model: <b>${highlight(effect.model)}</b>${modelSearchLink(effect.model)}</div>` : ''}
        <p class="fx-desc" lang="en">${highlight(effect.description)}</p>
        <div class="fx-params" aria-label="Parameters">${paramChips}</div>
      </div>
      <div class="fx-side">
        <span class="fx-num">#${String(effect.index + 1).padStart(2, '0')}</span>
        ${dspMeter(effect.dsp)}
        <span class="fx-pcount">${effect.params.length} parameters</span>
        <span class="fx-tags">${effect.tags.map(featureLabel).join('')}</span>
      </div>
    </div></li>`;
  }).join('');
  markCurrent();
}

function render() { renderFilters(); renderList(); }

// Placement tips from the advice engine
function placementTips(effect) {
  const tip = ADVICE.effectTips(effect.index);
  if (!tip) return '';
  return `<section class="detail-section">
      <h3>Placement &amp; tips</h3>
      <div class="tip-card">
        <span class="Label">${escapeHtml(tip.place)}</span>
        <p>${escapeHtml(tip.text)}</p>
        ${tip.note ? `<p>${escapeHtml(tip.note)}</p>` : ''}
        ${tip.sources.length ? `<details class="sources"><summary>Sources</summary>${tip.sources.map(src => `<a href="${src.url}" target="_blank" rel="noreferrer">${escapeHtml(src.title)}</a>`).join('')}</details>` : ''}
      </div>
    </section>`;
}

// Effect detail
const dialog = $('#fx-dialog');
// The detail is a pane next to the list: it stays open and shows the first effect when the address names none.
// The list and the arrow keys move between effects, so it has no buttons of its own.
let current = null;

function openEffect(effect) {
  current = effect;
  const pages = Math.ceil(effect.params.length / KNOBS);
  const addToPatch = effect.extra || PEDAL.noBuilder ? '' : `<a class="btn btn-sm btn-primary" href="builder.html?add=${effect.slug}">${icon(ICON_PLUS)} Add to patch</a>`;
  $('#dialog-body').innerHTML = `
    <div class="detail-head">
      <img class="fx-thumb" src="${effect.image}" alt="${escapeHtml(effect.name)} icon on the pedal display" width="96" height="120" />
      <div>
        <h2 id="dialog-title">${escapeHtml(effect.name)}</h2>
        <div class="detail-meta">${lcdBadge(effect)}${categoryLabel(effect.category)}${characterLabel(effect)}${effect.tags.map(featureLabel).join('')}</div>
        <p class="detail-desc" lang="en">${escapeHtml(effect.description)}</p>
        ${effect.model ? `<p class="detail-model">Reference model: <b>${escapeHtml(effect.model)}</b>${modelSearchLink(effect.model)}</p>` : ''}
        <div class="detail-add">${addToPatch} ${favButton(effect, true)}</div>
      </div>
    </div>
    ${PEDAL.dspPending ? `<section class="detail-section">
      <h3>DSP load</h3>
      <p>The effect ID and parameter identity are known from the experimental MS-200D+ mapping, but this pedal's DSP load has not been measured on real hardware yet. The Patch builder can export a test file, but it cannot guarantee that a two-effect combination fits.</p>
    </section>` : effect.extra && (PEDAL.idsPending || PEDAL.noBuilder) ? `<section class="detail-section">
      <h3>DSP load</h3>
      <p>${PEDAL.idsPending ? `The effect IDs and DSP loads of the ${escapeHtml(PEDAL.name.replace(/^Zoom /, ''))} are not known yet, so this page cannot estimate the load and patches cannot be built for this pedal yet.` : 'The DSP load of this effect is not known yet, so this page cannot estimate it.'}</p>
    </section>` : effect.extra ? `<section class="detail-section">
      <h3>Handy Guitar Lab add-on</h3>
      <p>This effect is downloaded to the pedal with Handy Guitar Lab (★ in the Effects List). Its effect ID and DSP load are not known yet, so the Patch builder cannot add it.</p>
    </section>` : `<section class="detail-section">
      <h3>DSP load</h3>
      <div class="dsp-card">
        ${dspMeter(effect.dsp, true)}
        <details class="dsp-note">
          <summary>How this load is estimated</summary>
        <p>Uses about <b>${dspText(effect.dsp)}</b> of the processing capacity, leaving <b>${dspText(Math.max(0, 100 - effect.dsp))}</b> for the other ${SLOTS - 1} slots of the patch${effect.dsp > 100 / SLOTS ? '' : `; up to ${Math.min(SLOTS, Math.floor(100 / effect.dsp))} copies would fit`}. Above 100% the pedal shows <code>PROCESS OVERFLOW</code> and bypasses the effects.</p>
        <p class="dsp-source">Unofficial estimate: values read from the firmware files (<a href="${FW_SOURCE_URL}" target="_blank" rel="noreferrer">zoom-zt2</a>) and calibrated against the Handy Guitar Lab "Processor" meter (within ±1% on tested patches). The sum of a patch's effects matches that meter.${PEDAL.tested ? '' : ' The calibration comes from the MS-60B+ and has not been checked on this pedal yet.'}</p>
        </details>
      </div>
    </section>`}
    ${placementTips(effect)}
    <section class="detail-section">
      <h3>${icon(ICON_SLIDERS)} Parameters <span class="Counter">${effect.params.length}</span></h3>
      <table class="ptable">
        <thead><tr><th class="pknob" title="Page · knob">Pos.</th><th>Parameter</th><th class="pdesc-col">Description</th><th>Range</th></tr></thead>
        <tbody>${effect.params.map(([name, desc, range], i) => `<tr>
          <td class="pknob">${pages > 1 ? `P${Math.floor(i / KNOBS) + 1}·` : ''}${(i % KNOBS) + 1}</td>
          <td class="pname">${escapeHtml(name)}<small lang="en">${escapeHtml(desc)}</small></td>
          <td class="pdesc" lang="en">${escapeHtml(desc)}</td>
          <td class="prange">${escapeHtml(range)}</td></tr>`).join('')}</tbody>
      </table>
      <p class="page-hint">${pages > 1 ? `On the pedal the parameters span ${pages} pages of ${KNOBS} knobs.` : `All parameters fit on the ${KNOBS} knobs of the first page.`}${effect.tags.includes('sync') ? ' The ♩ symbol means the value is synced to the tempo.' : ''}</p>
    </section>`;
  $('#dialog-body').scrollTop = 0;
  if (!dialog.open) {
    dialog.show();
    if (dialog.contains(document.activeElement)) document.activeElement.blur(); // a pane that opens by itself keeps the focus where it was
  }
  if (location.hash !== `#${effect.slug}`) history.replaceState(null, '', `#${effect.slug}`);
  markCurrent();
}

// The effect the detail shows is marked in the list
function markCurrent() {
  document.querySelectorAll('.fx-link').forEach(link => {
    const here = link.dataset.slug === current?.slug;
    link.toggleAttribute('aria-current', here);
    if (here) link.scrollIntoView({ block: 'nearest' });
  });
}

const step = delta => {
  const next = current && state.visible[state.visible.indexOf(current) + delta];
  if (next) openEffect(next);
};

// Filters and controls
const search = $('#search');
search.addEventListener('input', () => { state.query = search.value.trim().toLowerCase(); render(); });

function setFavorite(slug) {
  if (favorites.has(slug)) favorites.delete(slug); else favorites.add(slug);
  saveFavorites();
  document.querySelectorAll('[data-fav]').forEach(button => { if (button.dataset.fav === slug) button.setAttribute('aria-pressed', String(favorites.has(slug))); });
  if (state.favOnly) render(); else renderFilters();
}

document.addEventListener('click', event => {
  const fav = event.target.closest('[data-fav]');
  if (fav) { setFavorite(fav.dataset.fav); return; }
  if (event.target.closest('[data-model-search]')) return;
  if (event.target.closest('[data-favorites]')) { state.favOnly = !state.favOnly; render(); return; }
  const link = event.target.closest('.fx-link');
  if (link) {
    event.preventDefault();
    openEffect(effects.find(effect => effect.slug === link.dataset.slug));
    return;
  }
  const category = event.target.closest('[data-category]');
  if (category) {
    state.category = category.dataset.category || null;
    render();
    return;
  }
  const character = event.target.closest('[data-character]');
  if (character) {
    state.character = state.character === character.dataset.character ? null : character.dataset.character;
    render();
    return;
  }
  const feature = event.target.closest('[data-feature]');
  if (feature) {
    const key = feature.dataset.feature;
    if (state.features.has(key)) state.features.delete(key); else state.features.add(key);
    render();
    return;
  }
  const clear = event.target.closest('[data-clear]');
  if (clear) {
    const what = clear.dataset.clear;
    if (what === 'query' || what === 'all') { state.query = ''; search.value = ''; }
    if (what === 'favorites' || what === 'all') state.favOnly = false;
    if (what === 'category' || what === 'all') state.category = null;
    if (what === 'character' || what === 'all') state.character = null;
    if (what === 'feature') state.features.delete(clear.dataset.key);
    if (what === 'all') state.features.clear();
    render();
  }
});

$('#sort').addEventListener('change', event => { state.sort = event.target.value; renderList(); });
function syncViewButtons() {
  document.querySelectorAll('button[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === state.view)));
}
document.querySelectorAll('button[data-view]').forEach(button => button.addEventListener('click', () => {
  state.view = button.dataset.view;
  try { localStorage.setItem(`${PEDAL.id}-view`, state.view); } catch {}
  syncViewButtons();
  renderList();
}));

document.addEventListener('keydown', event => {
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  const card = event.target.closest('.fx-link');
  if (card && !event.target.closest('[data-model-search]') && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    openEffect(effects.find(effect => effect.slug === card.dataset.slug));
    return;
  }
  // The arrows belong to the field being typed in; elsewhere they move to the previous or next effect
  if (dialog.open && !typing) {
    if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
  }
  if (event.key === '/' && !typing) { event.preventDefault(); search.focus(); search.select(); }
  if (event.key === 'Escape' && document.activeElement === search && search.value) { search.value = ''; state.query = ''; render(); }
});

function openFromHash() {
  const slug = decodeURIComponent(location.hash.slice(1));
  const effect = effects.find(item => item.slug === slug);
  if (effect) openEffect(effect);
  else if (state.visible.length) openEffect(state.visible[0]);
}
window.addEventListener('hashchange', openFromHash);

syncViewButtons();
render();
openFromHash();
