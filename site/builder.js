// Patch builder: composes an effect chain and downloads the .zptc file (codec in zptc.js).

const STORAGE_KEY = `${PEDAL.id}-builder`;
const PARAM_BITS = [12, 12, 12, 12, 12, 8, 8, 8, 12, 12, 12, 12];

const $ = selector => document.querySelector(selector);
const escapeHtml = text => String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const icon = (paths, size = 16) => `<svg viewBox="0 0 16 16" width="${size}" height="${size}" aria-hidden="true">${paths}</svg>`;
const ICON_UP = '<path fill="currentColor" d="M3.47 7.78a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1-1.06 1.06L9 4.81v7.44a.75.75 0 0 1-1.5 0V4.81L4.53 7.78a.75.75 0 0 1-1.06 0Z"/>';
const ICON_DOWN = '<path fill="currentColor" d="M13.03 8.22a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L3.47 9.28a.75.75 0 0 1 1.06-1.06l2.97 2.97V3.75a.75.75 0 0 1 1.5 0v7.44l2.97-2.97a.75.75 0 0 1 1.06 0Z"/>';
const ICON_TRASH = '<path fill="currentColor" d="M11 1.75V3h2.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H5V1.75C5 .784 5.784 0 6.75 0h2.5C10.216 0 11 .784 11 1.75ZM4.496 6.675l.66 6.6a.25.25 0 0 0 .249.225h5.19a.25.25 0 0 0 .249-.225l.66-6.6a.75.75 0 0 1 1.492.149l-.66 6.6A1.748 1.748 0 0 1 10.595 15h-5.19a1.75 1.75 0 0 1-1.741-1.575l-.66-6.6a.75.75 0 1 1 1.492-.15ZM6.5 1.75V3h3V1.75a.25.25 0 0 0-.25-.25h-2.5a.25.25 0 0 0-.25.25Z"/>';
const ICON_CHEVRON = '<path fill="currentColor" d="M12.78 5.22a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L3.22 6.28a.75.75 0 0 1 1.06-1.06L8 8.94l3.72-3.72a.75.75 0 0 1 1.06 0Z"/>';
const ICON_SWAP = '<path fill="currentColor" d="M5.22 14.78a.75.75 0 0 0 1.06-1.06L4.56 12h8.69a.75.75 0 0 0 0-1.5H4.56l1.72-1.72a.75.75 0 0 0-1.06-1.06l-3 3a.75.75 0 0 0 0 1.06l3 3Zm5.56-6.5a.75.75 0 1 1-1.06-1.06l1.72-1.72H2.75a.75.75 0 0 1 0-1.5h8.69L9.72 2.28a.75.75 0 0 1 1.06-1.06l3 3a.75.75 0 0 1 0 1.06l-3 3Z"/>';
const ICON_PLUS = '<path fill="currentColor" d="M7.75 2a.75.75 0 0 1 .75.75V7h4.25a.75.75 0 0 1 0 1.5H8.5v4.25a.75.75 0 0 1-1.5 0V8.5H2.75a.75.75 0 0 1 0-1.5H7V2.75A.75.75 0 0 1 7.75 2Z"/>';
const ICON_STAR = '<path fill="currentColor" d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.751.751 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.751.751 0 0 1-1.088-.79l.72-4.194L.818 6.374a.751.751 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"/>';

const ICON_INFO = '<path fill="currentColor" d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.5 7.75A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75ZM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/>';
// An "i" that shows the reason of a notice when pointed at or focused (the text sits in data-tip, drawn by CSS, so it stays out of the notice text)
const infoTip = why => `<span class="info-tip" tabindex="0" role="img" aria-label="${escapeHtml(why)}" data-tip="${escapeHtml(why)}">${icon(ICON_INFO, 14)}</span>`;

// Effect metadata: catalog data + parameter codecs
const catalog = EFFECTS_DATA.map(([name, category, , description, , params], index) => ({
  index, name, category, description,
  params: params.map(([pname, desc, range], p) => ({ name: pname, desc, range, bits: PARAM_BITS[p], codec: ZPTC.codec(range, pname, name) })),
  dsp: ZPTC.effects[index].dsp ?? 0,
  lcd: ZPTC.effects[index].lcd,
  usable: ZPTC.effects[index].id !== null, // false for add-ons whose effect ID is unknown
  slug: name.toLowerCase().replace(/\+/g, '-plus-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  image: `assets/effects/fx-${String(index).padStart(3, '0')}.png`
}));
const color = fx => CATEGORIES[fx.category].color;
const categoryLabel = fx => `<span class="Label Label--cat" style="--c:${color(fx)}">${CATEGORIES[fx.category].label}</span>`;
const dspUnknown = Boolean(PEDAL.dspPending);
const pct = n => dspUnknown ? 'n/a' : `${n.toFixed(1)}%`;
const dspLevel = dsp => dsp < 10 ? 'low' : dsp < 20 ? 'mid' : dsp < 40 ? 'high' : 'max';
const totalDsp = () => state.effects.reduce((s, slot) => s + catalog[slot.index].dsp, 0);

// ---- state ------------------------------------------------------------------------------------
// Current draft (STORAGE_KEY) and saved patch library (LIBRARY_KEY), both in the browser's localStorage.
const LIBRARY_KEY = `${PEDAL.id}-library`;
const DELETED_KEY = `${PEDAL.id}-deleted`; // { patchId: ISO time } deletions waiting to reach other devices
const PEDAL_SYNC_KEY = `${PEDAL.id}-pedal-sync`; // links: { memory: { patchId, pedalName, ... } }
const PEDAL_LAST_READ_KEY = `${PEDAL.id}-usb-last-read`; // last pedal memories, saved by the Pedal manager
const PATCH_ID = /^[a-zA-Z0-9_-]{1,64}$/;
let uid = 0;
const state = { name: '', effects: [], currentId: null, _prm2: null, rightPositionRaw: null }; // effects: [{ uid, index, on, values, open }]
let libraryQuery = '';

// Patch and Advice are panes rather than separate pages: keep their collapsed state per pedal so a compact layout
// survives a reload without hiding the current patch or changing the editor state.
const BUILDER_PANELS_KEY = `${PEDAL.id}-builder-panels`;
function setupCollapsiblePanels() {
  let collapsed = {};
  try { collapsed = JSON.parse(localStorage.getItem(BUILDER_PANELS_KEY) || '{}') || {}; } catch {}
  for (const toggle of document.querySelectorAll('[data-collapse]')) {
    const name = toggle.dataset.collapse;
    const body = document.getElementById(toggle.getAttribute('aria-controls'));
    const panel = toggle.closest('[data-collapsible-panel]');
    if (!name || !body || !panel) continue;
    const label = name === 'patch' ? 'Patch' : 'Advice';
    const apply = expanded => {
      body.hidden = !expanded;
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.setAttribute('aria-label', `${expanded ? 'Collapse' : 'Expand'} ${label}`);
      toggle.title = `${expanded ? 'Collapse' : 'Expand'} ${label}`;
      panel.classList.toggle('is-collapsed', !expanded);
    };
    apply(collapsed[name] !== true);
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      apply(!expanded);
      collapsed = { ...collapsed, [name]: expanded };
      try { localStorage.setItem(BUILDER_PANELS_KEY, JSON.stringify(collapsed)); } catch {}
    });
  }
}
setupCollapsiblePanels();

// Live mode talks to the pedal's current edit buffer. It deliberately does not write a stored memory:
// parameter and ON/OFF changes are sent as editor commands, while structural changes still use Send.
const live = { allowed: false, enabled: false, connected: false, current: null, queue: new Map(), sending: false, flushTimer: 0 };
const betaEnabled = feature => window.ACCOUNT?.betaEnabled?.(feature) === true;
function setLiveAccess(me) {
  live.allowed = !!me?.signedIn && betaEnabled('live');
  const panel = $('#live-mode');
  if (panel) panel.hidden = !live.allowed;
  window.PEDALAUDITION?.setAccess(!!me?.signedIn && betaEnabled('audition'));
  if (!live.allowed) {
    live.enabled = false;
    live.queue.clear();
    window.PEDALAUDITION?.stop();
    if (live.connected) disconnectLive();
  }
}
function setLiveStatus(text, kind = '') {
  const status = $('#live-status');
  if (!status) return;
  status.textContent = text;
  status.dataset.kind = kind;
}
function liveStructureMatches() {
  if (!live.current) return false;
  const effects = live.current.decoded.effects;
  return effects.length === state.effects.length && state.effects.every((slot, i) => {
    const id = ZPTC.effects[slot.index]?.id;
    return id !== null && id !== undefined && effects[i]?.id?.toLowerCase() === `0x${id.toString(16).padStart(8, '0')}`;
  });
}
function updateLiveCompatibility() {
  if (!live.connected || !live.current) return false;
  const matches = liveStructureMatches();
  const load = $('#live-load');
  if (load) load.hidden = matches;
  if (!live.sending) setLiveStatus(matches ? 'Ready: values are live' : 'Current patch differs: load it first', matches ? 'ok' : 'danger');
  return matches;
}
function renderLiveControls() {
  $('#live-connect')?.toggleAttribute('hidden', live.connected);
  $('#live-disconnect')?.toggleAttribute('hidden', !live.connected);
  if (!live.connected) $('#live-load')?.setAttribute('hidden', '');
  const selector = $('#live-effect-slot');
  if (selector) {
    const previous = selector.value;
    selector.innerHTML = state.effects.map((slot, index) => `<option value="${liveEffectSlot(index)}">${index + 1}. ${escapeHtml(catalog[slot.index].lcd || catalog[slot.index].name)}</option>`).join('');
    if (previous && [...selector.options].some(option => option.value === previous)) selector.value = previous;
  }
  ['#live-tempo', '#live-tempo-send', '#live-routing', '#live-routing-send', '#live-r-out', '#live-r-out-send', '#live-effect-slot', '#live-effect-send', '#live-tuner-on', '#live-tuner-off', '#live-refresh-status']
    .forEach(selector => { const control = $(selector); if (control) control.disabled = !live.connected; });
}
function renderLiveSave() {
  const button = $('#live-save');
  if (!button) return;
  const valid = state.effects.length > 0 && state.name.trim() && ZPTC.NAME_CHARS.test(state.name);
  const entry = state.currentId ? findEntry(state.currentId) : null;
  const dirty = isDirty();
  button.hidden = !dirty;
  button.disabled = !valid;
  button.textContent = entry ? 'Save changes to My patches' : 'Save to My patches';
  button.title = entry ? 'Save the live-edited patch to My patches' : 'Save the live-edited patch as a new My patch';
}
function decodedToBuilderPatch(decoded) {
  const effects = decoded.effects.map(effect => {
    const index = EFFECTS_DATA.findIndex(([name]) => name === effect.effect);
    if (index < 0) throw new Error(`The current patch contains an effect not available in this builder: ${effect.effect}`);
    return {
      index,
      on: effect.on,
      values: Object.fromEntries(Object.entries(effect.params).map(([name, value]) => [name, value && typeof value === 'object' ? value.raw : value]))
    };
  });
  return {
    name: decoded.name,
    effects,
    ...(typeof decoded._prm2 === 'string' ? { _prm2: decoded._prm2 } : {}),
    ...(Number.isInteger(decoded.rightPositionRaw) ? { rightPositionRaw: decoded.rightPositionRaw } : {})
  };
}
function liveEffectSlot(effectIndex) {
  return state.effects.slice(0, effectIndex).reduce((slot, effect) => slot + (catalog[effect.index].params.length > 4 ? 2 : 1), 0);
}
function liveRawValue(parameter, value) {
  if (!parameter.codec) return Number(value) || 0;
  if (parameter.codec.kind === 'off-number' && value === 'OFF') return 0;
  return parameter.codec.encode(value);
}
function queueLiveValue(slot, parameter, raw) {
  if (!live.allowed || !live.enabled || !live.connected) return;
  if (!updateLiveCompatibility()) return;
  const key = `${slot.uid}:${parameter}`;
  live.queue.set(key, { slot, parameter, raw });
  clearTimeout(live.flushTimer);
  live.flushTimer = setTimeout(flushLiveQueue, 60);
}
async function flushLiveQueue() {
  live.flushTimer = 0;
  if (live.sending || !live.allowed || !live.enabled || !live.connected) return;
  live.sending = true;
  try {
    while (live.queue.size && live.allowed && live.enabled && live.connected) {
      if (!updateLiveCompatibility()) { live.queue.clear(); break; }
      const [key, item] = live.queue.entries().next().value;
      live.queue.delete(key);
      const effectIndex = state.effects.indexOf(item.slot);
      if (effectIndex < 0) continue;
      await PEDALMIDI.writeCurrentParameter(liveEffectSlot(effectIndex), item.parameter, item.raw);
      const effect = catalog[item.slot.index];
      setLiveStatus(`Live: ${effect.lcd} updated`, 'ok');
    }
  } catch (error) {
    live.queue.clear();
    setLiveStatus(`Live error: ${error.message}`, 'danger');
  } finally {
    live.sending = false;
  }
}
async function disconnectLive() {
  clearTimeout(live.flushTimer);
  live.flushTimer = 0;
  live.queue.clear();
  live.enabled = false;
  if (live.connected) { try { await PEDALMIDI.editorOff(); } catch {} }
  PEDALMIDI.disconnect();
  live.connected = false;
  live.current = null;
  renderLiveControls();
  setLiveStatus('Off');
}
async function connectLive() {
  if (!live.allowed) return;
  const connect = $('#live-connect');
  if (connect) connect.disabled = true;
  setLiveStatus('Connecting…');
  try {
    const ports = await PEDALMIDI.ports();
    const input = ports.inputs.find(port => /zoom/i.test(port.name || '')) || ports.inputs[0];
    const output = ports.outputs.find(port => /zoom/i.test(port.name || '')) || ports.outputs[0];
    if (!input || !output) throw new Error('No ZOOM MIDI port found. Connect the pedal first.');
    await PEDALMIDI.connect(input.id, output.id);
    await PEDALMIDI.identify();
    await PEDALMIDI.editorOn();
    const current = await PEDALMIDI.readCurrent();
    if (!current?.crcOk) throw new Error('The pedal returned the current patch with a checksum mismatch.');
    live.current = { memory: current, decoded: ZPTC.decode(current.data) };
    if (Number.isInteger(live.current.decoded.rightPositionRaw)) $('#live-r-out').value = String(live.current.decoded.rightPositionRaw);
    live.connected = true;
    live.enabled = true;
    renderLiveControls();
    updateLiveCompatibility();
  } catch (error) {
    await disconnectLive();
    setLiveStatus(error.message, 'danger');
  } finally {
    if (connect) connect.disabled = false;
  }
}

async function sendLiveCommand(command, success) {
  if (!live.connected || !live.enabled) return;
  try {
    await command();
    setLiveStatus(success, 'ok');
  } catch (error) {
    setLiveStatus(`Live error: ${error.message}`, 'danger');
  }
}

window.addEventListener('account-change', event => setLiveAccess(event.detail));
window.addEventListener('beta-change', () => setLiveAccess(window.ACCOUNT?.me));
$('#live-connect')?.addEventListener('click', () => { if (live.allowed) connectLive(); });
$('#live-disconnect')?.addEventListener('click', disconnectLive);
$('#live-load')?.addEventListener('click', () => {
  if (!live.allowed || !live.current) return;
  try {
    // Loading the pedal's current edit buffer is an explicit choice for the
    // patch already selected in My patches. Keep that identity so a later
    // Save changes updates the selected local patch instead of creating an
    // unrelated copy.
    loadPatch(decodedToBuilderPatch(live.current.decoded), state.currentId);
    updateLiveCompatibility();
  }
  catch (error) { setLiveStatus(error.message, 'danger'); }
});
window.addEventListener('pagehide', () => { if (live.connected) { PEDALMIDI.editorOff().catch(() => {}); PEDALMIDI.disconnect(); } });

function slotFor(index, values = null) {
  const fx = catalog[index];
  const defaults = Object.fromEntries(fx.params.map(p => [p.name, p.codec ? p.codec.fallback : 0]));
  return { uid: ++uid, index, on: true, values: { ...defaults, ...normalizeValues(index, values) }, open: true };
}
// Serializable patch shape: { name, effects: [{ index, on, values }] }
const validPrm2 = value => typeof value === 'string' && /^[0-9a-f]{64}$/i.test(value) ? value.toLowerCase() : null;
const validRightPositionRaw = value => Number.isInteger(value) && value >= 0 && value <= 15 ? value : null;
function linkedPedalRightPositionRaw(patchId) {
  if (!patchId) return null;
  const saved = readJson(PEDAL_SYNC_KEY, {});
  const links = saved && typeof saved.links === 'object' && !Array.isArray(saved.links) ? saved.links : {};
  const lastRead = readJson(PEDAL_LAST_READ_KEY, null);
  for (const [memory, link] of Object.entries(links)) {
    if (link?.patchId !== patchId) continue;
    for (const baseline of [link.pedalBaseline, link.libraryBaseline]) {
      if (typeof baseline !== 'string') continue;
      try {
        const raw = validRightPositionRaw(JSON.parse(baseline)?.rightPositionRaw);
        if (raw !== null) return raw;
      } catch {}
    }
    const encoded = lastRead?.memories?.[memory];
    if (!encoded) continue;
    try {
      const bytes = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
      const raw = validRightPositionRaw(ZPTC.decode(bytes).rightPositionRaw);
      if (raw !== null) return raw;
    } catch {}
  }
  return null;
}
const patchRightPositionRaw = patch => {
  if (Number.isInteger(patch?.rightPositionRaw)) return validRightPositionRaw(patch.rightPositionRaw);
  const fromPrm2 = ZPTC.rightPositionRawFromPrm2(patch?._prm2);
  return fromPrm2 !== null ? fromPrm2 : linkedPedalRightPositionRaw(patch?.id);
};
const serialize = source => ({
  name: source.name,
  effects: source.effects.map(({ index, on, values }) => ({ index, on, values: { ...values } })),
  ...(validPrm2(source._prm2) ? { _prm2: validPrm2(source._prm2) } : {}),
  ...(validRightPositionRaw(source.rightPositionRaw) !== null ? { rightPositionRaw: validRightPositionRaw(source.rightPositionRaw) } : {})
});
// Values of a replaced effect that the new effect can take over (same parameter name, valid in the new range)
function carriedValues(slot, index) {
  const old = catalog[slot.index];
  return Object.fromEntries(catalog[index].params.filter(p => p.codec && old.params.some(o => o.name === p.name && o.codec)).flatMap(p => {
    const v = slot.values[p.name];
    const c = p.codec;
    const ok = c.kind === 'enum' ? c.options.includes(v)
      : (c.kind === 'off-number' && v === 'OFF') || (typeof v === 'number' && v >= c.min && v <= c.max);
    return ok ? [[p.name, v]] : [];
  }));
}
const sameContent = (a, b) => JSON.stringify(serialize(a)) === JSON.stringify(serialize(b));
function hydrate(patch) {
  return (patch.effects || []).filter(e => e && catalog[e.index]).slice(0, ZPTC.MAX_EFFECTS)
    .map(e => ({ ...slotFor(e.index, e.values && typeof e.values === 'object' ? e.values : {}), on: e.on !== false, open: false }));
}
function save() {
  recordHistory();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...serialize(state), currentId: state.currentId })); } catch {}
}

// ---- undo / redo ------------------------------------------------------------------------------
// Every change goes through save(). Each distinct patch content is kept as a snapshot together with the saved
// patch it belonged to (so undoing never makes "Save" overwrite another patch). Changes less than 700 ms apart,
// like dragging a slider or typing a name, collapse into one undo step. The snapshots of the patch are also kept in
// sessionStorage (HISTORY_KEY: this tab only), so Undo still works after a reload; the steps of My patches are not, as an
// account sync may have changed My patches in the meantime.
const patchHistory = { undo: [], redo: [], last: null, lastChangeAt: 0, restoring: false };
const HISTORY_KEY = `${PEDAL.id}-builder-history`;
// A step of the list is either a snapshot of the patch in the editor or, for a change to My patches, { kind: 'library', label, undo, redo }
function updateHistoryButtons() {
  const back = patchHistory.undo.at(-1), forward = patchHistory.redo.at(-1);
  $('#undo').disabled = !back;
  $('#redo').disabled = !forward;
  $('#undo').title = back?.kind === 'library' ? `Undo: ${back.label} (Ctrl/⌘ + Z)` : 'Undo (Ctrl/⌘ + Z)';
  $('#redo').title = forward?.kind === 'library' ? `Redo: ${forward.label} (Shift + Ctrl/⌘ + Z)` : 'Redo (Shift + Ctrl/⌘ + Z)';
  storeHistory();
}
function storeHistory() {
  const snapshots = list => list.filter(step => step.kind !== 'library').slice(-100);
  try { sessionStorage.setItem(HISTORY_KEY, JSON.stringify({ undo: snapshots(patchHistory.undo), redo: snapshots(patchHistory.redo), last: patchHistory.last })); } catch {}
}
// At start-up, after load(): the history of this tab comes back only if the editor still holds its last patch (another
// tab or a sync may have changed it); otherwise it starts again from the patch in the editor
function restoreHistory() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(HISTORY_KEY));
    const snapshot = s => s && typeof s.content === 'string' && (s.id === null || s.id === undefined || typeof s.id === 'string');
    if (!snapshot(saved?.last) || saved.last.content !== JSON.stringify(serialize(state))) return;
    patchHistory.undo = (Array.isArray(saved.undo) ? saved.undo : []).filter(snapshot).slice(-100);
    patchHistory.redo = (Array.isArray(saved.redo) ? saved.redo : []).filter(snapshot).slice(-100);
    patchHistory.last = { content: saved.last.content, id: saved.last.id ?? null };
    updateHistoryButtons();
  } catch {}
}
// Deleting or duplicating a patch in My patches goes on the same list, so Undo and Redo take it back and forth in order with the edits
function recordLibraryStep(label, undoStep, redoStep) {
  const step = { kind: 'library', label, undo: undoStep, redo: redoStep };
  patchHistory.undo.push(step);
  if (patchHistory.undo.length > 100) patchHistory.undo.shift();
  patchHistory.redo = [];
  patchHistory.lastChangeAt = 0; // the next edit is a step of its own
  updateHistoryButtons();
  return step;
}
function recordHistory() {
  if (patchHistory.restoring) return;
  const content = JSON.stringify(serialize(state));
  if (patchHistory.last && patchHistory.last.content === content) { patchHistory.last.id = state.currentId; return; }
  const now = Date.now();
  if (patchHistory.last) {
    if (now - patchHistory.lastChangeAt > 700) { patchHistory.undo.push(patchHistory.last); if (patchHistory.undo.length > 100) patchHistory.undo.shift(); }
    patchHistory.redo = [];
  }
  patchHistory.last = { content, id: state.currentId };
  patchHistory.lastChangeAt = now;
  updateHistoryButtons();
}
function restoreSnapshot(snap) {
  const patch = JSON.parse(snap.content);
  patchHistory.restoring = true;
  state.name = patch.name;
  state.effects = hydrate(patch);
  state.currentId = snap.id;
  state._prm2 = patch._prm2 || null;
  state.rightPositionRaw = patchRightPositionRaw(patch);
  $('#patch-name').value = state.name;
  render();
  patchHistory.restoring = false;
  patchHistory.last = snap;
  patchHistory.lastChangeAt = 0;
  updateHistoryButtons();
}
function undo() {
  if (!patchHistory.undo.length) return;
  const step = patchHistory.undo.pop();
  if (step.kind === 'library') { patchHistory.redo.push(step); step.undo(); updateHistoryButtons(); return; }
  patchHistory.redo.push(patchHistory.last);
  restoreSnapshot(step);
}
function redo() {
  if (!patchHistory.redo.length) return;
  const step = patchHistory.redo.pop();
  if (step.kind === 'library') { patchHistory.undo.push(step); step.redo(); updateHistoryButtons(); return; }
  patchHistory.undo.push(patchHistory.last);
  restoreSnapshot(step);
}
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!saved) return;
    state.name = typeof saved.name === 'string' ? saved.name : '';
    state.effects = hydrate(saved);
    state.currentId = saved.currentId ?? null;
    state._prm2 = typeof saved._prm2 === 'string' ? saved._prm2 : null;
    state.rightPositionRaw = patchRightPositionRaw({ ...saved, id: saved.currentId });
  } catch {}
}

// ---- library ----------------------------------------------------------------------------------
let storageOk = true;
function readLibrary() {
  try { const list = JSON.parse(localStorage.getItem(LIBRARY_KEY) || '[]'); return Array.isArray(list) ? list.map(normalizeLibraryEntry).filter(Boolean) : []; }
  catch { storageOk = false; return []; }
}
const readJson = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
function pedalMemoryNames() {
  const names = {};
  const saved = readJson(PEDAL_LAST_READ_KEY, null);
  for (const [memory, value] of Object.entries(saved?.memories || {})) {
    if (!value) continue;
    try {
      const bytes = Uint8Array.from(atob(value), ch => ch.charCodeAt(0));
      names[memory] = ZPTC.decode(bytes).name;
    } catch {}
  }
  return names;
}
function linkedPedalMemories(patchId) {
  const saved = readJson(PEDAL_SYNC_KEY, {});
  const names = pedalMemoryNames();
  return Object.entries(saved?.links && typeof saved.links === 'object' ? saved.links : {})
    .filter(([, link]) => link?.patchId === patchId)
    .map(([memory, link]) => ({ memory: Number(memory), name: link.pedalName || names[memory] || `Memory ${memory}` }))
    .filter(item => Number.isInteger(item.memory))
    .sort((a, b) => a.memory - b.memory);
}
const readDeleted = () => { const d = readJson(DELETED_KEY, {}); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; };
function storeLibrary(list, deleted = readDeleted()) {
  try { localStorage.setItem(LIBRARY_KEY, JSON.stringify(list)); localStorage.setItem(DELETED_KEY, JSON.stringify(deleted)); storageOk = true; return true; }
  catch { storageOk = false; notify('danger', 'Cannot save: this browser does not allow this site to store data.'); return false; }
}
// Every change by the user goes through here: removed patches are remembered as deletions so a sync can delete them elsewhere.
function writeLibrary(list) {
  const now = new Date().toISOString();
  const deleted = readDeleted();
  const ids = new Set(list.map(e => e.id));
  readLibrary().forEach(e => { if (!ids.has(e.id)) deleted[e.id] = now; });
  list.forEach(e => { if (deleted[e.id]) { delete deleted[e.id]; e.updatedAt = now; } }); // restored after a deletion: counts as a new edit
  if (!storeLibrary(list, deleted)) return false;
  if (typeof ACCOUNT !== 'undefined') ACCOUNT.changed();
  return true;
}
const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const findEntry = id => readLibrary().find(entry => entry.id === id);
function uniqueName(name, list, ignoreId = null) {
  const taken = new Set(list.filter(e => e.id !== ignoreId).map(e => e.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let i = 2; ; i++) {
    const suffix = ` ${i}`;
    const candidate = name.slice(0, 28 - suffix.length) + suffix;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}
// Where the patch plugs in ('amp' | 'mixer' | null), remembered with each saved patch
const validOutput = value => (value === 'amp' || value === 'mixer') ? value : null;
function normalizeLibraryEntry(entry) {
  if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !PATCH_ID.test(entry.id) || typeof entry.name !== 'string' || !Array.isArray(entry.effects)) return null;
  const effects = entry.effects.filter(effect => effect && catalog[effect.index]).slice(0, ZPTC.MAX_EFFECTS).map(effect => ({
    index: effect.index,
    on: effect.on !== false,
    values: normalizeValues(effect.index, effect.values)
  }));
  const updatedAt = typeof entry.updatedAt === 'string' && Number.isFinite(Date.parse(entry.updatedAt))
    ? entry.updatedAt
    : new Date(0).toISOString();
  return {
    id: entry.id, name: entry.name.slice(0, 28), favorite: entry.favorite === true, output: validOutput(entry.output), effects, updatedAt,
    ...(validPrm2(entry._prm2) ? { _prm2: validPrm2(entry._prm2) } : {}),
    ...(patchRightPositionRaw(entry) !== null ? { rightPositionRaw: patchRightPositionRaw(entry) } : {})
  };
}
function normalizeValues(index, values) {
  const source = values && typeof values === 'object' && !Array.isArray(values) ? values : {};
  return Object.fromEntries(catalog[index].params.flatMap(p => {
    const value = source[p.name];
    if (value === undefined || value === null) return [];
    if (!p.codec) {
      const raw = Math.round(Number(value));
      return Number.isFinite(raw) ? [[p.name, Math.max(0, Math.min(2 ** p.bits - 1, raw))]] : [];
    }
    const c = p.codec;
    if (c.kind === 'enum') return c.options.includes(value) ? [[p.name, value]] : [];
    if (c.kind === 'off-number' && String(value).toUpperCase() === 'OFF') return [[p.name, 'OFF']];
    const number = Number(value);
    const validStep = Number.isFinite(number) && number >= c.min && number <= c.max && Math.abs((number - c.min) / c.step - Math.round((number - c.min) / c.step)) < 1e-9;
    return validStep ? [[p.name, number]] : [];
  }));
}
function addToLibrary(patch, list = readLibrary()) {
  const entry = { id: newId(), ...serialize(patch), favorite: patch.favorite === true, output: validOutput(patch.output), name: uniqueName(patch.name || 'PATCH', list), updatedAt: new Date().toISOString() };
  list.unshift(entry);
  return entry;
}
function isDirty() {
  if (!state.currentId) return state.effects.length > 0;
  const entry = findEntry(state.currentId);
  return !entry || !sameContent(state, entry);
}

// ---- chain ------------------------------------------------------------------------------------
function paramControl(slot, p) {
  const value = slot.values[p.name];
  const id = `p-${slot.uid}-${p.name.replace(/[^a-z0-9]/gi, '')}`;
  const c = p.codec;
  let control;
  let shown = value;
  if (!c) {
    control = `<input class="form-control form-control--sm" type="number" id="${id}" min="0" max="${2 ** p.bits - 1}" step="1" value="${escapeHtml(value)}" data-raw="1" />`;
    shown = `raw ${value}`;
  } else if (c.kind === 'enum') {
    control = `<select class="form-control form-control--sm" id="${id}">${c.options.map(o => `<option${o === value ? ' selected' : ''}>${escapeHtml(o)}</option>`).join('')}</select>`;
  } else {
    const isOff = c.kind === 'off-number';
    const min = isOff ? c.min - 1 : c.min;
    const current = isOff && value === 'OFF' ? min : value;
    control = `<input type="range" class="slider" id="${id}" min="${min}" max="${c.max}" step="${c.step}" value="${escapeHtml(current)}" ${isOff ? 'data-off="1"' : ''} />`;
    shown = isOff && value === 'OFF' ? 'OFF' : c.label ? c.label(value) : c.step < 1 ? Number(value).toFixed(1) : value;
  }
  const badge = !c ? '<span class="Label Label--attention" title="Format not decoded yet: enter the stored value">raw</span>'
    : !c.verified ? '<span class="Label Label--attention" title="Encoding inferred by analogy: check the value on the pedal">unverified</span>' : '';
  return `<div class="param" title="${escapeHtml(p.desc)}">
    <label class="param-head" for="${id}"><code>${escapeHtml(p.name)}</code><span class="param-val">${escapeHtml(shown)}</span></label>
    ${control}
    <div class="param-foot"><span>${escapeHtml(p.range)}</span>${badge}</div>
  </div>`;
}

function renderChain() {
  const list = $('#chain-list');
  const n = state.effects.length;
  $('#chain-count').textContent = `${n} / ${ZPTC.MAX_EFFECTS}`;
  $('#add-effect').disabled = n >= ZPTC.MAX_EFFECTS;
  if (!n) {
    list.innerHTML = `<li class="blankslate"><h3>Empty patch</h3><p>Add the first effect: the signal flows from the top (INPUT) to the bottom (OUTPUT).</p><button class="btn btn-sm" data-action="open-picker">${icon(ICON_PLUS)} Add effect</button></li>`;
    return;
  }
  list.innerHTML = state.effects.map((slot, i) => {
    const fx = catalog[slot.index];
    return `<li class="chain-item${slot.on ? '' : ' is-off'}" data-uid="${slot.uid}" style="--c:${color(fx)}">
      <div class="chain-head">
        <button class="chain-grip" data-grip aria-label="Drag to reorder ${escapeHtml(fx.name)}" title="Drag to reorder" tabindex="-1"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M5 3a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm6 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2ZM5 7a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm6 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm-6 4a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm6 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z"/></svg></button>
        <span class="chain-slot">${i + 1}</span>
        <img class="fx-thumb" src="${fx.image}" alt="" width="40" height="50" />
        <button class="chain-title" data-action="toggle-open" aria-expanded="${slot.open}">
          <span class="chain-name">${escapeHtml(fx.name)}</span>
          <span class="chain-meta">${categoryLabel(fx)}<span class="dsp-inline" data-level="${dspLevel(fx.dsp)}">${dspUnknown ? '2-effect capacity' : `DSP ${pct(fx.dsp)}`}</span></span>
        </button>
        <div class="chain-actions">
          <label class="switch" title="Effect ${slot.on ? 'on' : 'off'}"><input type="checkbox" data-action="toggle-on" ${slot.on ? 'checked' : ''} /><span></span><b>${slot.on ? 'ON' : 'OFF'}</b></label>
          <button class="btn btn-sm btn-icon" data-action="up" ${i === 0 ? 'disabled' : ''} aria-label="Move towards the input" title="Move up">${icon(ICON_UP)}</button>
          <button class="btn btn-sm btn-icon" data-action="down" ${i === n - 1 ? 'disabled' : ''} aria-label="Move towards the output" title="Move down">${icon(ICON_DOWN)}</button>
          <button class="btn btn-sm btn-icon" data-action="replace" aria-label="Replace ${escapeHtml(fx.name)}" title="Replace with another effect">${icon(ICON_SWAP)}</button>
          <button class="btn btn-sm btn-icon btn-danger" data-action="remove" aria-label="Remove ${escapeHtml(fx.name)}" title="Remove">${icon(ICON_TRASH)}</button>
          <button class="btn btn-sm btn-icon btn-invisible chain-chevron" data-action="toggle-open" aria-expanded="${slot.open}" aria-label="Show parameters">${icon(ICON_CHEVRON)}</button>
        </div>
      </div>
      ${slot.open ? `<div class="param-grid">${fx.params.map(p => paramControl(slot, p)).join('')}</div>` : ''}
    </li>`;
  }).join('');
}

// ---- summary ----------------------------------------------------------------------------------
function buildSpec(source = state) {
  return {
    name: source.name,
    ...(validPrm2(source._prm2) ? { _prm2: validPrm2(source._prm2), _prm2Refresh: true } : {}),
    ...(validRightPositionRaw(source.rightPositionRaw) !== null ? { rightPositionRaw: validRightPositionRaw(source.rightPositionRaw) } : {}),
    effects: source.effects.map(slot => {
      const fx = catalog[slot.index];
      const params = Object.fromEntries(fx.params.map(p => [p.name, p.codec ? slot.values[p.name] : { raw: Number(slot.values[p.name]) || 0 }]));
      return { effect: fx.name, on: slot.on, params };
    })
  };
}

function renderSummary() {
  const total = totalDsp();
  const scale = Math.max(100, total);
  const patchTitle = $('#patch-title');
  if (patchTitle) {
    const title = state.name.trim() || 'Untitled patch';
    patchTitle.textContent = title;
    patchTitle.title = title;
  }
  const totalEl = $('#dsp-total');
  totalEl.textContent = dspUnknown ? `${state.effects.length} / ${ZPTC.MAX_EFFECTS}` : pct(total);
  totalEl.dataset.level = dspUnknown ? 'near' : total > 100 ? 'over' : total > 95 ? 'near' : 'ok';
  const rOutField = $('#r-out-field');
  const rOutValue = $('#r-out-position');
  if (rOutField && rOutValue) {
    const raw = state.effects.length ? validRightPositionRaw(state.rightPositionRaw) : null;
    rOutField.hidden = raw === null;
    rOutValue.innerHTML = raw === null ? '' : Array.from({ length: 16 }, (_, value) =>
      `<option value="${value}">${escapeHtml(ZPTC.rightPositionOptionLabel(value, state.effects.length))}</option>`
    ).join('');
    if (raw !== null) rOutValue.value = String(raw);
  }
  $('#dsp-stack').hidden = dspUnknown;
  $('#dsp-legend').hidden = dspUnknown;
  $('#dsp-stack').innerHTML = state.effects.map(slot => {
    const fx = catalog[slot.index];
    return `<span style="--c:${color(fx)};width:${fx.dsp / scale * 100}%" title="${escapeHtml(fx.name)} ${pct(fx.dsp)}"></span>`;
  }).join('') + (total > 100 ? `<i class="dsp-limit" style="left:${100 / scale * 100}%"></i>` : '');
  $('#dsp-legend').innerHTML = state.effects.map(slot => {
    const fx = catalog[slot.index];
    return `<li><span class="dot" style="--c:${color(fx)}"></span><span class="name">${escapeHtml(fx.lcd)}</span><span class="val">${pct(fx.dsp)}</span></li>`;
  }).join('') + (state.effects.length ? `<li class="free"><span class="dot"></span><span class="name">Free</span><span class="val">${pct(Math.max(0, 100 - total))}</span></li>` : '');

  const notices = [];
  if (dspUnknown) notices.push(['muted', `The MS-200D+ supports up to ${ZPTC.MAX_EFFECTS} effects per patch. No official percentage DSP meter is documented for this pedal.`, 'The builder enforces the documented two-effect limit; it does not estimate an internal processor percentage.']);
  const nameOk = state.name.trim() && ZPTC.NAME_CHARS.test(state.name);
  if (!state.effects.length) notices.push(['muted', 'Add at least one effect.']);
  if (!state.name.trim()) notices.push(['muted', 'Give the patch a name.']);
  else if (!ZPTC.NAME_CHARS.test(state.name)) notices.push(['danger', 'The name contains characters the pedal does not accept.']);
  const unverified = [];
  const raw = [];
  state.effects.forEach(slot => catalog[slot.index].params.forEach(p => {
    if (!p.codec) raw.push(`${catalog[slot.index].lcd} ${p.name}`);
    else if (!p.codec.verified) unverified.push(`${catalog[slot.index].lcd} ${p.name}`);
  }));
  if (unverified.length) notices.push(['attention', `Check on the pedal: ${unverified.join(', ')}.`,
    'These parameters use an encoding inferred by analogy with similar ones, not yet confirmed on a pedal. After loading the patch, check their values on the pedal.']);
  if (raw.length) notices.push(['attention', `Raw values (format not decoded): ${raw.join(', ')}.`,
    'The builder does not know yet how the pedal shows these values, so it asks for the stored value (raw) instead of the value shown on the pedal.']);
  $('#notices').innerHTML = notices.map(([kind, text, why]) => `<li class="notice notice--${kind}">${why ? infoTip(why) : ''}<span>${escapeHtml(text)}</span></li>`).join('');
  $('#download').disabled = !state.effects.length || !nameOk || total > 100;
  $('#patch-name').classList.toggle('is-invalid', Boolean(state.name) && !ZPTC.NAME_CHARS.test(state.name));
  renderSaveState();
  renderAdvice();
}

const formatDate = iso => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'unknown date' : date.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};
function renderSaveState() {
  const entry = state.currentId ? findEntry(state.currentId) : null;
  if (state.currentId && !entry) state.currentId = null;
  const dirty = isDirty();
  const canSave = state.effects.length > 0 && state.name.trim() && ZPTC.NAME_CHARS.test(state.name);
  const saveable = !!canSave && !(entry && !dirty); // something to save: a new patch, or changes to a saved one
  $('#save-patch').disabled = !saveable;
  $('#save-patch').classList.toggle('btn-primary', saveable); // green only while there is something to save
  $('#save-as-new').hidden = !entry;
  $('#save-label').textContent = entry ? (dirty ? 'Save changes' : 'Saved') : 'Save';
  $('#save-status').innerHTML = !storageOk ? '<span class="status status--danger">Saving is not available in this browser</span>'
    : entry ? `<span class="status ${dirty ? 'status--attention' : 'status--ok'}">${dirty ? 'Unsaved changes' : `Modified ${formatDate(entry.updatedAt)}`}</span>`
    : state.effects.length ? '<span class="status status--attention">Patch not saved yet</span>' : '';
  $('#save-info').hidden = !entry && !$('#save-status').innerHTML; // nothing to show: no empty row between the buttons and Advice
  renderLiveSave();
}

function renderLibrary() {
  const list = readLibrary();
  const query = libraryQuery.trim().toLocaleLowerCase();
  const ordered = [...list].sort((a, b) => Number(b.favorite) - Number(a.favorite));
  const visible = ordered.filter(entry => {
    if (!query) return true;
    const chain = entry.effects.map(effect => catalog[effect.index]?.name || catalog[effect.index]?.lcd || '').join(' ');
    return `${entry.name} ${chain}`.toLocaleLowerCase().includes(query);
  });
  $('#library-count').textContent = list.length;
  $('#library-list').innerHTML = visible.length ? visible.map(entry => {
    const effects = entry.effects.filter(e => catalog[e.index]);
    const dsp = effects.reduce((s, e) => s + catalog[e.index].dsp, 0);
    const chain = effects.map(e => catalog[e.index].lcd).join(' → ');
    const linked = linkedPedalMemories(entry.id);
    const linkTitle = linked.length
      ? `Linked to ${linked.map(item => `pedal patch “${item.name}” in memory ${item.memory}`).join('; ')}`
      : '';
    return `<li class="library-item${entry.id === state.currentId ? ' is-current' : ''}" data-id="${escapeHtml(entry.id)}">
      <button class="library-open" data-lib="open" title="Open in the builder">
        <span class="library-name">${escapeHtml(entry.name)}${linked.length ? `<span class="library-linked" role="img" aria-label="${escapeHtml(linkTitle)}" title="${escapeHtml(linkTitle)}">↔</span>` : ''}</span>
        <span class="library-chain">${escapeHtml(chain || '—')}</span>
        <span class="library-meta">${effects.length} effects · DSP ${pct(dsp)}${entry.output ? ` · ${entry.output === 'amp' ? PEDAL.amp.toLowerCase() : 'mixer'}` : ''} · Modified ${formatDate(entry.updatedAt)}</span>
      </button>
      <div class="library-tools">
        <button class="btn btn-sm btn-icon btn-invisible library-favorite${entry.favorite ? ' is-favorite' : ''}" data-lib="favorite" aria-pressed="${entry.favorite}" aria-label="${entry.favorite ? 'Remove' : 'Add'} ${escapeHtml(entry.name)} ${entry.favorite ? 'from' : 'to'} favourites" title="${entry.favorite ? 'Remove from favourites' : 'Add to favourites'}">${icon(ICON_STAR)}</button>
        <button class="btn btn-sm library-text" data-lib="text" title="Export readable .txt" aria-label="Export ${escapeHtml(entry.name)} as readable text">TXT</button>
        <button class="btn btn-sm btn-icon btn-invisible" data-lib="download" title="Download .zptc" aria-label="Download ${escapeHtml(entry.name)} as .zptc" ${dsp > 100 || !effects.length ? 'disabled' : ''}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M2.75 14A1.75 1.75 0 0 1 1 12.25v-2.5a.75.75 0 0 1 1.5 0v2.5c0 .138.112.25.25.25h10.5a.25.25 0 0 0 .25-.25v-2.5a.75.75 0 0 1 1.5 0v2.5A1.75 1.75 0 0 1 13.25 14Z"/><path fill="currentColor" d="M7.25 7.689V2a.75.75 0 0 1 1.5 0v5.689l1.97-1.969a.75.75 0 1 1 1.06 1.06l-3.25 3.25a.75.75 0 0 1-1.06 0L4.22 6.78a.75.75 0 1 1 1.06-1.06l1.97 1.969Z"/></svg></button>
        <button class="btn btn-sm btn-icon btn-invisible" data-lib="duplicate" title="Duplicate" aria-label="Duplicate ${escapeHtml(entry.name)}"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M0 6.75C0 5.784.784 5 1.75 5h1.5a.75.75 0 0 1 0 1.5h-1.5a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-1.5a.75.75 0 0 1 1.5 0v1.5A1.75 1.75 0 0 1 9.25 16h-7.5A1.75 1.75 0 0 1 0 14.25Z"/><path fill="currentColor" d="M5 1.75C5 .784 5.784 0 6.75 0h7.5C15.216 0 16 .784 16 1.75v7.5A1.75 1.75 0 0 1 14.25 11h-7.5A1.75 1.75 0 0 1 5 9.25Zm1.75-.25a.25.25 0 0 0-.25.25v7.5c0 .138.112.25.25.25h7.5a.25.25 0 0 0 .25-.25v-7.5a.25.25 0 0 0-.25-.25Z"/></svg></button>
        <button class="btn btn-sm btn-icon btn-invisible btn-danger" data-lib="delete" title="Delete" aria-label="Delete ${escapeHtml(entry.name)}">${icon(ICON_TRASH)}</button>
      </div>
    </li>`;
  }).join('') : list.length && query
    ? `<li class="library-empty">No patches match <b>${escapeHtml(libraryQuery.trim())}</b>.</li>`
    : '<li class="library-empty">No saved patches yet. Build a chain and press <b>Save</b>, or import some <code>.zptc</code> files.</li>';
  $('#export-library').disabled = !list.length;
  $('#compare-open').disabled = list.length + (state.effects.length ? 1 : 0) < 2;
}

function render() { renderChain(); renderSummary(); renderLibrary(); save(); updateLiveCompatibility(); renderLiveControls(); }
let editorRenderFrame = 0;
let editorSaveTimer = 0;
function scheduleEditorUpdate() {
  if (!editorRenderFrame) editorRenderFrame = requestAnimationFrame(() => { editorRenderFrame = 0; renderSummary(); });
  clearTimeout(editorSaveTimer);
  editorSaveTimer = setTimeout(() => { editorSaveTimer = 0; save(); }, 250);
}
// Rendering rebuilds the chain, so keyboard focus is put back on the same control of the same effect.
const announce = text => { $('#sr-status').textContent = ''; setTimeout(() => { $('#sr-status').textContent = text; }, 50); };
function renderKeepingFocus(uid, action) {
  render();
  const item = $('#chain-list').querySelector(`.chain-item[data-uid="${uid}"]`);
  if (!item) return;
  const control = item.querySelector(`[data-action="${action}"]:not([disabled])`)
    ?? item.querySelector('[data-action="up"]:not([disabled]), [data-action="down"]:not([disabled])');
  control?.focus();
}
const notify = (kind, text) => $('#notices').insertAdjacentHTML('afterbegin', `<li class="notice notice--${kind}">${escapeHtml(text)}</li>`);

// ---- chain interactions -----------------------------------------------------------------------
$('#chain-list').addEventListener('click', event => {
  const button = event.target.closest('[data-action]');
  if (!button || button.dataset.action === 'toggle-on') return;
  if (button.dataset.action === 'open-picker') { openPicker(); return; }
  const item = button.closest('.chain-item');
  const i = state.effects.findIndex(slot => slot.uid === Number(item.dataset.uid));
  const slot = state.effects[i];
  if (button.dataset.action === 'replace') { openPicker(slot); return; }
  switch (button.dataset.action) {
    case 'up': [state.effects[i - 1], state.effects[i]] = [state.effects[i], state.effects[i - 1]]; break;
    case 'down': [state.effects[i + 1], state.effects[i]] = [state.effects[i], state.effects[i + 1]]; break;
    case 'remove': state.effects.splice(i, 1); break;
    case 'toggle-open': slot.open = !slot.open; break;
    default: return;
  }
  const action = button.dataset.action;
  if (action === 'remove') {
    announce(`${catalog[slot.index].name} removed`);
    render();
    $('#chain-list').querySelector('[data-action="remove"], [data-action="open-picker"]')?.focus();
    return;
  }
  if (action === 'up' || action === 'down') announce(`${catalog[slot.index].name} moved to position ${state.effects.indexOf(slot) + 1} of ${state.effects.length}`);
  renderKeepingFocus(slot.uid, action);
});

$('#chain-list').addEventListener('change', event => {
  if (event.target.dataset.action !== 'toggle-on') return;
  const slot = state.effects.find(s => s.uid === Number(event.target.closest('.chain-item').dataset.uid));
  slot.on = event.target.checked;
  queueLiveValue(slot, 0, slot.on ? 1 : 0);
  render();
  $('#chain-list').querySelector(`.chain-item[data-uid="${slot.uid}"] [data-action="toggle-on"]`)?.focus();
});

$('#chain-list').addEventListener('input', event => {
  const input = event.target;
  const card = input.closest('.param');
  if (!card) return;
  const slot = state.effects.find(s => s.uid === Number(input.closest('.chain-item').dataset.uid));
  const name = card.querySelector('code').textContent;
  const p = catalog[slot.index].params.find(param => param.name === name);
  let value = input.value;
  let shown = value;
  if (input.dataset.raw) { value = Math.max(0, Math.min(2 ** p.bits - 1, Math.round(Number(value) || 0))); shown = `raw ${value}`; }
  else if (input.type === 'range') {
    value = Number(value);
    if (input.dataset.off && value < p.codec.min) { value = 'OFF'; shown = 'OFF'; }
    else shown = p.codec.label ? p.codec.label(value) : p.codec.step < 1 ? value.toFixed(1) : value;
  }
  slot.values[name] = value;
  card.querySelector('.param-val').textContent = shown;
  try { queueLiveValue(slot, catalog[slot.index].params.indexOf(p) + 2, liveRawValue(p, value)); }
  catch (error) { setLiveStatus(`Live error: ${error.message}`, 'danger'); }
  scheduleEditorUpdate();
});

$('#patch-name').addEventListener('input', event => { state.name = event.target.value; scheduleEditorUpdate(); });
$('#r-out-position')?.addEventListener('change', event => {
  state.rightPositionRaw = validRightPositionRaw(Number(event.target.value));
  scheduleEditorUpdate();
  const label = ZPTC.rightPositionLabel(state.rightPositionRaw, state.effects.length);
  announce(label ? `R OUT set to ${label}` : `R OUT raw value set to ${state.rightPositionRaw}`);
});
const confirmDiscard = async () => !isDirty() || !state.effects.length
  || DIALOGS.confirm({ title: 'Unsaved changes', text: 'The current patch has unsaved changes. Continue and lose them?', ok: 'Lose the changes', cancel: 'Keep editing', danger: true });
function loadPatch(patch, currentId = null) {
  endPedalEdit(); // another patch replaces the one being edited for the pedal
  state.name = patch.name;
  state.effects = hydrate(patch);
  state.currentId = currentId;
  state._prm2 = typeof patch._prm2 === 'string' ? patch._prm2 : null;
  state.rightPositionRaw = patchRightPositionRaw(patch);
  $('#patch-name').value = patch.name;
  render();
}
$('#clear-chain').addEventListener('click', async () => {
  if (!await confirmDiscard()) return;
  loadPatch({ name: '', effects: [] });
  $('#patch-name').focus();
});

// ---- drag to reorder ----------------------------------------------------------------------------
// Pointer events cover mouse, pen and touch; the grip handle is the only drag source, so scrolling still works.
{
  const list = $('#chain-list');
  let drag = null;
  // The chain is a row on wide screens (pedalboard) and a column on narrow ones: follow the layout direction
  const isRow = () => { const style = getComputedStyle(list); return style.display === 'flex' && style.flexDirection === 'row'; };
  const targetIndex = event => {
    const others = [...list.querySelectorAll('.chain-item')].filter(item => item !== drag.item);
    return others.filter(item => { const r = item.getBoundingClientRect(); return drag.row ? event.clientX > r.left + r.width / 2 : event.clientY > r.top + r.height / 2; }).length;
  };
  const clearMarks = () => list.querySelectorAll('.drop-before, .drop-after').forEach(el => el.classList.remove('drop-before', 'drop-after'));
  list.addEventListener('pointerdown', event => {
    const grip = event.target.closest('[data-grip]');
    if (!grip || event.button > 0) return;
    const item = grip.closest('.chain-item');
    drag = { item, from: state.effects.findIndex(s => String(s.uid) === item.dataset.uid), startX: event.clientX, startY: event.clientY, row: isRow(), to: null };
    grip.setPointerCapture(event.pointerId);
    item.classList.add('is-dragging');
    event.preventDefault();
  });
  list.addEventListener('pointermove', event => {
    if (!drag) return;
    drag.item.style.transform = drag.row ? `translateX(${event.clientX - drag.startX}px)` : `translateY(${event.clientY - drag.startY}px)`;
    drag.to = targetIndex(event);
    clearMarks();
    const others = [...list.querySelectorAll('.chain-item')].filter(item => item !== drag.item);
    if (drag.to < others.length) others[drag.to].classList.add('drop-before'); else others.at(-1)?.classList.add('drop-after');
  });
  const finish = event => {
    if (!drag) return;
    const { from, to } = drag;
    drag = null;
    clearMarks();
    if (event.type !== 'pointercancel' && to !== null && to !== from) {
      const [moved] = state.effects.splice(from, 1);
      state.effects.splice(to, 0, moved);
    }
    render();
  };
  list.addEventListener('pointerup', finish);
  list.addEventListener('pointercancel', finish);
}

// ---- compare two patches ------------------------------------------------------------------------
{
  const dialog = $('#compare');
  const sources = () => {
    const list = readLibrary().map(entry => ({ key: entry.id, label: entry.name, effects: entry.effects.filter(e => catalog[e.index]) }));
    if (state.effects.length) list.unshift({ key: '__editor', label: `${state.name.trim() || 'Untitled'} (editor)`, effects: serialize(state).effects });
    return list;
  };
  // Longest common subsequence of effect indexes keeps the same effects on one row, even when others move around it
  function align(a, b) {
    const t = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i].index === b[j].index ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
    const rows = [];
    let i = 0, j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i].index === b[j].index) rows.push({ a: a[i++], b: b[j++] });
      else if (j >= b.length || (i < a.length && t[i + 1][j] >= t[i][j + 1])) rows.push({ a: a[i++] });
      else rows.push({ b: b[j++] });
    }
    return rows;
  }
  const fmt = v => (v === undefined || v === null || v === '') ? '—' : String(v);
  function diffs(row) {
    const fx = catalog[(row.a || row.b).index];
    const list = [];
    if ((row.a.on !== false) !== (row.b.on !== false)) list.push({ name: 'State', a: row.a.on !== false ? 'ON' : 'OFF', b: row.b.on !== false ? 'ON' : 'OFF' });
    fx.params.forEach(p => { const x = row.a.values?.[p.name], y = row.b.values?.[p.name]; if (fmt(x) !== fmt(y)) list.push({ name: p.name, a: fmt(x), b: fmt(y) }); });
    return list;
  }
  const cell = (slot, changes, side, n) => {
    if (!slot) return '<div class="cmp-cell cmp-empty">—</div>';
    const fx = catalog[slot.index];
    return `<div class="cmp-cell" style="--c:${color(fx)}">
      <img class="fx-thumb" src="${fx.image}" alt="" width="32" height="40" />
      <div class="cmp-main"><strong>${escapeHtml(fx.name)}</strong>${slot.on === false ? ' <span class="Label">OFF</span>' : ''}
        ${changes ? changes.map(c => `<div class="cmp-chg"><span>${escapeHtml(c.name)}</span> <b>${escapeHtml(c[side])}</b><button class="cmp-copy" data-cmp-copy="${side}" data-row="${n}" data-param="${escapeHtml(c.name)}" title="Copy this value to the ${side === 'a' ? 'right' : 'left'} patch" aria-label="Copy ${escapeHtml(c.name)} to patch ${side === 'a' ? 'B' : 'A'}">${side === 'a' ? '→' : '←'}</button></div>`).join('') : ''}</div>
    </div>`;
  };
  const dspOf = effects => effects.reduce((sum, e) => sum + catalog[e.index].dsp, 0);
  function renderCompare() {
    const list = sources();
    const a = list.find(s => s.key === $('#compare-a').value), b = list.find(s => s.key === $('#compare-b').value);
    if (!a || !b) { $('#compare-body').innerHTML = '<p class="muted">Pick two patches.</p>'; return; }
    const rows = align(a.effects, b.effects).map((row, n) => {
      if (!row.a || !row.b) return `<div class="cmp-row cmp-only-${row.a ? 'a' : 'b'}">${cell(row.a, null, 'a')}${cell(row.b, null, 'b')}</div>`;
      const changes = diffs(row);
      return `<div class="cmp-row ${changes.length ? 'cmp-diff' : 'cmp-same'}">${cell(row.a, changes.length ? changes : null, 'a', n)}${cell(row.b, changes.length ? changes : null, 'b', n)}</div>`;
    });
    const same = rows.every(r => r.includes('cmp-same'));
    $('#compare-body').innerHTML = `
      <div class="cmp-head">${[a, b].map(side => `<div><b>${escapeHtml(side.label)}</b><span>${side.effects.length} effects · DSP ${pct(dspOf(side.effects))}</span>${side.key === '__editor' ? '' : `<button class="btn btn-sm" data-cmp-open="${side.key}">Open in editor</button>`}</div>`).join('')}</div>
      ${same && rows.length ? '<p class="cmp-note">The two patches are identical.</p>' : ''}${rows.join('') || '<p class="muted">Both patches are empty.</p>'}`;
  }
  function openCompare() {
    const list = sources();
    const options = list.map(s => `<option value="${s.key}">${escapeHtml(s.label)}</option>`).join('');
    $('#compare-a').innerHTML = options; $('#compare-b').innerHTML = options;
    $('#compare-a').value = list[0].key;
    $('#compare-b').value = list[1].key;
    renderCompare();
    dialog.showModal();
  }
  $('#compare-open').addEventListener('click', openCompare);
  $('#compare-close').addEventListener('click', () => dialog.close());
  // Copy one changed value (or the ON/OFF state) from one side of a row to the other, in the editor or in a saved patch
  function copyValue(from, rowIndex, param) {
    const list = sources();
    const sides = { a: list.find(s => s.key === $('#compare-a').value), b: list.find(s => s.key === $('#compare-b').value) };
    const to = from === 'a' ? 'b' : 'a';
    const row = align(sides.a.effects, sides.b.effects)[rowIndex];
    if (!row?.a || !row?.b) return;
    const source = row[from];
    const position = sides[to].effects.indexOf(row[to]);
    const apply = slot => {
      if (param === 'State') slot.on = source.on !== false;
      else if (source.values?.[param] !== undefined) slot.values = { ...slot.values, [param]: source.values[param] };
    };
    if (sides[to].key === '__editor') { apply(state.effects[position]); render(); }
    else {
      const saved = readLibrary();
      const entry = saved.find(e => e.id === sides[to].key);
      if (!entry) return;
      apply(entry.effects.filter(e => catalog[e.index])[position]);
      entry.updatedAt = new Date().toISOString();
      if (!writeLibrary(saved)) return;
      renderLibrary();
    }
    renderCompare();
  }
  $('#compare-body').addEventListener('click', async event => {
    const copy = event.target.closest('[data-cmp-copy]');
    if (copy) { copyValue(copy.dataset.cmpCopy, Number(copy.dataset.row), copy.dataset.param); return; }
    const button = event.target.closest('[data-cmp-open]');
    if (!button) return;
    const entry = findEntry(button.dataset.cmpOpen);
    if (!entry || !await confirmDiscard()) return;
    dialog.close();
    loadPatch(entry, entry.id);
    if (validOutput(entry.output)) { adviceSettings.output = entry.output; saveAdvice(); renderAdvice(); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('#compare-a').addEventListener('change', renderCompare);
  $('#compare-b').addEventListener('change', renderCompare);
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
}

// ---- saving -----------------------------------------------------------------------------------
function saveCurrent(asNew = false) {
  if (!state.effects.length || !state.name.trim() || !ZPTC.NAME_CHARS.test(state.name)) return;
  const list = readLibrary();
  const existing = !asNew && state.currentId ? list.find(e => e.id === state.currentId) : null;
  if (existing) {
    Object.assign(existing, serialize(state), { output: validOutput(adviceSettings.output), name: uniqueName(state.name.trim(), list, existing.id), updatedAt: new Date().toISOString() });
    state.name = existing.name;
  } else {
    const entry = addToLibrary({ ...state, output: adviceSettings.output, name: state.name.trim() }, list);
    state.currentId = entry.id;
    state.name = entry.name;
  }
  if (!writeLibrary(list)) return;
  $('#patch-name').value = state.name;
  render();
}
$('#save-patch').addEventListener('click', () => saveCurrent());
$('#save-as-new').addEventListener('click', () => saveCurrent(true));
$('#live-save')?.addEventListener('click', () => saveCurrent());
$('#live-tempo-send')?.addEventListener('click', () => sendLiveCommand(
  () => PEDALMIDI.setTempo(Number($('#live-tempo').value)), 'Live: tempo sent'));
$('#live-routing-send')?.addEventListener('click', () => sendLiveCommand(
  () => PEDALMIDI.setRouting(Number($('#live-routing').value)), 'Live: routing sent'));
$('#live-r-out-send')?.addEventListener('click', () => sendLiveCommand(
  () => PEDALMIDI.setRightPosition(Number($('#live-r-out').value)), 'Live: R OUT sent'));
$('#live-effect-send')?.addEventListener('click', () => sendLiveCommand(
  () => PEDALMIDI.selectCurrentEffect(Number($('#live-effect-slot').value)), 'Live: effect selected'));
$('#live-tuner-on')?.addEventListener('click', () => sendLiveCommand(
  () => PEDALMIDI.tunerOn(), 'Live: tuner on'));
$('#live-tuner-off')?.addEventListener('click', () => sendLiveCommand(
  () => PEDALMIDI.tunerOff(), 'Live: tuner off'));
$('#live-refresh-status')?.addEventListener('click', () => sendLiveCommand(async () => {
  const current = await PEDALMIDI.currentBankProgram();
  $('#live-pedal-position').textContent = `Bank ${current.bank + 1} · Patch ${current.program + 1}`;
}, 'Live: pedal status refreshed'));
$('#undo').addEventListener('click', undo);
$('#redo').addEventListener('click', redo);
document.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if ((event.metaKey || event.ctrlKey) && (key === 'z' || key === 'y')) {
    // Text fields keep their own undo; everywhere else Ctrl/⌘+Z steps through the patch history
    if (event.target.matches?.('textarea, input:not([type="range"]):not([type="checkbox"])')) return;
    event.preventDefault();
    if (key === 'y' || event.shiftKey) redo(); else undo();
  }
});
document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') { event.preventDefault(); if (!$('#save-patch').disabled) saveCurrent(); }
});

function downloadBytes(bytes, filename, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const fileName = name => `${name.trim().replace(/[^A-Za-z0-9_-]+/g, '_') || 'patch'}.zptc`;
function downloadPatch(source) {
  try { downloadBytes(ZPTC.encode(buildSpec(source)).file, fileName(source.name)); }
  catch (error) { notify('danger', error.message); }
}
function downloadTextPatch(source) {
  downloadBytes(PATCHTEXT.format(source), PATCHTEXT.fileName(source.name), 'text/plain;charset=utf-8');
}
$('#download').addEventListener('click', () => downloadPatch(state));

$('#library-query')?.addEventListener('input', event => {
  libraryQuery = event.target.value;
  renderLibrary();
});

$('#library-list').addEventListener('click', async event => {
  const button = event.target.closest('[data-lib]');
  if (!button) return;
  const id = button.closest('.library-item').dataset.id;
  const list = readLibrary();
  const entry = list.find(e => e.id === id);
  if (!entry) return;
  switch (button.dataset.lib) {
    case 'favorite': {
      const before = readLibrary();
      const index = before.findIndex(e => e.id === id);
      if (index < 0) return;
      const after = before.map(e => ({ ...e }));
      after[index] = { ...after[index], favorite: !after[index].favorite, updatedAt: new Date().toISOString() };
      if (!writeLibrary(after)) return;
      renderLibrary();
      const favorite = after[index].favorite;
      recordLibraryStep(`${favorite ? 'Added' : 'Removed'} “${entry.name}” ${favorite ? 'to' : 'from'} favourites`,
        () => { writeLibrary(before); render(); },
        () => { writeLibrary(after); render(); });
      $('#library-list').querySelector(`[data-id="${CSS.escape(id)}"] [data-lib="favorite"]`)?.focus();
      break;
    }
    case 'open':
      if (id === state.currentId || !await confirmDiscard()) return;
      loadPatch(entry, id);
      if (validOutput(entry.output)) { adviceSettings.output = entry.output; saveAdvice(); renderAdvice(); }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    case 'download':
      downloadPatch({ name: entry.name, effects: hydrate(entry) });
      break;
    case 'text':
      downloadTextPatch(entry);
      break;
    case 'duplicate': {
      const copy = addToLibrary({ ...entry, favorite: false, name: `${entry.name.slice(0, 24)} COPY` }, list);
      if (!writeLibrary(list)) break;
      renderLibrary();
      notify('muted', `Created "${copy.name}".`);
      // Undo takes the copy away again (and Redo puts it back); the copy may have been opened in the editor meanwhile
      recordLibraryStep(`Created “${copy.name}”`, () => {
        writeLibrary(readLibrary().filter(e => e.id !== copy.id));
        if (state.currentId === copy.id) state.currentId = null;
        render();
      }, () => {
        const now = readLibrary();
        if (!now.some(e => e.id === copy.id)) { now.unshift({ ...copy }); writeLibrary(now); }
        renderLibrary();
      });
      break;
    }
    case 'delete': {
      if (!await DIALOGS.confirm({ title: 'Delete patch', html: `<p>Delete <b>${escapeHtml(entry.name)}</b> from My patches?</p>`, ok: 'Delete', danger: true })) return;
      const before = readLibrary(); // read again: another tab may have changed the list meanwhile
      const index = before.findIndex(e => e.id === id);
      if (!writeLibrary(before.filter(e => e.id !== id))) return;
      const wasOpen = id === state.currentId; // the patch in the editor stays, as an unsaved one
      if (wasOpen) state.currentId = null;
      render();
      // Undo puts the patch back where it was, and the editor is tied to it again when it still shows that patch
      const step = recordLibraryStep(`Deleted “${entry.name}”`, () => {
        const now = readLibrary();
        if (!now.some(e => e.id === id)) { now.splice(Math.min(index, now.length), 0, { ...entry, name: uniqueName(entry.name, now) }); writeLibrary(now); }
        if (wasOpen && state.currentId === null) state.currentId = id;
        render();
      }, () => {
        writeLibrary(readLibrary().filter(e => e.id !== id));
        if (state.currentId === id) state.currentId = null;
        render();
      });
      DIALOGS.toast(`Deleted “${entry.name}”`, { action: 'Undo', onAction: () => { if (patchHistory.undo.at(-1) === step) undo(); } });
      break;
    }
  }
});

$('#export-library').addEventListener('click', () => {
  const list = readLibrary();
  if (!list.length) return;
  const backup = { format: `${PEDAL.id}-patch-library`, version: 1, exportedAt: new Date().toISOString(), patches: list };
  downloadBytes(JSON.stringify(backup, null, 2), `${PEDAL.id}-patch-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
});

// ---- import -----------------------------------------------------------------------------------
// .zptc (one or more files) → new library patches; .json → library backup (merged by id).
function patchFromZptc(bytes) {
  const decoded = ZPTC.decode(bytes);
  const skipped = [];
  const effects = decoded.effects.flatMap(e => {
    const fx = catalog.find(item => item.name === e.effect);
    if (!fx) { skipped.push(e.effect); return []; }
    const values = {};
    fx.params.forEach(p => {
      const v = e.params[p.name];
      if (!p.codec) values[p.name] = v && typeof v === 'object' ? v.raw : 0;
      else if (v !== undefined && typeof v !== 'object') values[p.name] = v;
    });
    return [{ index: fx.index, on: e.on, values }];
  });
  const name = decoded.name.replace(/[^!%&'+,\-.=_ A-Za-z0-9]/g, '').trim() || 'IMPORT';
  return {
    patch: {
      name,
      effects,
      ...(validPrm2(decoded._prm2) ? { _prm2: validPrm2(decoded._prm2) } : {}),
      ...(validRightPositionRaw(decoded.rightPositionRaw) !== null ? { rightPositionRaw: validRightPositionRaw(decoded.rightPositionRaw) } : {})
    },
    skipped
  };
}
function patchesFromBackup(text) {
  const data = JSON.parse(text);
  const patches = Array.isArray(data) ? data : data?.patches;
  if (!Array.isArray(patches)) throw new Error('not a patch backup');
  // Effect indexes differ between pedals: a backup of another pedal would load the wrong effects
  if (data?.format && data.format !== `${PEDAL.id}-patch-library`) throw new Error('a backup made for another pedal');
  return patches.filter(p => p && typeof p.name === 'string' && Array.isArray(p.effects))
    .map(p => ({
      id: typeof p.id === 'string' && PATCH_ID.test(p.id) ? p.id : null,
      updatedAt: typeof p.updatedAt === 'string' && Number.isFinite(Date.parse(p.updatedAt)) ? p.updatedAt : new Date().toISOString(),
      name: p.name.slice(0, 28),
      favorite: p.favorite === true,
      output: validOutput(p.output),
      ...(validPrm2(p._prm2) ? { _prm2: validPrm2(p._prm2) } : {}),
      ...(validRightPositionRaw(p.rightPositionRaw) !== null ? { rightPositionRaw: validRightPositionRaw(p.rightPositionRaw) } : {}),
      effects: p.effects.filter(e => e && catalog[e?.index]?.usable).slice(0, ZPTC.MAX_EFFECTS).map(e => ({
        index: e.index,
        on: e.on !== false,
        values: e.values && typeof e.values === 'object' && !Array.isArray(e.values) ? { ...e.values } : {}
      }))
    }));
}

async function importFiles(files) {
  if (!files.length) return;
  const list = readLibrary();
  const added = [];
  const problems = [];
  let updated = 0;
  for (const file of files) {
    try {
      if (/\.json$/i.test(file.name) || file.type === 'application/json') {
        const fresh = [];
        for (const p of patchesFromBackup(await file.text())) {
          const existing = p.id && list.find(e => e.id === p.id);
          if (existing) {
            if (!sameContent(existing, p) || existing.name !== p.name || existing.favorite !== p.favorite) {
              Object.assign(existing, serialize(p), { favorite: p.favorite === true, updatedAt: p.updatedAt || new Date().toISOString() });
              updated++;
            }
          } else {
            fresh.push({ ...serialize(p), id: p.id || newId(), name: uniqueName(p.name, [...list, ...fresh]), updatedAt: p.updatedAt || new Date().toISOString() });
          }
        }
        list.unshift(...fresh); // keeps the backup order
        added.push(...fresh);
      } else {
        const { patch, skipped } = patchFromZptc(new Uint8Array(await file.arrayBuffer()));
        if (skipped.length) problems.push(`${file.name}: skipped unrecognized effects (${skipped.join(', ')})`);
        if (patch.effects.length) added.push(addToLibrary(patch, list));
        else problems.push(`${file.name}: no recognized effects`);
      }
    } catch (error) {
      problems.push(`${file.name}: ${error.message}`);
    }
  }
  if ((added.length || updated) && !writeLibrary(list)) return;
  // A single imported .zptc opens straight in the builder
  const single = files.length === 1 && added.length === 1 && !/\.json$/i.test(files[0].name);
  if (single && await confirmDiscard()) loadPatch(added[0], added[0].id);
  else render();
  problems.forEach(p => notify('attention', p));
  if (added.length || updated) notify('muted', `Imported ${added.length} patch${added.length === 1 ? '' : 'es'}${updated ? `, updated ${updated}` : ''}.`);
}
$('#import-files').addEventListener('change', event => {
  const files = [...event.target.files];
  event.target.value = '';
  importFiles(files);
});

// Drag & drop files onto the page
let dragDepth = 0;
const hasFiles = event => [...(event.dataTransfer?.types || [])].includes('Files');
document.addEventListener('dragenter', event => { if (!hasFiles(event)) return; dragDepth++; document.body.classList.add('is-dropping'); });
document.addEventListener('dragleave', event => { if (!hasFiles(event)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) document.body.classList.remove('is-dropping'); });
document.addEventListener('dragover', event => { if (hasFiles(event)) event.preventDefault(); });
document.addEventListener('drop', event => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  dragDepth = 0;
  document.body.classList.remove('is-dropping');
  importFiles([...event.dataTransfer.files].filter(f => /\.(zptc|json)$/i.test(f.name)));
});

// ---- effect picker ----------------------------------------------------------------------------
const picker = $('#picker');
const pickerState = { query: '', category: null, favOnly: false, replace: null }; // replace: the slot being swapped, null when adding
let addCategory = null; // category filter of "Add effect", restored after a replacement
let addFavOnly = false;
// Favorites are starred in the Effects page and kept in this browser
const readFavorites = () => { try { return new Set(JSON.parse(localStorage.getItem(`${PEDAL.id}-favorites`)) ?? []); } catch { return new Set(); } };
const STAR_PATH = '<path fill="currentColor" d="M8 .25a.75.75 0 0 1 .67.42l1.88 3.8 4.2.61a.75.75 0 0 1 .42 1.28l-3.04 2.96.72 4.18a.75.75 0 0 1-1.09.79L8 12.32l-3.76 1.97a.75.75 0 0 1-1.09-.79l.72-4.18L.83 6.36a.75.75 0 0 1 .42-1.28l4.2-.61L7.33.67A.75.75 0 0 1 8 .25Z"/>';

function renderPicker() {
  const current = pickerState.replace;
  const total = totalDsp() - (current ? catalog[current.index].dsp : 0);
  $('#picker-title').textContent = current ? `Replace ${catalog[current.index].name}` : 'Add effect';
  $('#picker-cats').innerHTML = [[null, 'All'], ...Object.entries(CATEGORIES).map(([key, c]) => [key, c.label])]
    .map(([key, label]) => `<button class="chip-filter" data-cat="${key ?? ''}" aria-pressed="${pickerState.category === key}">${key ? `<span class="dot" style="--c:${CATEGORIES[key].color}"></span>` : ''}${label}</button>`).join('');
  const favorites = readFavorites();
  const favCount = catalog.filter(fx => fx.usable && favorites.has(fx.slug)).length;
  $('#picker-cats').insertAdjacentHTML('beforeend', `<button class="chip-filter" data-favorites aria-pressed="${pickerState.favOnly}" title="Only the effects you starred in Effects"><span class="fav-chip-star">${icon(STAR_PATH, 12)}</span>Favorites ${favCount}</button>`);
  const items = catalog.filter(fx => fx.usable && (!pickerState.category || fx.category === pickerState.category) && (!pickerState.favOnly || favorites.has(fx.slug))
    && (!pickerState.query || `${fx.name} ${fx.lcd} ${fx.category} ${fx.description}`.toLowerCase().includes(pickerState.query)));
  $('#picker-list').innerHTML = items.length ? items.map(fx => {
    const over = total + fx.dsp > 100;
    const near = !over && total + fx.dsp > 95;
    const same = current?.index === fx.index;
    return `<li><button class="picker-item" data-index="${fx.index}"${same ? ' disabled aria-current="true" title="Effect in this slot"' : ''}>
      <img class="fx-thumb" src="${fx.image}" alt="" loading="lazy" width="36" height="45" />
      <span class="picker-main"><span class="picker-name">${escapeHtml(fx.name)} ${categoryLabel(fx)}</span><span class="picker-desc" lang="en">${escapeHtml(fx.description)}</span></span>
      <span class="picker-dsp${over ? ' is-over' : near ? ' is-near' : ''}" title="${over ? 'With this effect the patch goes over 100%' : near ? 'With this effect the patch is close to 100%' : 'DSP load and resulting total'}">${pct(fx.dsp)}<small>→ ${pct(total + fx.dsp)}${over ? ' · over' : ''}</small></span>
    </button></li>`;
  }).join('') : `<li class="blankslate"><p>${pickerState.favOnly && !favCount ? 'No favorites yet: star effects in the Effects page.' : 'No effects found.'}</p></li>`;
}
// With a slot: replace that effect, starting from its own category
function openPicker(slot = null) {
  if (!slot && state.effects.length >= ZPTC.MAX_EFFECTS) return;
  pickerState.replace = slot;
  if (slot) { addCategory = pickerState.category; addFavOnly = pickerState.favOnly; pickerState.category = catalog[slot.index].category; pickerState.favOnly = false; }
  renderPicker();
  picker.showModal();
  $('#picker-query').focus();
}
$('#add-effect').addEventListener('click', () => openPicker());
$('#picker-close').addEventListener('click', () => picker.close());
picker.addEventListener('close', () => {
  if (pickerState.replace) { pickerState.category = addCategory; pickerState.favOnly = addFavOnly; }
  pickerState.replace = null;
});
picker.addEventListener('click', async event => {
  if (event.target === picker) { picker.close(); return; }
  if (event.target.closest('[data-favorites]')) { pickerState.favOnly = !pickerState.favOnly; renderPicker(); return; }
  const cat = event.target.closest('[data-cat]');
  if (cat) { pickerState.category = cat.dataset.cat || null; renderPicker(); return; }
  const item = event.target.closest('.picker-item');
  if (!item) return;
  const fx = catalog[Number(item.dataset.index)];
  const old = pickerState.replace;
  if (old) {
    const i = state.effects.indexOf(old);
    if (i === -1 || !await fitsDsp(fx, catalog[old.index].dsp)) return;
    picker.close();
    const next = { ...slotFor(fx.index, carriedValues(old, fx.index)), on: old.on, open: old.open };
    state.effects[i] = next;
    announce(`${catalog[old.index].name} replaced with ${fx.name}`);
    renderKeepingFocus(next.uid, 'replace');
    return;
  }
  if (!await fitsDsp(fx)) return; // the picker stays open to choose a lighter effect
  picker.close();
  state.effects.forEach(slot => { slot.open = false; });
  state.effects.push(slotFor(fx.index));
  render();
  document.querySelector('.chain-item:last-child')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
});
$('#picker-query').addEventListener('input', event => { pickerState.query = event.target.value.trim().toLowerCase(); renderPicker(); });

// ---- advice -----------------------------------------------------------------------------------
// Settings are shared with the catalog page (<pedal id>-advice in localStorage).
const SEVERITY_LABEL = { error: 'Errors', warning: 'Warnings', tip: 'Tips' };
const SEVERITY_ICON = {
  error: '<path fill="currentColor" d="M2.343 13.657A8 8 0 1 1 13.658 2.343 8 8 0 0 1 2.343 13.657ZM6.03 4.97a.751.751 0 0 0-1.042.018.751.751 0 0 0-.018 1.042L6.94 8 4.97 9.97a.749.749 0 0 0 .326 1.275.749.749 0 0 0 .734-.215L8 9.06l1.97 1.97a.749.749 0 0 0 1.275-.326.749.749 0 0 0-.215-.734L9.06 8l1.97-1.97a.749.749 0 0 0-.326-1.275.749.749 0 0 0-.734.215L8 6.94Z"/>',
  warning: '<path fill="currentColor" d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/>',
  tip: '<path fill="currentColor" d="M8 1.5c-2.363 0-4 1.69-4 3.75 0 .984.424 1.625.984 2.304l.214.253c.223.264.47.556.673.848.284.411.537.896.621 1.49a.75.75 0 0 1-1.484.211c-.04-.282-.163-.547-.37-.847a8.456 8.456 0 0 0-.542-.68c-.084-.1-.173-.205-.268-.32C3.201 7.75 2.5 6.766 2.5 5.25 2.5 2.31 4.863 0 8 0s5.5 2.31 5.5 5.25c0 1.516-.701 2.5-1.328 3.259-.095.115-.184.22-.268.319-.207.245-.383.453-.541.681-.208.3-.33.565-.37.847a.751.751 0 0 1-1.485-.212c.084-.593.337-1.078.621-1.489.203-.292.45-.584.673-.848.075-.088.147-.173.213-.253.561-.679.985-1.32.985-2.304 0-2.06-1.637-3.75-4-3.75ZM5.75 12h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM6 15.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Z"/>'
};
const adviceSettings = (() => {
  const defaults = { output: null, ignored: [], preferences: [], show: { error: true, warning: true, tip: true } };
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(`${PEDAL.id}-advice`) || '{}') }; } catch { return defaults; }
})();
const saveAdvice = () => { try { localStorage.setItem(`${PEDAL.id}-advice`, JSON.stringify(adviceSettings)); } catch {} };
let findings = [];

function renderAdvice() {
  document.querySelectorAll('.advice-dot').forEach(dot => dot.remove());

  const sourceLinks = list => list.map(src => `<a href="${escapeHtml(src.url)}" target="_blank" rel="noreferrer">${escapeHtml(src.title)}</a>`).join('');

  $('#advice-prefs-count').textContent = adviceSettings.preferences.length;
  $('#advice-prefs-list').innerHTML = ADVICE.preferences.map(pref => `<label class="pref-row" title="${escapeHtml(pref.hint)}"><input type="checkbox" data-advice="pref" data-id="${pref.id}"${adviceSettings.preferences.includes(pref.id) ? ' checked' : ''} /> <span>${escapeHtml(pref.label)}</span></label>`).join('');
  $('#advice-output').innerHTML = `<span class="advice-output-label">Plug into</span>${[['amp', PEDAL.amp], ['mixer', 'Mixer / PA / headphones']].map(([id, label]) =>
    `<button class="chip-filter" data-advice="output" data-id="${id}" aria-pressed="${adviceSettings.output === id}">${label}</button>`).join('')}`;
  renderPacks();
  findings = ADVICE.analyze(serialize(state), { output: adviceSettings.output, ignored: adviceSettings.ignored, preferences: adviceSettings.preferences });
  const counts = Object.fromEntries(ADVICE.SEVERITIES.map(sev => [sev, findings.filter(f => f.severity === sev).length]));
  $('#advice-count').textContent = findings.length;
  $('#advice-filters').innerHTML = ADVICE.SEVERITIES.map(sev => `<button class="chip-filter sev-${sev}" data-advice="filter" data-sev="${sev}" aria-pressed="${adviceSettings.show[sev] !== false}">${icon(SEVERITY_ICON[sev], 14)} ${SEVERITY_LABEL[sev]} <span class="Counter">${counts[sev]}</span></button>`).join('');

  const visible = findings.map((f, i) => ({ f, i })).filter(({ f }) => adviceSettings.show[f.severity] !== false);
  $('#advice-list').innerHTML = !state.effects.length ? '<li class="advice-empty">Add effects to get advice on the chain.</li>'
    : !visible.length ? `<li class="advice-empty">${findings.length ? 'Nothing to show with the current filters.' : 'No issues found for this chain.'}</li>`
    : visible.map(({ f, i }) => `<li class="advice-item sev-${f.severity}">
        <span class="advice-icon" title="${f.severity}">${icon(SEVERITY_ICON[f.severity])}</span>
        <div class="advice-main">
          <div class="advice-title">${escapeHtml(f.title)}</div>
          <p class="advice-msg">${escapeHtml(f.message)}</p>
          <details class="advice-why"><summary>Why</summary><p>${escapeHtml(f.why)}</p>${f.sources.length ? `<div class="sources">${sourceLinks(f.sources)}</div>` : ''}</details>
        </div>
        <div class="advice-actions">
          ${f.fix ? `<button class="btn btn-sm" data-advice="fix" data-i="${i}">${escapeHtml(f.fix.label)}</button>` : ''}
          <button class="btn btn-sm btn-invisible" data-advice="ignore" data-i="${i}" title="Stop showing this rule">Ignore</button>
        </div>
      </li>`).join('');
  const ignored = adviceSettings.ignored.length;
  $('#advice-foot').innerHTML = ignored ? `${ignored} rule${ignored === 1 ? '' : 's'} ignored · <button class="clear-link" data-advice="restore">Show again</button>` : '';

  // Severity dot on the affected chain items
  const worst = {};
  visible.forEach(({ f }) => f.slots.forEach(slot => {
    if (!worst[slot] || ADVICE.SEVERITIES.indexOf(f.severity) < ADVICE.SEVERITIES.indexOf(worst[slot])) worst[slot] = f.severity;
  }));
  document.querySelectorAll('.chain-item').forEach((item, slot) => {
    if (!worst[slot]) return;
    item.querySelector('.chain-meta').insertAdjacentHTML('beforeend', `<span class="advice-dot sev-${worst[slot]}" title="See Advice">${icon(SEVERITY_ICON[worst[slot]], 12)}</span>`);
  });
}

$('#advice').addEventListener('click', event => {
  const button = event.target.closest('[data-advice]');
  if (!button) return;
  const finding = findings[Number(button.dataset.i)];
  switch (button.dataset.advice) {
    case 'filter': {
      const sev = button.dataset.sev;
      adviceSettings.show[sev] = adviceSettings.show[sev] === false;
      break;
    }
    case 'ignore': adviceSettings.ignored = [...new Set([...adviceSettings.ignored, finding.ruleId])]; break;
    case 'restore': adviceSettings.ignored = []; break;
    case 'output': adviceSettings.output = adviceSettings.output === button.dataset.id ? null : button.dataset.id; break;
    case 'pref': {
      const id = button.dataset.id;
      adviceSettings.preferences = button.checked ? [...new Set([...adviceSettings.preferences, id])] : adviceSettings.preferences.filter(p => p !== id);
      break;
    }
    case 'fix': {
      const next = finding.fix.apply(serialize(state));
      state.effects = hydrate(next);
      render();
      return;
    }
    default: return;
  }
  saveAdvice();
  renderAdvice();
});

// ---- startup ----------------------------------------------------------------------------------
// "Add to patch" from the catalog (?add=slug): with a patch already in the editor, ask where the effect goes.
const addChoice = $('#add-choice');
let pendingAdd = null;
// Asks before an addition that takes the estimated load over 100% (the pedal would show PROCESS OVERFLOW)
// freed: the load of an effect that the new one replaces
async function fitsDsp(fx, freed = 0) {
  if (dspUnknown) return true;
  const after = totalDsp() - freed + fx.dsp;
  return after <= 100 || DIALOGS.confirm({ title: 'Over the DSP limit', text: `With ${fx.name} the estimated load goes to ${pct(after)}. Above 100% the pedal shows PROCESS OVERFLOW and bypasses the effects. Continue anyway?`, ok: 'Continue anyway' });
}
async function appendEffect(fx) {
  if (!await fitsDsp(fx)) return;
  state.effects.forEach(slot => { slot.open = false; });
  state.effects.push(slotFor(fx.index));
  render();
  document.querySelector('.chain-item:last-child')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function askWhereToAdd(fx) {
  const name = state.name.trim() || 'Untitled patch';
  const full = state.effects.length >= ZPTC.MAX_EFFECTS;
  const dirty = isDirty();
  const canSave = state.name.trim() && ZPTC.NAME_CHARS.test(state.name);
  const over = totalDsp() + fx.dsp > 100;
  pendingAdd = fx;
  $('#add-choice-title').textContent = `Add ${fx.name}`;
  $('#add-choice-body').innerHTML = `
    <p>The editor already holds <b>${escapeHtml(name)}</b> (${state.effects.length} of ${ZPTC.MAX_EFFECTS} effects${dirty ? ', unsaved changes' : ''}).</p>
    <div class="choice-list">
      <button class="choice" data-choice="current" ${full ? 'disabled' : ''}>
        <strong>Add to “${escapeHtml(name)}”</strong>
        <span>${full ? `This patch already has ${ZPTC.MAX_EFFECTS} effects.` : `Appended as effect ${state.effects.length + 1}. DSP ${pct(totalDsp())} → ${pct(totalDsp() + fx.dsp)}${over ? ' — over the limit' : ''}.`}</span>
      </button>
      ${dirty && canSave ? `<button class="choice" data-choice="save-new">
        <strong>Save “${escapeHtml(name)}” and start a new patch</strong>
        <span>The current patch goes to My patches; the new one starts with ${escapeHtml(fx.name)}.</span>
      </button>` : ''}
      <button class="choice" data-choice="new">
        <strong>${dirty ? 'Start a new patch without saving' : 'Start a new patch'}</strong>
        <span>${dirty ? 'Unsaved changes to the current patch will be lost.' : `A new patch with ${escapeHtml(fx.name)} only.`}</span>
      </button>
    </div>`;
  addChoice.showModal();
  addChoice.querySelector('.choice:not([disabled])')?.focus();
}
addChoice.addEventListener('click', event => {
  if (event.target === addChoice) { addChoice.close(); return; }
  const choice = event.target.closest('[data-choice]')?.dataset.choice;
  if (!choice) return;
  const fx = pendingAdd;
  addChoice.close();
  if (choice === 'current') appendEffect(fx);
  if (choice === 'save-new') saveCurrent();
  if (choice === 'save-new' || choice === 'new') loadPatch({ name: '', effects: [{ index: fx.index, on: true, values: {} }] });
});
addChoice.addEventListener('close', () => { pendingAdd = null; });

// ---- account sync (account.js) -----------------------------------------------------------------
// A signed-in user's patches are kept in sync by account.js; show what it stored for this pedal.
window.addEventListener('account-synced', event => {
  if (event.detail.pedal !== PEDAL.id || !event.detail.changed.includes(LIBRARY_KEY)) return;
  if (state.currentId && !readLibrary().some(p => p.id === state.currentId)) { state.currentId = null; render(); }
  else renderLibrary();
});

// ---- rule packs -----------------------------------------------------------------------------------
// Extra advice rules imported from .json files (see rule-packs.js). Data only; every pack is validated again when loaded.
const PACKS_KEY = `${PEDAL.id}-rulepacks`;
let rulePacks = (() => {
  const stored = readJson(PACKS_KEY, []);
  return (Array.isArray(stored) ? stored : []).flatMap(e => { const checked = RULEPACK.validate(e?.pack, ADVICE); return checked.pack ? [{ pack: checked.pack, enabled: e.enabled !== false }] : []; });
})();
function applyRulePacks() {
  const compiled = RULEPACK.compile(rulePacks.filter(e => e.enabled).map(e => e.pack), ADVICE);
  ADVICE.setUserRules(compiled.rules, compiled.sources);
}
function savePacks() {
  try { localStorage.setItem(PACKS_KEY, JSON.stringify(rulePacks)); } catch { notify('danger', 'Cannot save the rule packs: this browser does not allow this site to store data.'); }
  applyRulePacks();
  renderAdvice();
}
function renderPacks() {
  $('#advice-packs-count').textContent = rulePacks.length;
  $('#advice-packs-list').innerHTML = rulePacks.map(({ pack, enabled }) => `<div class="pack-row">
    <label class="pref-row" title="${escapeHtml(pack.author ? `by ${pack.author}` : '')}"><input type="checkbox" data-pack="toggle" data-id="${pack.id}"${enabled ? ' checked' : ''} /> <span>${escapeHtml(pack.name)} <small>· ${pack.rules.length} rule${pack.rules.length === 1 ? '' : 's'}</small></span></label>
    <span class="pack-tools"><button class="btn btn-sm btn-invisible" data-pack="edit" data-id="${pack.id}">Edit</button><button class="btn btn-sm btn-invisible" data-pack="export" data-id="${pack.id}">Export</button><button class="btn btn-sm btn-invisible btn-danger" data-pack="remove" data-id="${pack.id}">Remove</button></span>
  </div>`).join('') || '<p class="field-hint">No rule packs yet.</p>';
}
const downloadPack = pack => downloadBytes(JSON.stringify(pack, null, 2), `${pack.id}.rulepack.json`, 'application/json');
async function importPacks(files) {
  for (const file of files) {
    try {
      if (file.size > RULEPACK.LIMITS.bytes) throw new Error('the file is too large');
      const checked = RULEPACK.validate(JSON.parse(await file.text()), ADVICE);
      if (!checked.pack) throw new Error(checked.errors.join('; '));
      const at = rulePacks.findIndex(e => e.pack.id === checked.pack.id);
      if (at < 0 && rulePacks.length >= 20) throw new Error('too many rule packs: remove one first');
      if (at >= 0) rulePacks[at] = { pack: checked.pack, enabled: true }; else rulePacks.push({ pack: checked.pack, enabled: true });
      notify('muted', `${at >= 0 ? 'Updated' : 'Imported'} rule pack "${checked.pack.name}" (${checked.pack.rules.length} rules).`);
    } catch (error) {
      notify('danger', `${file.name}: ${error instanceof SyntaxError ? 'not valid JSON' : error.message}`);
    }
  }
  savePacks();
}
$('#pack-files').addEventListener('change', event => { importPacks([...event.target.files]); event.target.value = ''; });
$('#pack-new').addEventListener('click', () => RULEEDITOR.open(null, pack => {
  const taken = new Set(rulePacks.map(e => e.pack.id));
  let id = pack.id, n = 2;
  while (taken.has(id)) id = `${pack.id.slice(0, 36)}-${n++}`;
  if (rulePacks.length >= 20) { notify('danger', 'Too many rule packs: remove one first.'); return; }
  rulePacks.push({ pack: { ...pack, id }, enabled: true });
  savePacks();
  notify('muted', `Created rule pack "${pack.name}".`);
}));
$('#pack-example').addEventListener('click', () => downloadPack(RULEPACK.EXAMPLE));
$('#advice-packs').addEventListener('click', async event => {
  const button = event.target.closest('button[data-pack]');
  if (!button) return;
  const entry = rulePacks.find(e => e.pack.id === button.dataset.id);
  if (!entry) return;
  if (button.dataset.pack === 'export') downloadPack(entry.pack);
  if (button.dataset.pack === 'edit') RULEEDITOR.open(entry.pack, pack => { entry.pack = pack; savePacks(); notify('muted', `Saved rule pack "${pack.name}".`); });
  if (button.dataset.pack === 'remove' && await DIALOGS.confirm({ title: 'Remove rule pack', html: `<p>Remove the rule pack <b>${escapeHtml(entry.pack.name)}</b>? Export it first if you want to keep it.</p>`, ok: 'Remove', danger: true })) { rulePacks = rulePacks.filter(e => e !== entry); savePacks(); }
});
$('#advice-packs').addEventListener('change', event => {
  if (event.target.dataset.pack !== 'toggle') return;
  const entry = rulePacks.find(e => e.pack.id === event.target.dataset.id);
  if (entry) { entry.enabled = event.target.checked; savePacks(); }
});
applyRulePacks();

// ---- editing a pedal memory ----------------------------------------------------------------------
// The pedal manager (pedal-manager.html) opens a memory here with #p=…&m=<memory> and stores { memory, name, base, at,
// pending: true } under PEDAL_EDIT_KEY. Once the patch is open here it is no longer pending, and a bar offers to
// send the edited patch back to that memory.
const PEDAL_EDIT_KEY = `${PEDAL.id}-pedal-edit`;
function endPedalEdit() {
  try { localStorage.removeItem(PEDAL_EDIT_KEY); } catch {}
  renderPedalEdit();
}
function renderPedalEdit() {
  const bar = $('#pedal-edit-bar');
  if (!bar) return;
  const edit = readJson(PEDAL_EDIT_KEY, null);
  bar.hidden = !edit?.memory || edit.pending;
  if (bar.hidden) return;
  bar.innerHTML = `<span>Editing <b>memory ${edit.memory}</b> of the pedal (“${escapeHtml(edit.name)}”). Change it here, then send it back: the pedal manager keeps a backup of the memory first.</span>
    <span class="pedal-edit-actions"><a class="btn btn-sm btn-primary" href="pedal-manager.html#send=${edit.memory}">Send to memory ${edit.memory}</a><button class="btn btn-sm btn-invisible" id="pedal-edit-stop">Stop editing</button></span>`;
}
$('#pedal-edit-bar')?.addEventListener('click', event => { if (event.target.id === 'pedal-edit-stop') endPedalEdit(); });

load();
restoreHistory();
const addSlug = new URLSearchParams(location.search).get('add');
const sharedLink = PATCHLINK.fromHash(location.hash);
const pedalMemory = Number(new URLSearchParams(location.hash.replace(/^#/, '')).get('m')) || null;
history.replaceState(null, '', location.pathname);
$('#patch-name').value = state.name;
render();
// Opening a link may ask a question first (unsaved changes), so the rest of the startup waits for the answer
(async () => {
  if (sharedLink) {
    try {
      const shared = PATCHLINK.decode(sharedLink.code, ZPTC.MAX_EFFECTS);
      shared.effects = shared.effects.filter(e => catalog[e.index].usable);
      if (!shared.effects.length) throw new Error('empty');
      const edit = readJson(PEDAL_EDIT_KEY, null);
      const fromPedal = pedalMemory && edit?.memory === pedalMemory && edit.pending;
      if (await confirmDiscard()) {
        loadPatch(shared);
        if (fromPedal) {
          try { localStorage.setItem(PEDAL_EDIT_KEY, JSON.stringify({ ...edit, pending: false })); } catch {}
          notify('muted', `Opened memory ${pedalMemory} of the pedal. Edit it, then press Send to memory ${pedalMemory}.`);
        } else notify('muted', `Opened the shared patch "${shared.name || 'Untitled'}". Save it to keep it in My patches.`);
      } else if (fromPedal) endPedalEdit();
    } catch {
      notify('danger', 'This share link is broken or incomplete.');
    }
  }
  const addFx = addSlug && catalog.find(item => item.slug === addSlug && item.usable);
  if (addFx) {
    if (state.effects.length) askWhereToAdd(addFx);
    else await appendEffect(addFx);
  }
  renderPedalEdit();
})();
