// Pedal reader for the beta pedals (MS-200D+, MS-80IR+): connects over USB, reads every memory, lists the patches
// with the effects it can name, and keeps backups of the raw memories in this browser. The MS-200D+ page may expose
// one experimental write at a time; it always backs up the target, asks for confirmation and checks the read-back.
// Needs PEDAL, EFFECTS_DATA, FIRMWARE_DATA, PEDALMIDI and DIALOGS (all loaded before it).
(() => {
  const $ = selector => document.querySelector(selector);
  const escapeHtml = text => String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const BACKUP_KEY = `${PEDAL.id}-usb-backups`;
  const LAST_READ_KEY = `${PEDAL.id}-usb-last-read`;
  const MAX_BACKUPS = 5;
  const NO_MIDI = 'This browser has no Web MIDI. Use Chrome or Edge on a computer.';
  const LIBRARY_KEY = `${PEDAL.id}-library`;

  // Effect ID → name, for the effects whose firmware ID is known
  const nameById = new Map();
  FIRMWARE_DATA.forEach((entry, index) => { if (entry?.[2]) nameById.set(Number(entry[2]), EFFECTS_DATA[index][0]); });

  const toBase64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const fromBase64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const latin1 = (bytes, from, to) => String.fromCharCode(...bytes.subarray(from, to));

  // The PTCF file: "PTCF" u32 size, u32 version, u32 slot count, 10 bytes, 10-character name, one u32 ID per slot, then
  // sections (tag, u32 length, data); the NAME section holds the full 28-character name
  function parsePatch(data) {
    if (data.length < 36 || latin1(data, 0, 4) !== 'PTCF') throw new Error('not a PTCF patch');
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const slots = view.getUint32(12, true);
    if (slots > 16 || 36 + slots * 4 > data.length) throw new Error('unexpected slot count');
    let name = latin1(data, 26, 36).replace(/\0.*$/s, '').trimEnd();
    const ids = Array.from({ length: slots }, (_, i) => view.getUint32(36 + i * 4, true));
    for (let at = 36 + slots * 4; at + 8 <= data.length;) {
      const tag = latin1(data, at, at + 4), length = view.getUint32(at + 4, true);
      if (tag === 'NAME') name = latin1(data, at + 8, at + 8 + Math.min(length, 28)).replace(/\0.*$/s, '').trimEnd();
      if (length > data.length) break;
      at += 8 + length;
    }
    return { name, ids };
  }
  const effectLabel = id => id === 0 ? null : nameById.get(id) || `ID 0x${id.toString(16).padStart(8, '0')}`;

  let info = null, connected = false, reading = 0, selected = null;
  let identity = null;
  const memories = new Map(); // number → { state: 'empty' | 'ok' | 'error', data, memory, patch, error }
  let fileBytes = null;
  let fileName = '';
  let busy = false;
  const log = [];
  const showLog = () => { const box = $('#rd-log'); if (box) box.textContent = log.join('\n'); };

  function renderMyPatches() {
    const list = $('#rd-library-list');
    const count = $('#rd-library-count');
    if (!list || !count) return;
    let entries = [];
    try { const value = JSON.parse(localStorage.getItem(LIBRARY_KEY) || '[]'); entries = Array.isArray(value) ? value : []; } catch {}
    count.textContent = String(entries.length);
    list.innerHTML = entries.length ? entries.map(entry => {
      const effects = Array.isArray(entry.effects) ? entry.effects.map(effect => EFFECTS_DATA[effect.index]?.[0] || 'Unknown effect').join(' → ') : '';
      return `<li><b>${escapeHtml(entry.name || '(untitled patch)')}</b><small>${escapeHtml(effects || 'Empty patch')}</small></li>`;
    }).join('') : '<li class="rd-dim">No saved patches yet. Open the Patch builder to create one.</li>';
  }
  renderMyPatches();
  window.addEventListener('storage', event => { if (event.key === LIBRARY_KEY) renderMyPatches(); });
  window.addEventListener('focus', renderMyPatches);
  window.addEventListener('account-synced', event => {
    if (event.detail?.pedal === PEDAL.id && event.detail.changed?.includes(LIBRARY_KEY)) renderMyPatches();
  });
  window.addEventListener('account-change', renderMyPatches);
  if (typeof PEDALMIDI.onLog === 'function') PEDALMIDI.onLog((direction, bytes) => {
    log.push(`${new Date().toISOString().slice(11, 23)} ${direction === 'out' ? '→' : '←'} ${bytes.length} B  ${PEDALMIDI.hex(bytes)}`);
    if (log.length > 1000) log.splice(0, log.length - 1000);
    showLog();
  });

  function status(text, tone = '') {
    const el = $('#rd-status');
    el.textContent = text;
    el.dataset.tone = tone;
  }
  function download(content, fileName, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // A small store-only ZIP writer keeps the test package self-contained: no library or upload is needed.
  function zipStore(entries) {
    const encoder = new TextEncoder();
    const chunks = [], central = [];
    let offset = 0;
    const dosTime = new Date();
    const time = (dosTime.getHours() << 11) | (dosTime.getMinutes() << 5) | Math.floor(dosTime.getSeconds() / 2);
    const date = ((dosTime.getFullYear() - 1980) << 9) | ((dosTime.getMonth() + 1) << 5) | dosTime.getDate();
    const u16 = value => new Uint8Array([value & 0xff, value >>> 8 & 0xff]);
    const u32 = value => new Uint8Array([value & 0xff, value >>> 8 & 0xff, value >>> 16 & 0xff, value >>> 24 & 0xff]);
    const join = arrays => { const out = new Uint8Array(arrays.reduce((sum, part) => sum + part.length, 0)); let at = 0; for (const part of arrays) { out.set(part, at); at += part.length; } return out; };
    for (const entry of entries) {
      const name = encoder.encode(entry.name), data = entry.data instanceof Uint8Array ? entry.data : encoder.encode(entry.data);
      if (name.length > 0xffff || data.length > 0xffffffff || offset > 0xffffffff) throw new Error('The test package is too large for this browser ZIP writer');
      const crc = PEDALMIDI.crc32(data);
      const local = join([new Uint8Array([0x50, 0x4b, 0x03, 0x04]), u16(20), u16(0x0800), u16(0), u16(time), u16(date), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), name, data]);
      chunks.push(local);
      central.push(join([new Uint8Array([0x50, 0x4b, 0x01, 0x02]), u16(20), u16(20), u16(0x0800), u16(0), u16(time), u16(date), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), name]));
      offset += local.length;
    }
    const centralBytes = join(central);
    return join([...chunks, centralBytes, new Uint8Array([0x50, 0x4b, 0x05, 0x06]), u16(0), u16(0), u16(entries.length), u16(entries.length), u32(centralBytes.length), u32(offset), u16(0)]);
  }

  function safeFileName(text, fallback) {
    return String(text || fallback).replace(/[^A-Za-z0-9 _.-]/g, '').trim() || fallback;
  }

  function testPackage() {
    if (!info || !identity || busy || !connected) return;
    const entries = [];
    const rows = [];
    for (let n = 1; n <= info.count; n++) {
      const m = memories.get(n);
      const row = { memory: n, state: m?.state || 'not-read', crcOk: m?.crcOk ?? null, name: m?.patch?.name || null, effectIds: m?.patch?.ids || null, error: m?.error || null };
      if (m?.data) entries.push({ name: `patches/memory-${String(n).padStart(3, '0')}.zptc`, data: m.data });
      if (m?.memory) entries.push({ name: `raw-memory/memory-${String(n).padStart(3, '0')}.bin`, data: m.memory });
      rows.push(row);
    }
    const at = new Date().toISOString();
    const manifest = { format: `${PEDAL.id}-usb-test-package`, version: 1, readAt: at, app: location.href, pedal: PEDAL.id, identity, patchInfo: info, memories: rows };
    const readme = `ZOOM MS-200D+ USB test package\n\nThis archive was created by the ZOOM MultiStomp Studio Pedal manager.\nIt is a read-only collection of data read from the pedal; the package creator did not write to the pedal.\n\nmanifest.json: pedal identity, firmware, memory geometry and per-memory status.\npatches/: readable PTCF/.zptc data returned by the pedal, without padding.\nraw-memory/: complete padded memory data returned by the pedal.\nmidi-log.txt: MIDI messages exchanged during this browser session.\n`;
    entries.unshift({ name: 'README.txt', data: readme }, { name: 'manifest.json', data: JSON.stringify(manifest, null, 2) }, { name: 'midi-log.txt', data: log.join('\n') });
    download(zipStore(entries), `${PEDAL.id}-usb-test-${at.slice(0, 10)}.zip`, 'application/zip');
    status(`Test package downloaded: ${rows.filter(row => row.state === 'ok' || row.state === 'empty').length} memories included.`, 'ok');
  }

  function renderTestPackage() {
    const button = $('#rd-test-package');
    if (button) button.disabled = !connected || busy || !info || !identity || reading > 0;
  }

  // ---- memory list -----------------------------------------------------------------------------------
  function renderList() {
    const list = $('#rd-list');
    const count = $('#rd-memory-count');
    if (count) count.textContent = info ? info.count : 0;
    if (!info) { list.innerHTML = '<li class="rd-hint">Connect the pedal to list its memories.</li>'; return; }
    const rows = [];
    for (let n = 1; n <= info.count; n++) {
      const m = memories.get(n);
      const label = !m ? '…' : m.state === 'empty' ? '<span class="rd-dim">empty</span>' : m.state === 'error' ? `<span class="rd-bad" title="${escapeHtml(m.error)}">cannot read</span>` : escapeHtml(m.patch.name || '(no name)');
      rows.push(`<li><button type="button" class="rd-row${n === selected ? ' is-selected' : ''}" data-n="${n}"><span class="rd-num">${n}</span><span class="rd-name">${label}</span></button></li>`);
    }
    list.innerHTML = rows.join('');
  }
  function renderDetail() {
    const box = $('#rd-detail');
    const m = memories.get(selected);
    if (!m || m.state === 'empty') { box.innerHTML = '<p class="rd-hint">Select a memory to see its effects.</p>'; return; }
    if (m.state === 'error') { box.innerHTML = `<h3>Memory ${selected}</h3><p class="rd-bad">${escapeHtml(m.error)}</p>`; return; }
    const effects = m.patch.ids.map(effectLabel).filter(Boolean);
    box.innerHTML = `<h3>${escapeHtml(m.patch.name || '(no name)')} <small>memory ${selected}</small></h3>
      <ol class="rd-effects">${effects.length ? effects.map(e => `<li>${escapeHtml(e)}</li>`).join('') : '<li class="rd-dim">no effects</li>'}</ol>
      ${m.crcOk ? '' : '<p class="rd-bad">The checksum of this memory did not match: read it again.</p>'}
      <button class="btn btn-sm" type="button" id="rd-download">Download .zptc</button>`;
    $('#rd-download').addEventListener('click', () => download(m.data, `${(m.patch.name || 'patch').replace(/[^A-Za-z0-9 _.-]/g, '').trim() || 'patch'}-${selected}.zptc`, 'application/octet-stream'));
  }
  $('#rd-list').addEventListener('click', event => {
    const row = event.target.closest('.rd-row');
    if (!row) return;
    selected = Number(row.dataset.n);
    renderList();
    renderDetail();
    renderWrite();
  });

  // ---- connection and reading ------------------------------------------------------------------------
  async function listPorts() {
    const { inputs, outputs } = await PEDALMIDI.ports();
    const options = list => list.map(p => `<option value="${escapeHtml(p.id)}"${/zoom/i.test(p.name) ? ' selected' : ''}>${escapeHtml(p.name)}</option>`).join('');
    $('#rd-in').innerHTML = options(inputs);
    $('#rd-out').innerHTML = options(outputs);
  }
  function setConnected(on) {
    connected = on;
    $('#rd-connect').hidden = on;
    $('#rd-disconnect').hidden = !on;
    $('#rd-reread').disabled = !on;
    $('#rd-backup').disabled = !on;
    document.querySelector('.rd-connect').classList.toggle('is-connected', on);
    renderList();
    renderDetail();
    renderWrite();
    const refresh = $('#rd-refresh');
    if (refresh) refresh.disabled = !on;
    renderTestPackage();
  }
  async function readAll() {
    const run = ++reading;
    busy = true;
    renderTestPackage();
    memories.clear();
    renderList();
    for (let n = 1; n <= info.count; n++) {
      if (run !== reading || !connected) { busy = false; renderWrite(); renderTestPackage(); return; }
      status(`Reading memory ${n} of ${info.count}…`);
      try {
        const r = await PEDALMIDI.readMemory(n, info);
        if (!r) memories.set(n, { state: 'empty' });
        else {
          try { memories.set(n, { state: 'ok', data: r.data, memory: r.memory, crcOk: r.crcOk, patch: parsePatch(r.data) }); }
          catch (error) { memories.set(n, { state: 'error', error: error.message, memory: r.memory }); }
        }
      } catch (error) { memories.set(n, { state: 'error', error: error.message }); }
      if (n % 10 === 0 || n === info.count) renderList();
    }
    renderList();
    renderDetail();
    renderWrite();
    if (run === reading) reading = 0;
    busy = false;
    renderWrite();
    renderTestPackage();
    const bad = [...memories.values()].filter(m => m.state === 'error').length;
    status(`${info.count} memories read${bad ? `; ${bad} could not be read` : ''}. Nothing was written to the pedal.`, bad ? 'danger' : 'ok');
    try {
      localStorage.setItem(LAST_READ_KEY, JSON.stringify({ at: new Date().toISOString(), memories: [...memories].filter(([, m]) => m.memory).map(([n, m]) => [n, toBase64(m.memory)]) }));
    } catch {}
  }
  $('#rd-connect').addEventListener('click', async () => {
    if (!PEDALMIDI.supported()) { status(NO_MIDI, 'danger'); return; }
    try {
      status('Asking for MIDI access…');
      await listPorts();
      await PEDALMIDI.connect($('#rd-in').value, $('#rd-out').value);
      log.splice(0);
      showLog();
      status('Identifying the pedal…');
      identity = await PEDALMIDI.identify();
      await PEDALMIDI.editorOn();
      info = await PEDALMIDI.patchInfo();
      $('#rd-facts').textContent = `firmware ${identity.version} · MIDI model ${identity.model} · ${info.count} memories`;
      setConnected(true);
      readAll();
    } catch (error) {
      try { PEDALMIDI.disconnect(); } catch {}
      identity = null;
      info = null;
      setConnected(false);
      status(`Could not connect: ${error.message}`, 'danger');
    }
  });
  async function disconnect() {
    reading++;
    try { await PEDALMIDI.editorOff(); } catch {}
    PEDALMIDI.disconnect();
    info = null;
    identity = null;
    $('#rd-facts').textContent = '';
    setConnected(false);
    status('Not connected');
  }
  $('#rd-disconnect').addEventListener('click', disconnect);
  $('#rd-reread').addEventListener('click', () => { if (connected && info) readAll(); });
  $('#rd-refresh')?.addEventListener('click', () => { if (connected && info) readAll(); });
  $('#rd-test-package')?.addEventListener('click', testPackage);
  window.addEventListener('pagehide', () => { PEDALMIDI.editorOff().catch(() => {}); });

  // ---- backups (raw memories, kept in this browser) --------------------------------------------------
  const loadBackups = () => { try { const v = JSON.parse(localStorage.getItem(BACKUP_KEY)); return Array.isArray(v) ? v : []; } catch { return []; } };
  const saveBackups = list => { try { localStorage.setItem(BACKUP_KEY, JSON.stringify(list)); return true; } catch { return false; } };
  function renderBackups() {
    const list = loadBackups();
    const count = $('#rd-backup-count');
    if (count) count.textContent = list.length;
    $('#rd-backups').innerHTML = list.length ? list.map(b => `<li data-id="${escapeHtml(b.id)}"><span>${escapeHtml(new Date(b.at).toLocaleString('en-GB'))} · ${b.target ? `before memory ${b.target}` : `${b.memories.length} memories`}</span>
      <span class="rd-backup-actions"><button class="btn btn-sm" type="button" data-act="download">Download</button>${b.target ? ` <button class="btn btn-sm" type="button" data-act="restore" ${connected && !busy ? '' : 'disabled'}>Restore memory ${b.target}</button>` : ''} <button class="btn btn-sm btn-danger" type="button" data-act="delete">Delete</button></span></li>`).join('')
      : '<li class="rd-hint">No backup yet.</li>';
  }
  $('#rd-backup').addEventListener('click', () => {
    const rows = [...memories].filter(([, m]) => m.memory).map(([n, m]) => ({ n, data: toBase64(m.memory) }));
    if (!rows.length) { status('Nothing to back up yet: wait until the memories are read.', 'danger'); return; }
    const list = loadBackups();
    list.unshift({ id: String(Date.now()), at: new Date().toISOString(), memories: rows });
    if (!saveBackups(list.slice(0, MAX_BACKUPS))) { status('The browser has no room for this backup. Delete an older one first.', 'danger'); return; }
    renderBackups();
    DIALOGS.toast(`Backup of ${rows.length} memories saved in this browser`);
  });
  $('#rd-backups').addEventListener('click', async event => {
    const button = event.target.closest('[data-act]');
    if (!button) return;
    const id = button.closest('li').dataset.id;
    const backup = loadBackups().find(b => b.id === id);
    if (!backup) return;
    if (button.dataset.act === 'download') {
      download(JSON.stringify({ format: `${PEDAL.id}-usb-backup`, version: 1, at: backup.at, memories: backup.memories }, null, 2), `${PEDAL.id}-backup-${backup.at.slice(0, 10)}.json`, 'application/json');
    } else if (button.dataset.act === 'restore') {
      const row = backup.memories.find(item => item.n === backup.target);
      if (!row || !connected || !info || busy) return;
      await writeMemoryOnce(backup.target, fromBase64(row.data), `Restore memory ${backup.target}`, `Restore the backup of memory ${backup.target}?`);
    } else if (await DIALOGS.confirm({ title: 'Delete this backup?', text: 'It is only kept in this browser: it cannot be brought back.', ok: 'Delete', danger: true })) {
      saveBackups(loadBackups().filter(b => b.id !== id));
      renderBackups();
    }
  });

  // ---- experimental single-memory write ------------------------------------------------------------
  function writeStatus(text, tone = '') {
    const el = $('#rd-write-status');
    if (!el) return;
    el.textContent = text;
    el.dataset.tone = tone;
  }
  function renderWrite() {
    const button = $('#rd-write');
    if (!button) return;
    const memory = selected && memories.get(selected);
    button.disabled = busy || !connected || !info || !fileBytes || fileBytes.length > info.size || !memory || memory.state !== 'ok' || !memory.crcOk;
  }
  function padded(bytes) {
    if (!info || bytes.length > info.size) throw new Error(`The patch has ${bytes.length} bytes; a memory holds ${info.size}`);
    const out = new Uint8Array(info.size);
    out.set(bytes);
    return out;
  }
  const sameBytes = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);
  async function readFresh(number) {
    const r = await PEDALMIDI.readMemory(number, info);
    if (!r) throw new Error(`Memory ${number} is empty`);
    let patch;
    try { patch = parsePatch(r.data); } catch (error) { throw new Error(`Memory ${number} is not a readable patch: ${error.message}`); }
    memories.set(number, { state: 'ok', data: r.data, memory: r.memory, crcOk: r.crcOk, patch });
    renderList();
    renderDetail();
    renderWrite();
    if (!r.crcOk) throw new Error(`Memory ${number} has a checksum mismatch`);
    return r;
  }
  async function writeMemoryOnce(number, bytes, action, confirmationText) {
    if (busy || !connected || !info) return false;
    const current = memories.get(number);
    if (!current || current.state !== 'ok' || !current.memory || !current.crcOk) {
      const message = `Memory ${number} is not readable in the latest read, so nothing was written.`;
      status(message, 'danger');
      writeStatus(message, 'danger');
      return false;
    }
    const target = padded(bytes);
    const oldName = current.patch.name || '(no name)';
    const backup = { id: `${Date.now()}-${number}`, at: new Date().toISOString(), target: number, memories: [{ n: number, data: toBase64(current.memory) }] };
    const backups = loadBackups();
    if (!saveBackups([backup, ...backups].slice(0, MAX_BACKUPS))) {
      writeStatus('The browser could not keep the backup, so nothing was written.', 'danger');
      return false;
    }
    renderBackups();
    download(current.data, `backup ${String(number).padStart(3, '0')} ${current.patch.name || 'patch'}.zptc`);
    const yes = await DIALOGS.confirm({
      title: 'Experimental write to the pedal?',
      text: `<p>${escapeHtml(confirmationText)}</p><p>This replaces <b>${escapeHtml(oldName)}</b> in memory <b>${number}</b>. A backup was kept in Backups and downloaded as a <code>.zptc</code> file.</p><p class="rd-warn">Write only to a memory you can sacrifice.</p>`,
      ok: action,
      danger: true
    });
    if (!yes) { status('Nothing written'); writeStatus('Nothing written.'); return false; }
    busy = true;
    renderWrite();
    try {
      status(`Writing memory ${number}…`);
      await PEDALMIDI.writeMemory(number, info, bytes);
      const back = await readFresh(number);
      const ok = back.crcOk && sameBytes(back.memory, target);
      if (!ok) {
        const message = `Memory ${number} was read back but differs from what was sent. Restore its backup before trying anything else.`;
        status('Check the pedal', 'danger');
        writeStatus(message, 'danger');
        return false;
      }
      status(`Memory ${number} written and checked`, 'ok');
      writeStatus(`Memory ${number} now matches the patch byte by byte.`, 'ok');
      return true;
    } catch (error) {
      status(`Writing failed: ${error.message}`, 'danger');
      writeStatus(`Writing failed: ${error.message}`, 'danger');
      return false;
    } finally {
      busy = false;
      renderBackups();
      renderWrite();
    }
  }
  $('#rd-file')?.addEventListener('change', async event => {
    const file = event.target.files?.[0];
    fileBytes = null;
    fileName = '';
    writeStatus('');
    if (!file) { $('#rd-file-name').textContent = 'No file chosen'; renderWrite(); return; }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const patch = parsePatch(bytes);
      if (!bytes.length || !patch.name) throw new Error('The file has no patch name');
      fileBytes = bytes;
      fileName = file.name;
      $('#rd-file-name').textContent = `${file.name} · ${patch.name}`;
      writeStatus('Select a readable memory, then review the confirmation before writing.');
    } catch (error) {
      $('#rd-file-name').textContent = file.name;
      writeStatus(`This is not a readable .zptc patch: ${error.message}`, 'danger');
    }
    renderWrite();
  });
  $('#rd-write')?.addEventListener('click', () => {
    if (!selected || !fileBytes) return;
    const patch = parsePatch(fileBytes);
    writeMemoryOnce(selected, fileBytes, `Write memory ${selected}`, `Write “${patch.name}” from ${fileName} to memory ${selected}?`);
  });

  // ---- start -----------------------------------------------------------------------------------------
  // The memories as last read are shown while the pedal is not connected
  try {
    const last = JSON.parse(localStorage.getItem(LAST_READ_KEY));
    if (last?.memories?.length) {
      info = { count: Math.max(...last.memories.map(([n]) => n)) };
      for (const [n, b64] of last.memories) {
        const memory = fromBase64(b64);
        const size = memory.length >= 8 ? new DataView(memory.buffer).getUint32(4, true) : 0;
        const data = size > 0 && size <= memory.length ? memory.slice(0, size) : memory;
        try { memories.set(n, { state: 'ok', data, memory, crcOk: true, patch: parsePatch(data) }); } catch (error) { memories.set(n, { state: 'error', error: error.message, memory }); }
      }
      for (let n = 1; n <= info.count; n++) if (!memories.has(n)) memories.set(n, { state: 'empty' });
      status(`Showing the memories as last read on ${new Date(last.at).toLocaleString('en-GB')}.`);
    }
  } catch {}
  if (!PEDALMIDI.supported()) status(NO_MIDI, 'danger');
  setConnected(false);
  renderBackups();
})();
