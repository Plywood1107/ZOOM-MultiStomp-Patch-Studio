// Single source for the public version label and release communication.
// The account menu reads this object today; the version-news popup can consume it next.
(() => {
  const entries = [
    {
      date: '2026-11-23',
      kind: 'Compatibility',
      title: 'Trusted MS Plus protocol reference',
      objects: 'The project now records thammer/zoom-explorer as a trusted, tested reference for the documented MS Plus MIDI commands and patch transport, especially the MS-50G+ path. Model-specific effect IDs and memory layouts for the other pedals still require their own evidence.'
    },
    {
      date: '2026-11-23',
      kind: 'Compatibility',
      title: 'Multi-pedal expansion audit',
      objects: 'The development tooling now inventories the remaining compatibility gaps: 24 MS-50G+ add-on effect IDs, the MS-80IR+ USER IR slot and the unmapped MS-200D+ catalog. It reports missing evidence without inventing IDs; confirmed pedal exports, backups or firmware artifacts can be added incrementally.'
    },
    {
      date: '2026-11-22',
      kind: 'Beta',
      title: 'Experimental live patch controls',
      objects: 'Live mode now exposes experimental effect selection, tempo, routing, R OUT, tuner and pedal-status controls for the MS-60B+, MS-50G+ and MS-70CDR+. They affect the pedal or edit buffer only; support is still unverified on beta pedals and firmware versions.'
    },
    {
      date: '2026-11-22',
      kind: 'Compatibility',
      title: 'MS-70CDR patch conversion groundwork',
      objects: 'The studio now carries an audited effect-ID map, an experimental decoder for original MS patch payloads and a converter to MS-70CDR+. The decoder shows known legacy effect names while preserving raw data; the converter accepts decoded JSON or original binary payloads, handles common parameter aliases and the Ping-Pong Delay variant, falls back to raw values otherwise, and produces a .zptc file plus a report with conversion totals and unmatched-parameter details. The CLI exits with a warning for partial translation or any raw-parameter fallback. Full parameter-scale conversion remains experimental.'
    },
    {
      date: '2026-11-12',
      kind: 'Beta',
      title: 'Pedal audition and Live mode',
      objects: 'Beta controls are available from the account menu and are off by default. Pedal audition plays clean bass reference loops from the computer output; Live mode sends supported edits to the pedal edit buffer.'
    },
    {
      date: '2026-11-12',
      kind: 'Navigation',
      title: 'Pedal model links',
      objects: 'Pedal model links are kept together so each supported ZOOM model can be reached from the studio navigation and its own tools.'
    },
    {
      date: '2026-11-12',
      kind: 'Sync',
      title: 'Pedal patch and local patch sync',
      objects: 'The link between the patch read from the pedal and the patch saved locally is tracked together with account sync, so changes can be compared before they are saved or sent.'
    }
  ];

  window.SITE_UPDATES = Object.freeze({
    version: '1.1',
    pushedAt: '2026-11-29T18:32Z',
    released: '2026-11-14',
    entries: Object.freeze(entries.map(entry => Object.freeze(entry))),
    latest: entries[0]
  });
})();
