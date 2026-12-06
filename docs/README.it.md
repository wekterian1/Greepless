<p align="center">
  <img src="../assets/greepless-logo.svg" alt="Greepless Blueprint Logo" width="96" height="96" />
</p>

<h1 align="center">Greepless · BlueprintUMLDiagram</h1>

<p align="center"><em>Smetti di cercare alla cieca. Guarda l’architettura.</em></p>

<p align="center">
  <a href="https://wekterian1.github.io/Greepless/"><strong>▶ Prova l’Anteprima Interattiva (GitHub Pages · Sola Lettura)</strong></a>
</p>

> **Lingue (Alfabeto Latino):** [English (US)](../README.md) | [Türkçe](README.tr.md) | [Español](README.es.md) | [Deutsch](README.de.md) | [Français](README.fr.md) | [Português](README.pt.md) | **Italiano**

**Greepless (`BlueprintUMLDiagram`)** è uno studio visuale di architettura autonomo che vive direttamente nella cartella del tuo progetto. Fai clic su **Scan Codebase** o **Open Project** per estrarre import reali e rotte `/api/` dal disco, rilevare scostamenti (**Drift**), proteggere i moduli stabili con lo **Scudo di Sistema** e gestire piani Mermaid/Obsidian — senza pacchetti `npm` né passaggi di build.

> **Nota onesta:** Sono ancora nuovo nella creazione di strumenti open-source e sto imparando strada facendo. Questo è un progetto agli inizi, quindi potrebbero esserci imperfezioni, bug o funzioni mancanti.

<p align="center">
  <img src="../assets/demo-intro-hub.gif" alt="Greepless Intro Animation" width="820" />
</p>

---

## Perché Greepless?

Quando un progetto cresce, diventa difficile ricordare quale file comunica con quale servizio, cosa è già stabile e cosa resta da fare. Con Greepless puoi:

- Copiare una sola cartella (`BlueprintUMLDiagram/`) in qualsiasi repository e avviarla con Node.js.
- Mappare il sistema su livelli chiari (`UI`, `API`, `Core`, `Middleware`, `Data`, `Test/Infra`).
- Proteggere i moduli stabili con lo **Scudo di Sistema** così l’IA modifica solo ciò che richiedi.
- Sincronizzare in entrambe le direzioni i file **Obsidian `.canvas` e `.md`** senza perdere metadati.
- Usare **modelli IA locali (Ollama)** o la **CLI locale Antigravity (`agy`)** per rivedere piani o aggiornare l’area di lavoro.

---

## Moduli Principali

### 1. Hub Griglia a 12 Moduli e Finestre Mobili
- Passa facilmente dall’**Hub Griglia** (panoramica a 12 schede) all’**Area Principale**.
- Comprimi qualsiasi lato con la barra a 4 pannelli (`Alto [U]`, `Sinistra [L]`, `Destra [R]`, `Basso [B]`) o attiva la **Modalità Zen (`[F]`)**.
- Fai doppio clic su una scheda o premi `[O]` per aprirla in una **finestra mobile** ridimensionabile.
- Include un’animazione opzionale `Gr` all’avvio e transizioni tra viste (disattivata di default per avvio in `0ms`; fai clic sul logo in alto a sinistra o usa `?splash=1` per riprodurla).

### 2. Area Principale e Mermaid Bidirezionale
- Trascina i nodi, collega i cavi, fai zoom sul cursore e usa il clic destro per le azioni rapide.
- Filtra per livello o premi `[I]` (**Solo I/O**) per isolare gli ingressi e le uscite dirette del nodo selezionato.
- Disegna riquadri **Area e Commento (`[C]`)** con priorità `P0–P3` per costruire una coda ordinata per l’IA.
- Esporta **Mermaid `flowchart LR` / `TD`** in tempo reale, importa diagrammi esistenti (**Unisci** o **Sostituisci**) e compila tutto in `compiled_blueprint.md`.
- **Scudo di Sistema (`🟢`):** Protegge esplicitamente i componenti funzionanti nel pacchetto compilato.

<p align="center">
  <img src="../assets/demo-canvas-mermaid.gif" alt="Main Canvas and Live Mermaid Sync" width="820" />
</p>

### 3. Obsidian Freeplan Bidirezionale (`.canvas` e `.md`)
- Apri e modifica i file **JSON Canvas 1.0** dal tuo vault locale preservando tutti i campi Obsidian (`color`, `subpath`, `fromEnd`, `toEnd`).
- Salvataggio atomico (`tmp` + `rename`) e rilevamento conflitti `mtime`/`sha256` (`409 Conflict`).
- **Cronologia integrata (Annulla / Ripristina / Snapshot)** in un clic.
- Editor Markdown integrato (**Modifica / Diviso / Anteprima**) e pieno supporto touch su mobile.

### 4. IA Locale (Ollama) e Antigravity CLI
- **Modalità Pianifica (Sola lettura + Visione):** Riassume localmente le immagini sul canvas tramite Ollama (`qwen2.5vl:7b`) ed esegue revisioni logiche senza modificare i file.
- **Modalità Costruisci (JSON strutturato):** Usa output JSON Schema (`qwen2.5-coder:7b`, `qwen3:1.7b`, `qwen3:8b`, `deepseek-r1:8b`) o `agy` CLI per creare/collegare schede e aggiornare le note `.md`.
- Personalizza ogni modello modificando i file Markdown in `skills/`.

<p align="center">
  <img src="../assets/demo-obsidian-ai.gif" alt="Obsidian Freeplan and Local AI" width="820" />
</p>

### 5. Ricerca Globale e CRUD (`Ctrl+K` / `/`)
- Cerca contemporaneamente nell’**Area Principale** e in **Freeplan (Obsidian)** da un unico pannello.
- Filtra per stato, modifica in linea, elimina elementi o salta direttamente al nodo.

### 6. Selettore Lingua Interfaccia (Alfabeto Latino)
- Cambia l’interfaccia principale (barra superiore, pannelli laterali, Hub Griglia e pulsanti chiave) tra **English (US)**, **Türkçe**, **Español**, **Deutsch**, **Français**, **Português** e **Italiano**. Alcune finestre secondarie e tutto il codice sorgente restano in **Native US English**.

---

## Ambito Attuale e Limiti

Per essere del tutto chiari su ciò che Greepless fa (e non fa) oggi:

- **Scansione statica leggera (non è un compilatore/LSP completo):** **Scan Codebase** (`GET /api/scan-codebase`) e **Open Project** analizzano file reali JS/TS (`require`/`import`/`export ... from`), HTML `<script>`, Python `import`, C/C++ `#include`, Kotlin/Java `import` e rotte `/api/`, segnalano lo scostamento (`POST /api/drift`) e mantengono lo Scudo di Sistema. Go/Rust, import dinamici e alias `@/` non sono ancora supportati.
- **Avvio immediato (`0ms`):** Lo splash animato `Gr` è disattivato di default (clic sul logo o `?splash=1`).
- **L’anteprima su GitHub Pages è in sola lettura:** Serve per provare l’interfaccia nel browser. Salvare su disco o usare Ollama in locale richiede l’avvio di `node server.js`.
- **Strumento in fase iniziale:** Sviluppato soprattutto su Windows + Node.js 18+; macOS e Linux non sono ancora stati testati a fondo.

---

## Avvio Rapido

Richiede **Node.js 18+** (nessun `npm install`).

```bash
# Avvio in locale (predefinito: http://127.0.0.1:4173)
node BlueprintUMLDiagram/server.js

# Specifica cartella progetto, porta o nome personalizzato
node BlueprintUMLDiagram/server.js --root ./mio-progetto --port 4173 --name "MioProgetto"

# Opzionale: esponi sulla rete locale (LAN)
node BlueprintUMLDiagram/server.js --lan
```

Apri **`http://localhost:4173/`** nel browser.

### Variabili d’Ambiente (Opzionali)

| Variabile | Predefinito | Scopo |
| :--- | :--- | :--- |
| `PORT` | `4173` | Porta del server HTTP |
| `HOST` | `127.0.0.1` | Indirizzo di ascolto (`--lan` o `0.0.0.0` per LAN) |
| `OBSIDIAN_VAULT_ROOT` | `~/Documents/obsidian` | Percorso predefinito del vault Obsidian |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Endpoint locale Ollama (solo localhost per sicurezza SSRF) |
| `AGY_CLI_PATH` | Automatico (`agy`) | Percorso personalizzato per la CLI Antigravity |

---

## Scorciatoie da Tastiera

Le scorciatoie a singolo tasto si mettono in pausa automaticamente quando scrivi nei campi di testo.

| Scorciatoia | Azione |
| :--- | :--- |
| `Ctrl+K` / `/` | Apri o chiudi Ricerca Globale e CRUD |
| `Ctrl+S` | Salva il Blueprint o `.canvas` / `.md` corrente |
| `U` / `L` / `R` / `B` | Mostra o nascondi i pannelli Alto / Sinistra / Destra / Basso |
| `F` | Modalità Zen o Adatta Vista in Freeplan |
| `O` / `Doppio clic` | Apri modulo o nodo selezionato in finestra mobile |
| `I` | Attiva il filtro Solo I/O nell’Area Principale |
| `C` | Apri o chiudi il pannello Area e Commento (`P0–P3`) |
| `Frecce` / `1–9` | Naviga tra nodi o moduli |
| `Clic destro` | Apri menu contestuale |
| `Esc` | Chiudi pannello/menu, salta intro o annulla selezione |

---

## Sicurezza e Privacy

- **Localhost per impostazione predefinita:** Ascolta solo su `127.0.0.1` salvo uso esplicito di `--lan` o `--host`.
- **Nessun CORS aperto (`*`):** Risposte solo same-origin con `X-Content-Type-Options: nosniff`.
- **Protezione path traversal:** Verifica i percorsi reali nel vault e blocca `..`, byte nulli e `.obsidian/` (`403 Forbidden`).
- **Protezione SSRF:** Le chiamate IA locali consentono solo `127.0.0.1`, `localhost` o `::1`.
- **`.gitignore` pulito:** Configurazioni locali, cache di visione e allegati in `saves/blueprint/` sono esclusi da Git.

---

## Eseguire i Test

```bash
node BlueprintUMLDiagram/tests/test_security_hardening_ic.js
node BlueprintUMLDiagram/tests/test_offline_icons_and_readme_ic.js
node BlueprintUMLDiagram/tests/test_code_graph_scanner_ic.js
node BlueprintUMLDiagram/tests/test_demo_shim_and_crud_ic.js
node BlueprintUMLDiagram/tests/test_standalone_studio.js
node BlueprintUMLDiagram/tests/test_order_pipeline_ic.js
node BlueprintUMLDiagram/tests/test_event_bus_ic.js
node BlueprintUMLDiagram/tests/obsidian-freeplan.test.js
node BlueprintUMLDiagram/tests/obsidian-ai-history.test.js
node BlueprintUMLDiagram/tests/test_doc_reader_ic.js
node BlueprintUMLDiagram/tests/learn_ic01_mermaid.js
node BlueprintUMLDiagram/tests/lesson00_config_rules.js
node -e "require('./BlueprintUMLDiagram/engine/obsidian-vault-store').selfTest()"
node -e "require('./BlueprintUMLDiagram/engine/obsidian-canvas-codec').selfTest()"
```

---

## Struttura del Progetto

```text
BlueprintUMLDiagram/
├── server.js                    # Server HTTP Node.js senza dipendenze e router API
├── index.html                   # Interfaccia IDE a pagina singola
├── config.js                    # Livelli, priorità e modelli iniziali
├── assets/                      # Logo vettoriale SVG (greepless-logo.svg)
├── docs/                        # README localizzati in alfabeto latino
├── engine/                      # Parser, vault store, codec canvas, IA e visione
├── ui/                          # Tema scuro, Hub Griglia, Freeplan, Ricerca/CRUD, Splash, i18n
├── skills/                      # Prompt di competenze modificabili per modello (.md)
├── infra/queue/                 # Event bus, ACL guard, policy e validatore
├── saves/                       # Stato iniziale (cache locali in .gitignore)
└── tests/                       # Suite di test unitari ed E2E deterministici
```
