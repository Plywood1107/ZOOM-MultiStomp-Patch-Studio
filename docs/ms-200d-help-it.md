# Aiutaci a testare lo ZOOM MS-200D+

Le pagine dell’MS-200D+ sono costruite a partire dall’**Effects List**, dalla **Patch Memory List** e dal manuale ufficiali ZOOM. Ci sono ancora due aspetti da verificare sull’hardware reale: l’ID della maggior parte degli effetti e il modo in cui vengono memorizzate le patch. Per questo non esiste ancora un Patch builder.

Il [Pedal manager](../site/ms-200d/pedal-manager.html) può leggere le memorie via USB e conservare nel browser dei backup grezzi. Ora dispone anche di una modalità di scrittura esplicitamente sperimentale: accetta un solo file locale `.zptc`, scrive una sola memoria selezionata dopo aver creato un backup e chiesto conferma, quindi rilegge la memoria e confronta i dati byte per byte. Non offre mai la scrittura in blocco.

Non è necessario fare tutto: anche un singolo test è utile. Se possiedi il pedale, indicaci quanto tempo puoi dedicare e organizzeremo insieme le verifiche in base al tempo disponibile.

## Verifiche necessarie

| Verifica | Cosa ci permette di capire | Durata indicativa | Cosa ci serve ricevere |
| --- | --- | --- | --- |
| Preparazione | Versioni del firmware e backup delle patch | 5 min | Versioni |
| 1. Leggere tutte le memorie | Se la lettura via USB funziona e quali effetti sono presenti nelle 250 memorie | 15 min | Un file di backup `.json` |
| 2. Scaricare il pacchetto di test | Patch leggibili, byte grezzi, informazioni sul pedale e log MIDI in un unico archivio | 1 min | Un file ZIP |
| 3. Caricare sperimentalmente una patch | Se una patch salvata o fornita può essere scritta e riletta senza modifiche | 10 min | Risultato e log MIDI se qualcosa fallisce |
| 4. Confrontare un parametro | Quali byte cambiano quando si modifica un singolo parametro del pedale | 10 min per modifica | File prima/dopo e valore mostrato dal pedale |
| 5. Creare e confrontare patch | ID e ordine degli effetti modificati direttamente sul pedale | 10 min per patch | File `.zptc` prima/dopo e impostazioni del pedale |

**In breve:** preparazione, verifica 1 e pacchetto di test richiedono circa 20 minuti. Le prime due verifiche richiedono soltanto l’MS-200D+, un cavo USB dati e un computer con Chrome o Edge. Il pacchetto ZIP ci fornisce le informazioni più utili senza scrivere nulla sul pedale.

## Cosa serve

- L’MS-200D+ e un cavo USB dati.
- Un computer con Chrome o Edge: il Pedal manager usa Web MIDI.
- La versione del firmware del pedale; il [manuale](https://zoomcorp.com/manuals/ms-200dplus-en/) spiega come visualizzarla.

La modalità di scrittura sperimentale accetta un file `.zptc` locale o una patch di test fornita da noi, lavora su una sola memoria leggibile, crea prima un backup, chiede conferma, esegue una sola scrittura e verifica il risultato rileggendo i dati byte per byte. Non offre scritture in blocco né modifiche automatiche silenziose.

Per ogni test di scrittura usa una memoria che puoi sacrificare. Tieni chiusi il Pedal manager e le altre applicazioni MIDI mentre modifichi le impostazioni dal pedale, usa un cavo USB dati e fermati se il pedale o la pagina mostrano un errore. Conserva il backup prima di procedere con qualsiasi altra operazione.

## Verifica 1: leggere tutte le memorie

**Circa 15 minuti.** Sul computer chiudi ogni altra applicazione MIDI, collega il pedale con il cavo USB e apri il [Pedal manager](../site/ms-200d/pedal-manager.html).

1. Premi **Connect**, autorizza l’accesso MIDI e attendi che vengano lette tutte le 250 memorie.
2. Premi **Back up all memories**, poi **Download** accanto al backup: otterrai un file `.json` contenente tutte le memorie così come sono state inviate dal pedale.
3. Se qualcosa non funziona, copia il messaggio mostrato dalla pagina.

Le memorie di un pedale mai modificato contengono le patch di fabbrica della [Patch Memory List](https://zoomcorp.com/media/documents/E_MS-200Dplus_Patchlist.pdf), quindi ogni effetto presente nel file può essere associato al suo nome. Sono utili anche le memorie modificate: indicaci quali sono e quali effetti contengono.

## Verifica 2: scaricare il pacchetto di test in sola lettura

**Circa 1 minuto.** Questa è la prima verifica consigliata per un tester remoto. Dopo la lettura di tutte le memorie, premi **Download test package (.zip)** nella sezione **Backups**. Il pacchetto viene creato interamente nel browser e non scrive nulla sul pedale.

Lo ZIP contiene un manifest con firmware e informazioni sulle memorie, i file `.zptc` leggibili, i byte grezzi completi delle memorie, un breve README e il log MIDI della sessione di lettura. Invia lo ZIP come unico file. Non rinominarne né modificarne il contenuto.

## Verifica 3: caricare sperimentalmente una patch

**Circa 10 minuti.** La modalità di scrittura sperimentale serve a testare il percorso di scrittura USB, non a rendere il pedale generalmente modificabile.

1. Leggi tutte le memorie e crea un nuovo backup completo.
2. Seleziona una memoria sacrificabile e verifica che il suo nome attuale sia presente nel backup.
3. Scegli un file `.zptc` fornito da noi o scaricato in precedenza, controlla la sorgente e la destinazione mostrate dalla pagina e conferma la scrittura singola.
4. Attendi la rilettura automatica. La pagina deve indicare una corrispondenza esatta; in caso contrario fermati e ripristina il backup.

Questo è il test completo per il caricamento delle patch: **non servono iPhone, iPad o Handy Guitar Lab**. Il test non dimostra però che il Patch builder sia già in grado di generare patch valide per MS-200D+: per quello bisogna prima decodificare formato e parametri.

## Verifica 4: confrontare un parametro

**Circa 10 minuti per modifica.** Questa verifica può essere eseguita senza Handy Guitar Lab, usando i controlli direttamente sul pedale.

1. Leggi e salva una patch prima di modificare qualsiasi cosa.
2. Cambia un solo parametro sul pedale e salvalo nella stessa memoria sacrificabile.
3. Leggi nuovamente la memoria e salva la versione successiva alla modifica.
4. Comunica il nome del parametro, il valore iniziale e quello finale, insieme ai due file. Il sito potrà produrre un report delle differenze byte per byte.

Modifica un solo valore alla volta. I primi risultati sono informazioni sul formato e non garantiscono ancora che il builder sappia interpretare quel parametro.

## Verifica 5: creare e confrontare patch

**Circa 10 minuti per patch.** Scollega il Pedal manager, usa i controlli dell’MS-200D+ per creare una patch con uno o due effetti e salvala in una memoria sacrificabile. Ricollega il manager e rileggi la memoria.

1. Scarica la patch dal manager e nominala indicando gli effetti e il loro ordine, per esempio `EAGLE + KRAMPUS.zptc`.
2. Cambia un effetto oppure inverti l’ordine direttamente sul pedale, salva nuovamente nella stessa memoria e rileggila.
3. Scarica la seconda patch e inviaci entrambi i file, gli effetti mostrati dal pedale e l’ordine utilizzato.

Questa procedura ci fornisce gli ID degli effetti e le informazioni sull’ordine senza Handy Guitar Lab. Se il pedale mostra una percentuale di utilizzo del processore, puoi annotarla, ma è facoltativo.

## Cosa succede ai risultati

Gli ID, le differenze tra i byte e le segnalazioni provenienti dall’hardware vengono integrati nei dati degli effetti e nel codec del sito. Con un numero sufficiente di prove verificate, l’MS-200D+ potrà avere un Patch builder e una sezione My patches. La scrittura dal Pedal manager resterà sperimentale finché un test su un pedale reale non avrà confermato il comportamento di backup, scrittura, rilettura e ripristino.
