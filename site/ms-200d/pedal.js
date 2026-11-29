// MS-200D+ settings for the shared scripts in site/ (see site/ms-60b/pedal.js).
// Effect IDs and parameter identity come from thammer/zoom-explorer (MIT); the target mask is confirmed from a firmware 1.00 USB read.
const PEDAL = {
  id: 'ms200d',
  name: 'Zoom MS-200D+',
  amp: 'Line',
  tested: false,
  builderExperimental: true,
  dspPending: true,
  targetMask: 0x00100000,
  targetEvidence: 'observed on firmware 1.00',
  testedFirmware: '1.00',
  maxEffects: 2, // the manual: two effects at the same time
  memories: 250,
  fxListUrl: 'https://zoomcorp.com/media/documents/E_MS-200Dplus_EffectsList.pdf',
  manualUrl: 'https://zoomcorp.com/manuals/ms-200dplus-en/',
  fwSourceUrl: 'https://github.com/thammer/zoom-explorer/blob/main/src/zoom-effect-ids-full-names-ms200dp.ts'
};
