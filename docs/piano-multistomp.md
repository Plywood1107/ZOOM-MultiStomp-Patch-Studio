# Piano: tutti i pedali della linea ZOOM MultiStomp

Stato: bozza del 2026-11-17, da approvare prima di scrivere codice.

## 1. Obiettivo e vincoli

- Portare su ZOOM MultiStomp Studio tutti i MultiStomp elencati su <https://zoomcorp.com/it/it/multi-effects/>, con le funzioni principali: **Effects**, **Patch builder**, **Pedal manager**.
- Ogni pagina dei pedali nuovi è **beta**: barra fissa sotto l'header "Beta — Help us" con un pulsante che apre il modulo di contatto (`data-report="contact"` di `site/report.js`, stesso bot Telegram; nessun indirizzo email pubblicato).
- **Non toccare i pedali già presenti** (MS-60B+, MS-50G+, MS-70CDR+): né i loro dati, né le loro regole, né il loro testo. Le sole modifiche ammesse sono quelle condivise e inevitabili (vedi §5), da approvare.
- Landing (`site/index.html`) aggiornata con le foto dei nuovi pedali, ritagliate e convertite in `.webp`.
- Regole del progetto invariate: sito solo in inglese, testo dell'Effects List copiato alla lettera, niente dialoghi nativi, niente layout mobile, `stamp-update` prima di ogni deploy.

## 2. I pedali

Già presenti: MS-60B+ (testato), MS-50G+ e MS-70CDR+ (in test). Da aggiungere:

| Pedale | Tipo | Effetti | Effetti per patch | Memorie | App / file | Dati disponibili |
|---|---|---|---|---|---|---|
| **MS-200D+** | drive (giallo) | 200+ drive | 2 | 250 | Handy Guitar Lab (iOS), `.zptc` | Effects List PDF (15 MB), Patch Memory List, manuale, supplemento v1.20, firmware 1.30; zoom-zt2 `zoom_fx_HGL/zoom_fx/MS200DPLUS/list_sorted.txt` |
| **MS-80IR+** | amp + IR | 23 amp/cab, 12 effetti, 5 Studio Sounds | 1 amp + 1 ambience + 1 effetto | 80 | Handy Guitar Lab (iOS), IR Loader | Effects List PDF, Patch Memory List, manuale, supplemento v1.10, firmware 1.10; zoom-zt2 `MS80IRPLUS/list_sorted.txt` |
| **MS-90LP+** | looper | 8 LOOP FX, 68 ritmi | — | 100 | nessuna app, trasferimento file USB | solo manuale e supplemento v1.10 (nessun Effects List né Patch list) |
| **MS-50G** (1ª gen.) | chitarra | 100 + 72 (Effect Manager) | 6 | 50 | nessuna app, niente `.zptc` | Effects List PDF sul sito di supporto; protocollo SysEx documentato dalla comunità |
| **MS-60B** (1ª gen.) | basso | 58 (da verificare) | 4 (da verificare) | 50 | come sopra | come sopra |
| **MS-70CDR** (1ª gen.) | spaziale | 86 (da verificare) | 6 | 50 | come sopra | come sopra |

I valori "da verificare" vanno confermati sui PDF ufficiali al punto F1.

### Cosa cambia tra le famiglie

- **Famiglia "+" con Handy Guitar Lab (MS-200D+, MS-80IR+):** stesso formato `.zptc` e stesso protocollo SysEx dell'MS-60B+ (zoom-zt2 li tratta insieme). Si riusano `zptc.js`, `pedal-midi.js`, builder e pedal manager; cambiano numero di slot, memorie, `targetMask` e vincoli. È il lavoro meno rischioso.
  - MS-200D+: 2 effetti per patch, 250 memorie (la lista "On the pedal" deve scorrere bene e caricare a pagine).
  - MS-80IR+: la catena non è libera (uno slot amp, uno ambience, uno effetto): il builder deve mostrare slot tipizzati. Il caricamento delle IR personali **non** si fa (lo fa IR Loader di ZOOM); le IR compaiono solo come parametro.
- **MS-90LP+:** è un looper, non un multieffetto a catena. Niente Patch builder né `.zptc`. Proposta: solo una pagina **Effects** (gli 8 LOOP FX e i 68 ritmi presi dal manuale) e una Guide; Pedal manager rinviato finché non si conosce il protocollo (probabilmente diverso).
- **Prima generazione (MS-50G, MS-60B, MS-70CDR):** formato patch e comandi SysEx diversi, niente Handy Guitar Lab. Serve un codec nuovo (`site/zoom-ms-gen1.js` + `tools/`) e un pedale simulato nuovo. Il Pedal manager parte **in sola lettura** (leggere memorie, salvarle in My patches, scaricarle); la scrittura arriva solo dopo che un tester ha fatto backup e read-back su un pedale vero, come per l'MS-60B+. Export: un file proprio (`.json` con i byte della patch), non `.zptc`.

## 3. Cosa ha ogni pedale nuovo

Cartella `site/<pedale>/` come `site/ms-70cdr/`:

- `pedal.js` (id, nome, slot, memorie, `targetMask`, URL dei PDF e del manuale inglese, `tested: false`, `beta: true`).
- `effects-data.js` estratto con `tools/extract-effects-list.py` dal PDF ufficiale, testo alla lettera e controllato parola per parola; `firmware-data.js` da zoom-zt2.
- `assets/effects/fx-NNN.png`: le immagini degli effetti, estratte dall'Effects List PDF come per l'MS-70CDR+ (la cartella `~/Downloads/zoom` contiene solo le 8 foto dei pedali, non le immagini degli effetti).
- `advice-rules.js` con fonti per il tipo di strumento (regole minime: limiti del manuale come errori, ordine come tip); `node tools/advice-test.mjs` esteso.
- Pagine: `index.html` (Effects), `builder.html`, `pedal-manager.html`, `guide.html`, `resources.html`, `help.html`. Niente Tone ideas.
- `documentazione/<pedale>/`: copie dei PDF scaricati (Effects List, Patch list, manuale EN, supplementi).

### Funzioni beta

Nei pedali nuovi restano fuori le funzioni beta/avanzate dei pedali attuali (da confermare, vedi §7): Tone ideas, rule pack, Audition, Undo delle scritture sul pedale. Restano: Effects con dettaglio, Patch builder con DSP e Advice di base, My patches con sync dell'account, Pedal manager con lettura, scrittura con backup e read-back, Backups.

### Barra beta "Help us"

Componente condiviso nuovo (`site/beta-bar.js` + regole in `fullscreen.css`), attivato da `<body data-beta>`: barra fissa sotto l'header, testo "Beta — this pedal has not been tested on real hardware yet. Own one? Tell us." e pulsante **Write to us** che apre `report.js` in modalità contact. I pedali esistenti mantengono la loro barra "Testing" attuale.

## 4. Landing e immagini

- Le 8 foto (517 × 528 px, sfondo trasparente) vanno ritagliate al bordo del pedale e convertite in `.webp` in `site/landing/` (`pedal-ms200d.webp`, `pedal-ms80ir.webp`, `pedal-ms90lp.webp`, `pedal-ms50g-gen1.webp`, …). Le foto di MS-50G+, MS-60B e MS-70CDR+ già presenti sulla landing non si sostituiscono.
- Sono piccole rispetto a quelle attuali (854 × 1266): sulla landing vanno in una griglia "More MultiStomp pedals (beta)" sotto le tre schede esistenti, non nell'hero.
- Ogni scheda: foto, nome, tipo, tag **Beta**, 4 icone di effetti, pulsante "Open … studio".
- Aggiornare titolo, description e dati strutturati con `node tools/seo-tags.mjs` (nuove righe nella tabella) e il testo del box "too small" di `fullscreen.js` se cita i pedali.

## 5. File condivisi da toccare (unica eccezione al "non modificare")

Aggiungere un pedale oggi richiede di toccare: `deploy/pedals.mjs`, `site/account.js` (`PEDALS`), `site/sw.js`, `tools/seo-tags.mjs`, `tools/stamp-update.mjs`, `tools/check-sources.mjs`, `tools/firmware-audit.mjs`, `tools/fullscreen-test.mjs`, `tools/auth-test.mjs`, `deploy/admin-pages.mjs`, `README.md`, `CLAUDE.md`, e il **menu dei pedali scritto a mano in ogni pagina HTML** (anche quelle dei pedali esistenti).

Proposta, primo passo del lavoro: un solo elenco `site/pedals.js` (id, nome, tipo, stato) letto da menu, account, service worker e test; nelle pagine esistenti cambia solo il menu, che viene generato da quell'elenco. Contenuto e comportamento dei pedali esistenti restano identici, verificato da `fullscreen-test`, `e2e-test` e `pedal-manager-test` prima e dopo.

## 6. Fasi

- **F0 — Fondamenta (nessun pedale nuovo visibile).** `site/pedals.js` e menu generato; barra beta; pedali nuovi nel sync account e nella console admin; test esistenti tutti verdi.
- **F1 — Dati.** Scaricare i PDF in `documentazione/`, estrarre effetti e immagini, confrontare con zoom-zt2, confermare i numeri della tabella §2.
- **F2 — MS-200D+.** Effects, Patch builder (2 slot), Pedal manager (250 memorie), guide, help, resources, landing. Test: advice, midi (pedale simulato con 250 memorie e 2 slot), fullscreen, e2e.
- **F3 — MS-80IR+.** Come F2 con slot tipizzati amp / ambience / effetto e regole dei limiti come errori.
- **F4 — MS-90LP+.** Pagina Effects (LOOP FX e ritmi dal manuale) e Guide; niente builder né pedal manager.
- **F5 — Prima generazione, sola lettura.** Codec gen1 + pedale simulato; Effects e Patch builder con export proprio; Pedal manager che legge e salva.
- **F6 — Prima generazione, scrittura.** Solo dopo un test su pedale vero da parte di un tester (backup + read-back).
- Ogni fase: `stamp-update`, test, commit, deploy, verifica del dominio ufficiale.

**Stato (2026-11-18):**
- F0 fatta. F1 fatta (PDF, estrazione verbatim, confronto con zoom-zt2).
- F2 (MS-200D+) e F3 (MS-80IR+): **ridotte** a Effects, Guide, Resources e Pedal manager in sola lettura (§14). Patch builder, My patches, scrittura e Pedal audition aspettano gli ID e un pedale vero (§13, §15). Gli ID: MS-80IR+ 40 su 41, MS-200D+ 73 su 217.
- F4 (MS-90LP+) fatta come da decisione.
- F5 e F6 (prima generazione): non iniziate, ambito da decidere.
- Fatti oltre il piano: MS-50G+ in beta (barra beta con "Help us test"), landing con sei pedali e box Help wanted per tutti i pedali in beta o in test, link diretti a Effects, Patch builder e Pedal manager su ogni scheda, SEO della Home. Funzioni future: §15.

## 7. Decisioni (2026-11-17)

1. Funzioni beta nei pedali nuovi: **solo Pedal audition** (`audition.js`). Niente Tone ideas, rule pack, Undo delle scritture sul pedale.
2. Prima generazione (MS-50G, MS-60B, MS-70CDR senza "+", modelli diversi dai tre "+" già sul sito, che restano come sono): **da decidere**.
3. MS-90LP+: solo Effects + Guide. Approvato.
4. Menu generato da `site/pedals.js`: approvato; ogni pedale nella sua sottocartella `site/<folder>/`.
5. Barra beta "Beta — this pedal has not been tested on real hardware yet. Own one? Tell us." con **Write to us**: approvata.

## 8. F0 fatto (2026-11-17)

- `site/pedals.js`: l'elenco dei pedali (id, cartella, nome, tipo, etichetta, `beta`).
- `node tools/pedals.mjs` scrive il menu dei pedali di tutte le pagine (l'altro pedale si apre sulla stessa pagina quando esiste, altrimenti su Effects) e, nelle pagine dei pedali `beta: true`, la barra `.fs-note.fs-beta` subito sotto l'header, con il pulsante che apre Contact us di `report.js`. `--check` non cambia nulla e fallisce se una pagina non è aggiornata o se `deploy/pedals.mjs`, `PEDALS` di `site/account.js`, `CORE` di `site/sw.js` o `PEDAL.id` dei `pedal.js` non corrispondono.
- Unico cambiamento visibile sui pedali esistenti: nei menu di builder, guide, resources, help e pedal manager il link agli altri pedali porta alla stessa pagina (prima a volte portava a Effects); nella guida dell'MS-70CDR+ l'etichetta "Testing" del menu ha lo stesso colore delle altre pagine.
- Stile della barra in `fullscreen.css` (`?v=fs42-20261117` in tutte le pagine). Provata su una copia del sito con l'MS-70CDR+ marcato beta: barra visibile, il pulsante apre Contact us con il nome del pedale.
- Un pedale nuovo si aggiunge con una riga in `site/pedals.js`, in `deploy/pedals.mjs` e in `PEDALS` di `site/account.js`, con le sue pagine in `CORE` di `site/sw.js`, e poi lanciando `node tools/pedals.mjs`.
- Test: `e2e-test` e `sync-test` passano. `fullscreen-test` (builder a 800 × 640: "Download .zptc off screen") e `pedal-manager-test` ("a local edit offers to update the linked pedal memory") falliscono, ma falliscono uguali anche senza queste modifiche: vanno sistemati a parte.

## 9. F1 in corso (2026-11-17)

- PDF ufficiali scaricati da zoomcorp.com in `documentazione/ms-200dplus/` (Effects List, Patch list, manuale EN, supplemento v1.20, Handy Guitar Lab), `documentazione/ms-80irplus/` (FX list, Patch list, manuale EN, supplemento v1.10, Handy Guitar Lab) e `documentazione/ms-90lpplus/` (manuale IT e supplemento v1.10; il manuale inglese esiste solo in HTML: <https://zoomcorp.com/manuals/ms-90lpplus-en/>).
- **MS-80IR+:** `python3 tools/extract-effects-list.py documentazione/ms-80irplus/E_MS-80IRplus_FX-list.pdf --images DIR` dà 23 AMP, 5 STUDIO AMBIENCE, 8 TOOL, 4 DELAY con testo e immagini; la sezione USER IR produce 4 voci sbagliate (testo esplicativo, non effetti): da trattare a mano.
- **MS-200D+:** impaginazione diversa, quindi nuova modalità `--layout 200d` dell'estrattore (quella di default non cambia: l'MS-50G+ dà ancora 127 effetti). `python3 tools/extract-effects-list.py documentazione/ms-200dplus/E_MS-200Dplus_EffectsList.pdf --layout 200d --images DIR` dà **217 effetti** (BOOSTER 23, OVERDRIVE 60, DISTORTION 51, FUZZ 44, PREAMP 22, TOOL 17), ognuno con nome, descrizione, riga CHARACTER (campo `character`; i 17 TOOL non l'hanno), parametri e immagine. Le 10 ★ (compressori, limiter, EXCITER) sono segnate `handyGuitarLab: true`. Controllo parola per parola: le 10.533 parole delle pagine 3–44 del PDF (senza titoli, numeri di pagina, ★ ed etichette del disegno delle manopole) corrispondono esattamente a quelle estratte. Come è letto il PDF: le colonne dei parametri si spostano (le schede TOOL non hanno il disegno delle manopole), quindi il nome del parametro è ciò che sta a sinistra della colonna della descrizione; le etichette delle manopole (HelveticaNeue, Hiragino) sono escluse; quattro nomi sono a 9.8 pt (EAGLE, FIREBALL, KRAMPUS, BLACK OPTICAL COMPRESSOR); una descrizione lunga è centrata sul nome, quindi ogni paragrafo va al nome più vicino. Immagini larghe 203–204 px e alte 203–275 px (le schede non sono tutte uguali): da uniformare prima di `assets/effects/`.
- zoom-zt2 `MS200DPLUS/list_sorted.txt` ha solo 73 voci: gli id firmware degli altri effetti vanno cercati (firmware 1.30 o export da Handy Guitar Lab) prima del Patch builder (F2).
- Prossimo: completare l'estrazione MS-200D+, controllo parola per parola sui PDF, poi `site/ms-200d/effects-data.js` e `assets/effects/`.

## 10. MS-200D+: pagina Effects (2026-11-17)

- `site/ms-200d/`: `index.html` (Effects), `guide.html`, `resources.html`, `pedal.js` (`idsPending: true`, 2 effetti, 250 memorie), `effects-data.js` e `firmware-data.js` scritti da `python3 tools/ms200d-data.py`, 217 immagini `assets/effects/fx-NNN.png` portate a 204 × 256 come gli altri pedali. La riga CHARACTER del PDF è in `EFFECT_CHARACTER` (non ancora mostrata).
- Nel menu: "MS-200D+ drive" con etichetta Beta; barra beta con Write to us su tutte e tre le pagine. Niente Patch builder né Pedal manager: gli id e il DSP degli effetti non si conoscono (`firmware-data.js` vuoto). `app.js` con `PEDAL.idsPending` mostra "DSP not known yet" al posto di "Handy Guitar Lab add-on"; gli altri pedali non cambiano.
- `site/pedals.js` ha `sync: false` per l'MS-200D+: niente patch da sincronizzare, quindi resta fuori da `deploy/pedals.mjs` e da `PEDALS` di `account.js` (nessun deploy del server necessario). Pagine e immagini nel `CORE` di `sw.js` (cache `ms60b-v38`); SEO in `tools/seo-tags.mjs`, orario in `tools/stamp-update.mjs`; il testo "window too small" di `fullscreen.js` cita l'MS-200D+.
- `tools/fullscreen-test.mjs` legge le voci del menu da `site/pedals.js`. Test: fullscreen 132/133 (l'unico errore è quello già presente: "Download .zptc off screen" a 800 × 640), e2e 21, advice 82, sync 13.
- Da fare: landing con la foto dell'MS-200D+; poi gli id firmware (Patch builder, Pedal manager, Pedal audition).

## 11. MS-80IR+: pagina Effects (2026-11-17)

- `python3 tools/ms80ir-data.py` scrive `site/ms-80ir/effects-data.js`, `firmware-data.js` (vuoto: id e DSP non noti) e 41 immagini 204 × 256 dall'Effects List ufficiale: 23 AMP, 5 STUDIO AMBIENCE, 1 USER IR (l'effetto IR), 8 TOOL, 4 DELAY. Le tre voci lette come effetti nella pagina USER IR erano paragrafi di spiegazione: scartate. Controllo parola per parola: tutte le parole delle schede corrispondono; mancano solo quelle del blocco introduttivo "Impulse response (IR) overview" (pagina 9), che non è una scheda.
- Pagine `site/ms-80ir/` (Effects, Guide, Resources con manuale EN/IT, Effects List, Patch Memory List, supplemento v1.10, manuale IR Loader) con barra beta; `pedal.js` con `idsPending`, `maxEffects: 3` (un amp, un'ambience, un altro effetto), 80 memorie. In `site/pedals.js` con `sync: false`; SEO, orario, service worker (`ms60b-v39`) e testo "window too small" aggiornati.
- Test: stessi di prima (fullscreen 132/133 con l'errore già presente, e2e 21, advice 82, sync 13). Non ancora pubblicato.
- Per il Patch builder dell'MS-80IR+ servono slot tipizzati (amp, ambience, altro) e gli id degli effetti.

## 12. MS-90LP+: Effects e Guide (2026-11-17)

- Il pedale è un looper senza Effects List né formato di patch: i dati vengono dal manuale inglese (copia in `documentazione/ms-90lpplus/E_MS-90LPplus_manual.html`; il PDF inglese non esiste) con `python3 tools/ms90lp-data.py` → `site/ms-90lp/loop-data.js`: 8 LOOP FX, il suggerimento sui LOOP FX "unlatch", 68 ritmi (n. 1–68, con misura; il n. 63 METRONOME non ha misura nel manuale) e 8 righe di specifiche, parola per parola.
- Pagine `site/ms-90lp/`: `index.html` (Effects: tabella dei LOOP FX, ritmi con ricerca per nome e filtro per misura, specifiche), `guide.html`, `resources.html` (manuale EN/IT, supplemento v1.10, guida all'aggiornamento del firmware). Barra beta con Write to us. Niente Patch builder né Pedal manager, come deciso.
- In `site/pedals.js` (kind `looper`, `sync: false`), service worker `ms60b-v40`, SEO, orario e testo "window too small". Test come prima (fullscreen 132/133 con l'errore già presente, e2e 21, advice 82, sync 13). Pedal audition non c'è: nessun effetto da ascoltare.

## 13. ID firmware: cosa si trova (2026-11-17)

- **MS-80IR+**: la lista di zoom-zt2 (`MS80IRPLUS.txt`) copre 40 effetti su 41 (manca solo IR) con ID e DSP %; la corrispondenza con la Effects List segue l'ordine dei gruppi (AMP 0x04…, TOOL 0x06…, DELAY 0x08…, STUDIO 0x0f…). Si possono riempire `site/ms-80ir/firmware-data.js` per quei 40; l'IR resta senza ID.
- **MS-200D+, verifica del 2026-11-18**: gli ID non valgono da un pedale all'altro (`0x06000010` è NoiseGate sull'MS-200D+ e un effetto di modulazione sugli altri; `0x01000070` è EP Drive sull'MS-200D+ e ZNR o 160 COMP altrove), quindi non si possono prendere dagli altri pedali. La lista di zoom-zt2 viene dal catalogo dei download di Handy Guitar Lab (`zoom_fx_HGL`): 40 nomi su 73 coincidono con l'Effects List, ma gli effetti di fabbrica sembrano varianti di CMNDRV0–5, quindi dare quegli ID agli effetti di fabbrica con lo stesso nome resta un'ipotesi. `firmware-data.js` resta vuoto finché il backup delle memorie di fabbrica (prova 1 di `ms-200d/help.html`) non lo chiarisce.
- **MS-200D+**: zoom-zt2 elenca solo 73 effetti su 217 (drive 0x01–0x04: 28 voci, che combaciano per nome con la Effects List; poi 0x05, 0x06, 0x1d). Il firmware ufficiale contiene solo i moduli comuni `CMNDRV0–5.ZD2` e `BLANK.ZD2`: gli altri effetti sembrano varianti parametrizzate di quei moduli, quindi gli ID non si ricavano dai dati disponibili. Serve un'esportazione `.zptc` di Handy Guitar Lab da un MS-200D+ reale (o da un tester).
- Il Patch builder richiede anche regole di formato per pedale (targetMask, slot: MS-200D+ 2 effetti, 250 memorie, bit di routing parallelo nel byte 32 di PRM2; MS-80IR+ 1 amp + 1 ambience + 1 altro, 80 memorie): non verificabili senza hardware. Issue di riferimento in zoom-zt2: #95, #82, #114.

## 14. Pedal manager in sola lettura per i beta (2026-11-17)

- `site/pedal-reader.js` e `pedal-reader.css`, pagine `ms-200d/pedal-manager.html` e `ms-80ir/pedal-manager.html`: connessione USB, lettura di tutte le memorie (nome dal PTCF, effetti per nome dove l'ID è noto, altrimenti `ID 0x…`), backup grezzi nel browser (ultimi 5, `<id>-usb-backups`), download `.zptc` e JSON. L'MS-200D+ ha inoltre una scrittura sperimentale di una sola memoria: backup automatico, conferma, comando singolo e read-back byte per byte; l'MS-80IR+ resta in sola lettura. Nessun My patches né Patch builder: il formato dei patch di questi pedali non è verificato su hardware. Test: `tools/pedal-reader-test.mjs` (pedale simulato, verifica lettura, backup, assenza di scrittura sull'MS-80IR+ e scrittura controllata sull'MS-200D+).
- MS-80IR+: `firmware-data.js` ha 40 effetti su 41 (zoom-zt2); l'IR resta senza ID.
- Per andare oltre (My patches, builder e scrittura verificata in produzione) serve un export `.zptc`, una lettura e una scrittura con ripristino su un pedale vero.

## 15. Funzioni che si potrebbero implementare (2026-11-18)

Stato: nessuna è iniziata. Ordine per ogni pedale: prima ciò che non richiede hardware.

### MS-90LP+ (looper: Effects e Guida, nessuna catena di effetti)

1. **Fatto (2026-11-18), pagina Loop tools.** **Calcolatore di durata del loop** — tempo, misura e battute → durata, e il contrario; mostra il tempo di registrazione che resta (manuale: 90 minuti per loop, oltre 13 ore in totale). Solo dati già presenti.
2. **Fatto (2026-11-18), pagina Loop tools, solo nel browser.** **Pianificatore di brano / scaletta** — per ogni sezione: ritmo (uno dei 68), tempo, misura, LOOP FX; foglio stampabile; salvato nel browser (e nell'account, se si aggiunge il pedale ai documenti sincronizzati).
3. **Fatto (2026-11-18), pagina Loop tools, con fonti (Guitar World, manuale ZOOM).** **Guida ai LOOP FX con ricette** — REVERSE, HALF SPEED, DOUBLE SPEED, HOLD, opzione "unlatch": quando usarli e come combinarli. Il testo ufficiale resta alla lettera; le ricette sono testo a parte, con fonti.
4. **Fatto (2026-11-18), pagina Loop tools, con fonti (Stringjoy, BOSS, Guitar World): testo, non regole di Advice (il looper non ha catena).** **Regole d'uso con gli altri pedali** — looper prima o dopo gli effetti, effetti dentro il loop o sul segnale diretto; regole di Advice con fonti citate.
5. **Fatto (2026-11-18), pagina Loop tools: tap tempo e metronomo.** **Elenco ritmi più comodo** — tap tempo e ascolto del tempo con un metronomo (nessun audio dei ritmi ufficiali: copyright).
6. **Pedal manager in lettura** — solo con un pedale vero: protocollo USB non verificato, le memorie contengono audio (backup molto grandi).

### MS-200D+ e MS-80IR+ (beta)

1. **ID degli effetti dell'MS-200D+** — 144 di 217 mancano: serve un export `.zptc` di Handy Guitar Lab da un pedale vero (o da un tester).
2. **ID dell'IR dell'MS-80IR+** — manca solo quello.
3. **Patch builder** con regole per pedale: MS-200D+ 2 effetti e 250 memorie (routing parallelo, byte 32 di PRM2); MS-80IR+ 1 amp, 1 ambience e 1 altro effetto, 80 memorie. Da verificare su hardware.
4. **My patches** e sincronizzazione con l'account (i pedali con `sync: true` in `site/pedals.js`, `deploy/pedals.mjs`, `PEDALS` di `site/account.js`).
5. **Scrittura nel Pedal manager** con backup e lettura di controllo, come sull'MS-60B+: dopo i punti 1–3 e un test su un pedale vero.
6. **Pedal audition** (l'unica funzione beta prevista per i nuovi pedali).
7. **Advice** con regole e fonti per drive (MS-200D+) e amp/IR (MS-80IR+).

### Tutti i pedali nuovi

- **Pedali di prima generazione** (MS-50G, MS-60B, MS-70CDR): ambito ancora da decidere; foto già in `/Users/tonga/Downloads/zoom`.
- **Test con tester**: fatto (2026-11-18). `help.html` per MS-200D+, MS-80IR+ e MS-90LP+, con "Help us test" nella barra beta e nel box Help wanted della home. Per MS-200D+ e MS-80IR+ la prova principale è il backup di tutte le memorie con il Pedal manager in sola lettura, da confrontare con la Patch Memory List per trovare gli ID mancanti.
- **Test già noti**: risolti il 2026-11-18. «Download .zptc» fuori schermo a 800 × 640 (il campo R OUT nascosto non occupa più spazio) e «a local edit offers to update the linked pedal memory after reading the pedal» (il collegamento memoria ↔ My patches usa la patch salvata; Read again aspetta il pedale). `fullscreen-test` e `pedal-manager-test` passano tutti.
