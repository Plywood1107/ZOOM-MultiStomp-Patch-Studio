// Codec for ZOOM .zptc (PTCF) patch files, shared by the site (builder.js) and the CLI (tools/zptc.mjs).
// Requires EFFECTS_DATA, FIRMWARE_DATA and DSP_SCALE to be loaded first. PEDAL is optional; when present its
// targetMask and maxEffects configure the current model.
//
// Structure derived from the exported patches in patches/ and from mungewell/zoom-zt2 (decode_preset.py):
//   "PTCF" u32 size, u32 version(2), u32 slotCount, 10 bytes (target mask + opaque metadata), 10-char name, slotCount × u32 effect ID
//   "TXJ1" u32 len + text, "TXE1" u32 len + description
//   "EDTB" u32 len, slotCount × 24 byte: bit 0 = ON, bit 1–29 = ID, then parameters 5×12 / 3×8 / 4×12 bits (little endian)
//   "PRM2" u32 len(32) + patch data (partly known), "NAME" u32 len(32) + 28-char name + 4 zero bytes
// Slot 0 is the BLANK that Handy Guitar Lab shows at the start of the chain (ID 0, ON): we reproduce it.

const ZPTC = (() => {
  const effects = EFFECTS_DATA.map(([name, category, , , , params], i) => {
    // No firmware entry (MS-50G+ Handy Guitar Lab add-ons): the effect ID is unknown, so it cannot be written
    const [dsp, lcd, fxId] = FIRMWARE_DATA[i] ?? [null, '', null];
    return { index: i, name, category, params, lcd, id: fxId ? parseInt(fxId, 16) : null, dsp: dsp === null ? null : +(dsp * DSP_SCALE).toFixed(2) };
  });
  const known = effects.filter(e => e.id !== null);
  const byId = new Map(known.map(e => [e.id, e]));
  const byName = new Map(known.flatMap(e => [[e.name.toLowerCase(), e], [e.lcd.toLowerCase(), e]]));

  const WIDTHS = [12, 12, 12, 12, 12, 8, 8, 8, 12, 12, 12, 12];
  const ENTRY = 24;
  const DEFAULT_TARGET_MASK = 0x00080000; // MS-60B+ fallback for callers that do not load pedal.js
  const PEDAL_TARGET_MASK = typeof PEDAL !== 'undefined' && Number.isInteger(PEDAL.targetMask) ? PEDAL.targetMask : DEFAULT_TARGET_MASK;
  const MAX_EFFECTS = typeof PEDAL !== 'undefined' && Number.isInteger(PEDAL.maxEffects) ? PEDAL.maxEffects : 6;
  const NAME_CHARS = /^[!%&'+,\-.=_ A-Za-z0-9]*$/; // characters accepted by Handy Guitar Lab
  const hex = s => Uint8Array.from(s.match(/../g), b => parseInt(b, 16));
  const toHex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  const DEFAULT_HEADER = '00000000000000000000';
  // PRM2 of an exported patch with a single effect and no amp (patches/01base.zptc).
  const PRM2_TEMPLATE = '000000000000000000802c000000000000000000000000000000000000008007';
  // The source layout names bits 105–108 of PRM2 `rightPosition`. The source does not document the
  // pedal's user-facing position mapping, so the codec preserves the raw value. One hardware read is
  // calibrated: on an MS-60B+ with five effects, raw 2 is R OUT between effects 1 and 2.
  const PRM2_RIGHT_POSITION_START = 105;
  const PRM2_RIGHT_POSITION_WIDTH = 4;
  // Hidden parameters (beyond the documented ones) seen in exports.
  const HIDDEN_DEFAULTS = { 'BASS AMP': { 8: 2 } };
  // Decimal ranges whose encoding was confirmed by importing generated patches into Handy Guitar Lab.
  const VERIFIED_DECIMAL = new Set(['-12.0 – 12.0', '-20.0 – 20.0']);
  // Ranges stored as a knob step (0 = minimum) rather than as the value shown. shown: the value shown at each step.
  // MID-FREQ "32 Hz – 6.3 kHz": 32 steps. All 32 were read on the AMPG SVT: 9 from exports (patches/mid-freq/) and
  // the whole scale from the display of the MS-60B+ (firmware 1.20) while the knob was turned, with the steps read
  // back over MIDI (2026-10-27). verifiedOn: the effects whose steps were read on the pedal. The other amps with the
  // same range (SMR400, B-MAN100, AC 370) are assumed to use the same steps, so for them the codec stays unverified.
  // Step 13 (220 Hz) is the default.
  const STEP_TABLES = {
    '32 Hz – 6.3 kHz': {
      steps: 32, fallback: 13, verifiedOn: ['AMPG SVT'],
      shown: {
        0: '32 Hz', 1: '40 Hz', 2: '50 Hz', 3: '63 Hz', 4: '70 Hz', 5: '80 Hz', 6: '100 Hz', 7: '120 Hz', 8: '140 Hz', 9: '150 Hz',
        10: '160 Hz', 11: '180 Hz', 12: '200 Hz', 13: '220 Hz', 14: '250 Hz', 15: '300 Hz', 16: '350 Hz', 17: '400 Hz', 18: '450 Hz',
        19: '500 Hz', 20: '630 Hz', 21: '800 Hz', 22: '1.0 kHz', 23: '1.2 kHz', 24: '1.6 kHz', 25: '2.0 kHz', 26: '2.5 kHz',
        27: '3.0 kHz', 28: '3.6 kHz', 29: '4.0 kHz', 30: '4.5 kHz', 31: '6.3 kHz'
      }
    }
  };

  // ---- displayed value ⇄ stored value -----------------------------------------------------------
  // verified: rule confirmed on exports; otherwise inferred by analogy (check on the pedal).
  // Returns null when the format is not decoded yet: the raw value is needed.
  function codec(range, pname = '', effect = '') {
    const r = range.replace(/\s+/g, ' ').trim();
    const table = STEP_TABLES[r];
    if (table) {
      const max = table.steps - 1;
      const known = Object.keys(table.shown).map(Number);
      return {
        kind: 'number', min: 0, max, step: 1, verified: !!table.verifiedOn?.includes(effect), fallback: table.fallback,
        encode: v => { const n = Number(v); if (!(Number.isInteger(n) && n >= 0 && n <= max)) throw new Error(`${pname} ${v} is not a step 0–${max}`); return n; },
        decode: s => s,
        // The value shown by the pedal at a step, or the known values on either side
        label: s => table.shown[s] ?? `step ${s} (${table.shown[Math.max(...known.filter(k => k < s))]} – ${table.shown[Math.min(...known.filter(k => k > s))]})`
      };
    }
    const num = r.match(/^(-?\d+(?:\.\d+)?) – (-?\d+(?:\.\d+)?)$/);
    if (num) {
      const [min, max] = [parseFloat(num[1]), parseFloat(num[2])];
      const decimal = num[1].includes('.');
      if (decimal && !(/\.0$/.test(num[1]) && Math.abs(min) >= 10)) return null; // e.g. Q 0.5 – 16.0: unknown step
      const step = decimal ? 0.5 : 1;
      const fallback = min < 0 && max > 0 ? 0 : /^(VOL|OUTPUT)$/.test(pname) ? Math.min(80, max) : min + Math.round((max - min) / 2 / step) * step;
      return {
        kind: 'number', min, max, step, verified: !decimal || VERIFIED_DECIMAL.has(r), fallback,
        encode: v => { const n = Number(v); if (!(n >= min && n <= max)) throw new Error(`${pname} ${v} is outside ${r}`); return Math.round((n - min) / step); },
        decode: s => +(min + s * step).toFixed(decimal ? 1 : 0)
      };
    }
    const offRange = r.match(/^OFF(?:,| –) (\d+)(?: – (\d+))?$/); // "OFF, 1 – 6" or "OFF – 100"
    if (offRange) {
      const [min, max] = offRange[2] ? [+offRange[1], +offRange[2]] : [1, +offRange[1]];
      return {
        kind: 'off-number', min, max, step: 1, verified: false, fallback: /^(IN|GAIN)\d?$/.test(pname) ? Math.round(max / 2) : 'OFF', // OFF on an amp input would silence it
        encode: v => { if (String(v).toUpperCase() === 'OFF') return 0; const n = Number(v); if (!(n >= min && n <= max)) throw new Error(`${pname} ${v} is outside ${r}`); return n - min + 1; },
        decode: s => s === 0 ? 'OFF' : s + min - 1
      };
    }
    if (!r.includes('–') && r.split(',').length > 1) {
      const options = r.split(',').map(o => o.trim());
      return {
        kind: 'enum', options, verified: !r.includes('♩'), fallback: options[0],
        encode: v => { const i = options.findIndex(o => o.toLowerCase() === String(v).toLowerCase()); if (i < 0) throw new Error(`${pname} ${v} is not one of ${options.join(', ')}`); return i; },
        decode: s => options[s] ?? { raw: s, range: r }
      };
    }
    return null;
  }

  // ---- bit packing --------------------------------------------------------------------------------
  function unpackEntry(bytes) {
    let e = 0n;
    for (let i = ENTRY - 1; i >= 0; i--) e = (e << 8n) | BigInt(bytes[i]);
    const on = (e & 1n) === 1n;
    const id = Number((e >> 1n) & ((1n << 29n) - 1n));
    let pos = 30n;
    const raw = WIDTHS.map(w => { const v = Number((e >> pos) & ((1n << BigInt(w)) - 1n)); pos += BigInt(w); return v; });
    return { on, id, raw, tail: Number(e >> pos) }; // tail: leftover bits after the 12 parameters
  }
  function packEntry({ on, id, raw, tail = 0 }) {
    let e = BigInt(tail);
    for (let i = WIDTHS.length - 1; i >= 0; i--) {
      const w = BigInt(WIDTHS[i]); const v = BigInt(raw[i] ?? 0);
      if (v >= 1n << w) throw new Error(`parameter ${i + 1} = ${v} does not fit in ${w} bits`);
      e = (e << w) | v;
    }
    e = (e << 29n) | BigInt(id);
    e = (e << 1n) | (on ? 1n : 0n);
    const out = new Uint8Array(ENTRY);
    for (let i = 0; i < ENTRY; i++) { out[i] = Number(e & 0xffn); e >>= 8n; }
    return out;
  }

  function readBits(bytes, start, width) {
    let value = 0n;
    for (let i = bytes.length - 1; i >= 0; i--) value = (value << 8n) | BigInt(bytes[i]);
    return Number((value >> BigInt(start)) & ((1n << BigInt(width)) - 1n));
  }
  function rightPositionRawFromPrm2(input) {
    const bytes = input instanceof Uint8Array
      ? input
      : typeof input === 'string' && /^[0-9a-f]{64}$/i.test(input) ? hex(input) : null;
    return bytes?.length === 32 ? readBits(bytes, PRM2_RIGHT_POSITION_START, PRM2_RIGHT_POSITION_WIDTH) : null;
  }
  function writeBits(bytes, start, width, value) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0 || n >= 2 ** width) throw new Error(`PRM2 raw field must be an integer from 0 to ${2 ** width - 1}`);
    let packed = 0n;
    for (let i = bytes.length - 1; i >= 0; i--) packed = (packed << 8n) | BigInt(bytes[i]);
    const shift = BigInt(start);
    const mask = ((1n << BigInt(width)) - 1n) << shift;
    packed = (packed & ~mask) | (BigInt(n) << shift);
    for (let i = 0; i < bytes.length; i++) { bytes[i] = Number(packed & 0xffn); packed >>= 8n; }
  }
  function rightPositionLabel(raw, effectCount) {
    if (!Number.isInteger(raw) || raw < 0 || raw > 15 || !Number.isInteger(effectCount) || effectCount < 2) return null;
    return raw === 2 ? 'between effects 1 and 2' : null;
  }
  function rightPositionOptionLabel(raw, effectCount) {
    const label = rightPositionLabel(raw, effectCount);
    return label ? `${label} (raw ${raw}, verified)` : `raw ${raw} (position not decoded)`;
  }

  // ---- byte helpers -------------------------------------------------------------------------------
  const latin1 = (bytes, from, to) => String.fromCharCode(...bytes.subarray(from, to));
  const text = (str, len) => Uint8Array.from(String(str).padEnd(len, ' ').slice(0, len), c => c.charCodeAt(0) & 0xff);
  const u32 = (bytes, off) => new DataView(bytes.buffer, bytes.byteOffset).getUint32(off, true);
  const u32le = n => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; };
  const concat = parts => { const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let o = 0; parts.forEach(p => { out.set(p, o); o += p.length; }); return out; };
  const chunk = (tag, data) => concat([text(tag, 4), u32le(data.length), data]);
  const equal = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  function defaultHeader() {
    const header = hex(DEFAULT_HEADER);
    new DataView(header.buffer).setUint32(0, PEDAL_TARGET_MASK, true);
    return header;
  }

  // ---- decode -------------------------------------------------------------------------------------
  function decode(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (bytes.length < 36 || latin1(bytes, 0, 4) !== 'PTCF') throw new Error('Not a PTCF file or truncated header');
    const size = u32(bytes, 4), version = u32(bytes, 8), slots = u32(bytes, 12);
    if (size < 36 || size > bytes.length) throw new Error(`Invalid declared size ${size} for ${bytes.length} bytes`);
    if (version !== 2) throw new Error(`Unsupported PTCF version ${version}; this codec supports version 2 only`);
    if (slots > Math.floor((size - 36) / 4)) throw new Error('The effect table exceeds the declared file size');
    const body = bytes.subarray(0, size);
    const header = body.slice(16, 26);
    const targetMask = u32(body, 16);
    const shortName = latin1(body, 26, 36);
    let off = 36;
    const ids = []; for (let i = 0; i < slots; i++, off += 4) ids.push(u32(body, off));
    const chunks = {};
    while (off < size) {
      if (size - off < 8) throw new Error('Truncated PTCF section header');
      const tag = latin1(body, off, off + 4), len = u32(body, off + 4);
      if (len > size - off - 8) throw new Error(`Section ${tag} exceeds the declared file size`);
      if (tag in chunks) throw new Error(`Duplicate PTCF section ${tag}`);
      chunks[tag] = body.slice(off + 8, off + 8 + len); off += 8 + len;
    }
    if (!chunks.EDTB || chunks.EDTB.length !== slots * ENTRY) throw new Error('Invalid EDTB section');
    if (!chunks.PRM2 || chunks.PRM2.length !== 32) throw new Error('Invalid PRM2 section');
    const entries = [];
    for (let i = 0; i < slots; i++) entries.push(unpackEntry(chunks.EDTB.subarray(i * ENTRY, (i + 1) * ENTRY)));
    entries.forEach((e, i) => { if (e.id !== ids[i]) throw new Error(`Slot ${i} ID differs between header and EDTB`); });
    // Exports from Handy Guitar Lab start with a BLANK slot (ID 0); patches stored on the pedal may not
    const slot0 = entries[0];
    const blank = slot0?.id === 0;
    const fxEntries = blank ? entries.slice(1) : entries;
    return {
      name: chunks.NAME ? latin1(chunks.NAME, 0, 28).trimEnd() : shortName.trimEnd(),
      shortName: shortName.trimEnd(),
      description: chunks.TXE1 ? latin1(chunks.TXE1, 0).replace(/\0+$/, '').trimEnd() : '',
      targetMask,
      dspTotal: +fxEntries.reduce((s, e) => s + (byId.get(e.id)?.dsp ?? 0), 0).toFixed(2),
      effects: fxEntries.map((entry, i) => {
        const fx = byId.get(entry.id);
        const params = {};
        fx?.params.forEach(([pname, , range], p) => {
          const c = codec(range, pname);
          params[pname] = c ? c.decode(entry.raw[p]) : { raw: entry.raw[p], range };
        });
        return {
          slot: i + 1,
          effect: fx ? fx.name : `UNKNOWN 0x${entry.id.toString(16)}`,
          id: `0x${entry.id.toString(16).padStart(8, '0')}`,
          on: entry.on,
          dsp: fx?.dsp ?? null,
          params,
          raw: entry.raw,
          ...(entry.tail ? { tail: entry.tail } : {})
        };
      }),
      ...(!blank ? { _noBlank: true } : slot0.on && slot0.raw.every(v => v === 0) && !slot0.tail ? {} : { _slot0: slot0 }),
      ...(version !== 2 ? { _version: version } : {}),
      ...(toHex(header) === toHex(defaultHeader()) ? {} : { _header: toHex(header) }),
      ...(chunks.TXJ1?.length ? { _txj1: toHex(chunks.TXJ1) } : {}),
      ...(bytes.length > size ? { _trailing: toHex(bytes.slice(size)) } : {}),
      ...(chunks.PRM2 ? { _prm2: toHex(chunks.PRM2), rightPositionRaw: readBits(chunks.PRM2, PRM2_RIGHT_POSITION_START, PRM2_RIGHT_POSITION_WIDTH) } : {})
    };
  }

  // ---- encode -------------------------------------------------------------------------------------
  // spec: { name, selected?, rightPositionRaw?, effects: [{ effect | id, on?, params?: { NAME: value | { raw } }, raw?: [12] }] }
  function encode(spec) {
    const name = String(spec.name ?? '').trim();
    if (!name) throw new Error('The patch needs a name');
    if (!NAME_CHARS.test(name)) throw new Error('The name contains characters the pedal does not accept');
    const list = spec.effects ?? [];
    // empty: a cleared memory, only the BLANK slot
    if ((list.length < 1 && !spec.empty) || list.length > MAX_EFFECTS) throw new Error(`A patch holds 1 to ${MAX_EFFECTS} effects`);
    const warnings = [];
    if (typeof PEDAL !== 'undefined' && PEDAL.targetEvidence === 'unknown') warnings.push('The target mask for this pedal has not been verified on hardware; treat this .zptc file as experimental.');
    const entries = spec._noBlank ? [] : [spec._slot0 ?? { on: true, id: 0, raw: [] }];
    for (const item of list) {
      const fx = item.id ? byId.get(parseInt(item.id, 16)) : byName.get(String(item.effect).toLowerCase());
      if (!fx) throw new Error(`Unknown effect: ${item.effect ?? item.id}`);
      const raw = item.raw ? [...item.raw] : new Array(12).fill(0);
      if (!item.raw) Object.entries(HIDDEN_DEFAULTS[fx.category] ?? {}).forEach(([i, v]) => { raw[i] = v; });
      fx.params.forEach(([pname, , range], p) => {
        const c = codec(range, pname);
        const given = item.params && pname in item.params;
        if (!given && item.raw) return;
        const value = given ? item.params[pname] : c ? c.fallback : { raw: 0 };
        if (!given) warnings.push(`${fx.name}: ${pname} not set, using ${typeof value === 'object' ? 'raw value 0' : value}`);
        if (value && typeof value === 'object') { raw[p] = value.raw; return; }
        if (!c) throw new Error(`${fx.name} ${pname}: range "${range}" is not decoded yet, use { "raw": n }`);
        raw[p] = c.encode(value);
      });
      entries.push({ on: item.on !== false, id: fx.id, raw, tail: item.tail ?? 0 });
    }
    const dsp = entries.reduce((s, e) => s + (byId.get(e.id)?.dsp ?? 0), 0);
    if (dsp > 100) warnings.push(`Estimated DSP load ${dsp.toFixed(1)}%: the pedal will show PROCESS OVERFLOW`);

    const prm2 = hex(spec._prm2 ?? PRM2_TEMPLATE);
    // _prm2Refresh: keep the patch data of an existing patch (_prm2) but recompute the bits that depend on the chain
    if ((!spec._prm2 || spec._prm2Refresh) && list.length) {
      // byte 20: one bit per entry holding an amp (bit = entry index + 1); byte 10, bits 5–7: entry selected for editing
      // (index from 0, the BLANK counts as an entry: the pedal wrote 5 for its last slot, 0 in patches nobody edited).
      // spec.selected is the position in the chain, from 1.
      if (spec._prm2Refresh) prm2[20] = 0;
      entries.forEach((e, i) => { if (byId.get(e.id)?.category === 'BASS AMP') prm2[20] |= 1 << (i + 1); });
      const first = entries.length - list.length; // 1 with the BLANK in front, 0 without
      const kept = prm2[10] >> 5;
      const selected = spec.selected ?? (spec._prm2Refresh && kept >= first && kept < first + list.length ? kept - first + 1 : 1);
      if (!(selected >= 1 && selected <= list.length)) throw new Error(`"selected" must be between 1 and ${list.length}`);
      prm2[10] = (prm2[10] & 0x1f) | ((first + selected - 1) << 5);
    }
    if (spec.rightPositionRaw !== undefined && spec.rightPositionRaw !== null) writeBits(prm2, PRM2_RIGHT_POSITION_START, PRM2_RIGHT_POSITION_WIDTH, spec.rightPositionRaw);

    const description = spec.description ? text(spec.description, (spec.description.length + 4) & ~3) : new Uint8Array(0);
    const file = concat([
      text('PTCF', 4), u32le(0), u32le(spec._version ?? 2), u32le(entries.length),
      hex(spec._header ?? toHex(defaultHeader())),
      text(spec.shortName ?? name, 10),
      concat(entries.map(e => u32le(e.id))),
      chunk('TXJ1', spec._txj1 ? hex(spec._txj1) : new Uint8Array(0)),
      chunk('TXE1', description),
      chunk('EDTB', concat(entries.map(packEntry))),
      chunk('PRM2', prm2),
      chunk('NAME', concat([text(name, 28), new Uint8Array(4)]))
    ]);
    const trailing = spec._trailing ? hex(spec._trailing) : new Uint8Array(0);
    new DataView(file.buffer).setUint32(4, file.length, true);
    return { file: concat([file, trailing]), warnings, dsp };
  }

  // Re-encodes a decoded patch from its raw values: the result must be byte-for-byte identical.
  function roundtrip(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const spec = decode(bytes);
    const { file } = encode({ ...spec, empty: !spec.effects.length, effects: spec.effects.map(({ id, on, raw, tail }) => ({ id, on, raw, tail })) });
    return equal(file, bytes);
  }

  // The bytes to write to a pedal memory, in the layout the pedal stores itself: no BLANK slot in front. Files from
  // the builder and Handy Guitar Lab start with a BLANK (ID 0), but patches saved on the pedal never have one (factory
  // memory 10, memory 53, a LINE SELECTOR patch saved on an MS-70CDR+). Written as it is, the BLANK costs one of the
  // 6 entries a memory holds (a full chain then lost its last effect, MS-60B+ 2026-10-28) and the MS-70CDR+ shows it
  // as an empty effect unit next to the others (tester report, 2026-11-15). So every patch with at least one effect is
  // re-encoded without it (amp bits and cursor move one entry down); an empty patch keeps its BLANK, the only entry.
  function forPedal(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const spec = decode(bytes);
    if (spec._noBlank || !spec.effects.length) return bytes;
    const selected = Math.min(Math.max(parseInt(spec._prm2.slice(20, 22), 16) >> 5, 1), spec.effects.length); // BLANK layout: entry = position
    return encode({ ...spec, _noBlank: true, _prm2Refresh: true, selected, effects: spec.effects.map(({ id, on, raw, tail }) => ({ id, on, raw, tail })) }).file;
  }

  return { effects, byId, byName, codec, decode, encode, roundtrip, forPedal, rightPositionLabel, rightPositionOptionLabel, rightPositionRawFromPrm2, MAX_EFFECTS, NAME_CHARS };
})();
