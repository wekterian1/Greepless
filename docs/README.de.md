<p align="center">
  <img src="../assets/greepless-logo.svg" alt="Greepless Blueprint Logo" width="96" height="96" />
</p>

<h1 align="center">Greepless · BlueprintUMLDiagram</h1>

<p align="center"><em>Weniger suchen. Die Architektur direkt sehen.</em></p>

<p align="center">
  <a href="https://wekterian1.github.io/Greepless/"><strong>▶ Interaktive UI-Vorschau testen (GitHub Pages · Schreibgeschützt)</strong></a>
</p>

> **Sprachen (Lateinische Schrift):** [English (US)](../README.md) | [Türkçe](README.tr.md) | [Español](README.es.md) | **Deutsch** | [Français](README.fr.md) | [Português](README.pt.md) | [Italiano](README.it.md)

**Greepless (`BlueprintUMLDiagram`)** ist ein eigenständiges visuelles Architektur-Studio, das direkt in deinem Projektordner läuft. Mit **Scan Codebase** und **Open Project** liest es echte Datei-Imports und `/api/`-Routen direkt von der Festplatte, erkennt Abweichungen (**Drift**), schützt stabile Module mit dem **System-Schutzschild** und verwaltet Mermaid/Obsidian-Pläne — ohne `npm`-Pakete und ohne Build-Schritt.

> **Ehrlicher Hinweis:** Ich bin noch neu in der Entwicklung von Open-Source-Tools und lerne beim Bauen dazu. Dieses Projekt befindet sich in einer frühen Phase — es kann noch Ecken, Kanten, Fehler oder fehlende Funktionen geben.

<p align="center">
  <img src="../assets/demo-intro-hub.gif" alt="Greepless Intro Animation" width="820" />
</p>

---

## Warum Greepless?

Wenn ein Projekt wächst, verliert man schnell den Überblick, welche Datei mit welchem Dienst verbunden ist und welche Bereiche bereits stabil laufen. Mit Greepless kannst du:

- Einen einzigen Ordner (`BlueprintUMLDiagram/`) in jedes Repository legen und mit Node.js starten.
- Dein System klar nach Ebenen gliedern (`UI`, `API`, `Core`, `Middleware`, `Data`, `Test/Infra`).
- Stabile Module mit dem **System-Schutzschild** markieren, damit KI-Werkzeuge nur geplante Bereiche anfassen.
- In beide Richtungen mit **Obsidian-`.canvas`- und `.md`-Dateien** synchronisieren, ohne Metadaten zu verlieren.
- **Lokale KI-Modelle (Ollama)** oder die lokale **Antigravity CLI (`agy`)** für Plan-Reviews und Canvas-Updates nutzen.

---

## Kernmodule

### 1. 12-Modul Grid-Hub & Schwebende Fenster
- Wechsle direkt zwischen dem **Grid-Hub** (12-Karten-Übersicht) und dem **Haupt-Canvas**.
- Klappe jeden Randbereich über die 4-Panel-Leiste ein (`Oben [U]`, `Links [L]`, `Rechts [R]`, `Unten [B]`) oder nutze den **Zen-Modus (`[F]`)**.
- Doppelklicke auf eine Karte oder drücke `[O]`, um das Modul in einem verschiebbaren, skalierbaren **schwebenden Fenster** zu öffnen.
- Mit optionaler `Gr`-Startanimation und Ansichtsübergängen (standardmäßig deaktiviert für `0ms`-Start; Klick auf das Logo oben links oder `?splash=1` zum Abspielen).

### 2. Haupt-Canvas & Bidirektionales Mermaid
- Verschiebe Knoten per Drag-and-Drop, verbinde Leitungen, zoome am Mauszeiger und öffne Aktionen per Rechtsklick.
- Filtere nach Ebenen oder drücke `[I]` (**Nur E/A**), um nur direkte Ein- und Ausgänge des gewählten Knotens anzuzeigen.
- Zeichne **Bereichs- & Kommentarboxen (`[C]`)** mit `P0–P3`-Prioritäten für eine geordnete KI-Aufgabenliste.
- Exportiere **Mermaid `flowchart LR` / `TD`** live, importiere bestehenden Mermaid-Code (**Zusammenführen** oder **Ersetzen**) und erstelle `compiled_blueprint.md`.
- **System-Schutzschild (`🟢`):** Schützt laufende Komponenten ausdrücklich im kompilierten Aufgabenpaket.

<p align="center">
  <img src="../assets/demo-canvas-mermaid.gif" alt="Main Canvas and Live Mermaid Sync" width="820" />
</p>

### 3. Bidirektionales Obsidian Freeplan (`.canvas` & `.md`)
- Öffne und bearbeite **JSON Canvas 1.0**-Dateien aus deinem lokalen Vault inklusive aller Obsidian-Felder (`color`, `subpath`, `fromEnd`, `toEnd`).
- Atomares Speichern (`tmp` + `rename`) und `mtime`/`sha256`-Konflikterkennung (`409 Conflict`).
- Integrierter **Verlauf mit Rückgängig / Wiederholen und Snapshot-Wiederherstellung**.
- Eingebauter Markdown-Editor (**Bearbeiten / Geteilt / Vorschau**) sowie volle Touch-Unterstützung auf Mobilgeräten.

### 4. Lokale KI (Ollama) & Antigravity CLI
- **Plan-Modus (Nur Lesen + Vision):** Fasst Canvas-Bilder lokal mit Ollama (`qwen2.5vl:7b`) zusammen und prüft die Logik ohne Dateiänderungen.
- **Build-Modus (Strukturiertes JSON):** Erstellt/verbindet Karten und aktualisiert `.md`-Notizen über JSON-Schema (`qwen2.5-coder:7b`, `qwen3:1.7b`, `qwen3:8b`, `deepseek-r1:8b`) oder `agy` CLI.
- Passe jedes Modell über die Markdown-Skill-Dateien unter `skills/` an.

<p align="center">
  <img src="../assets/demo-obsidian-ai.gif" alt="Obsidian Freeplan and Local AI" width="820" />
</p>

### 5. Globale Suche & CRUD (`Ctrl+K` / `/`)
- Durchsuche **Haupt-Canvas** und **Freeplan (Obsidian)** in einem gemeinsamen Panel.
- Filtere nach Status, bearbeite Einträge direkt, lösche Elemente oder springe gezielt zum Knoten.

### 6. Sprachumschalter für die Oberfläche (Lateinische Schrift)
- Wechsle die Hauptoberfläche (Kopfzeile, Seitenleisten, Grid-Hub und Haupttasten) zwischen **English (US)**, **Türkçe**, **Español**, **Deutsch**, **Français**, **Português** und **Italiano**. Einzelne Detail-Dialoge und der gesamte Quellcode bleiben in **Native US English**.

---

## Aktueller Stand & Grenzen

Um offen zu zeigen, was Greepless heute leistet (und was nicht):

- **Leichtes statisches Scannen (kein vollständiger Compiler/LSP):** **Scan Codebase** (`GET /api/scan-codebase`) und **Open Project** erfassen reale JS/TS (`require`/`import`/`export ... from`), HTML `<script>`, Python `import`, C/C++ `#include`, Kotlin/Java `import` und `/api/`-Routen, melden Abweichungen (`POST /api/drift`) und bewahren deinen System-Schutzschild. Go/Rust, dynamische Imports und `@/`-Aliase werden noch nicht geparst.
- **Reibungsloser `0ms`-Start:** Der animierte `Gr`-Splash ist standardmäßig aus (Klick aufs Logo oder `?splash=1`).
- **GitHub-Pages-Vorschau ist schreibgeschützt:** Sie dient zum Ausprobieren der Oberfläche im Browser. Speichern auf der Festplatte und lokale Ollama-Modelle erfordern `node server.js` lokal.
- **Frühes Projekt:** Hauptsächlich unter Windows + Node.js 18+ entwickelt; unter macOS und Linux noch nicht ausführlich getestet.

---

## Schnellstart

Benötigt **Node.js 18+** (kein `npm install`).

```bash
# Lokal starten (Standard: http://127.0.0.1:4173)
node BlueprintUMLDiagram/server.js

# Eigenes Projektverzeichnis, Port oder Namen angeben
node BlueprintUMLDiagram/server.js --root ./mein-projekt --port 4173 --name "MeinProjekt"

# Optional: im lokalen Netzwerk (LAN) freigeben
node BlueprintUMLDiagram/server.js --lan
```

Öffne **`http://localhost:4173/`** im Browser.

### Umgebungsvariablen (Optional)

| Variable | Standard | Zweck |
| :--- | :--- | :--- |
| `PORT` | `4173` | HTTP-Server-Port |
| `HOST` | `127.0.0.1` | Bind-Adresse (`--lan` oder `0.0.0.0` für LAN) |
| `OBSIDIAN_VAULT_ROOT` | `~/Documents/obsidian` | Standard-Pfad zum Obsidian Vault |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Lokaler Ollama-Endpunkt (nur Localhost wegen SSRF-Schutz) |
| `AGY_CLI_PATH` | Automatisch (`agy`) | Eigener Pfad zur Antigravity CLI |

---

## Tastenkürzel

Einzelne Tasten pausieren automatisch beim Tippen in Eingabefeldern.

| Kürzel | Aktion |
| :--- | :--- |
| `Ctrl+K` / `/` | Globale Suche & CRUD öffnen/schließen |
| `Ctrl+S` | Aktuelles Blueprint oder `.canvas` / `.md` speichern |
| `U` / `L` / `R` / `B` | Oberes / Linkes / Rechtes / Unteres Panel umschalten |
| `F` | Zen-Modus oder Ansicht einpassen in Freeplan |
| `O` / `Doppelklick` | Gewähltes Modul oder Knoten im schwebenden Fenster öffnen |
| `I` | Filter „Nur E/A“ im Haupt-Canvas umschalten |
| `C` | Bereichs- & Kommentar-Panel (`P0–P3`) öffnen/schließen |
| `Pfeiltasten` / `1–9` | Zwischen Knoten oder Modulen wechseln |
| `Rechtsklick` | Kontextmenü öffnen |
| `Esc` | Panel/Menü schließen, Intro überspringen oder Auswahl leeren |

---

## Sicherheit & Datenschutz

- **Standardmäßig nur Localhost:** Bindet an `127.0.0.1`, sofern `--lan` oder `--host` nicht explizit gesetzt ist.
- **Kein offenes CORS (`*`):** Antworten nur für dieselbe Herkunft mit `X-Content-Type-Options: nosniff`.
- **Schutz vor Path Traversal:** Prüft reale Pfade im Vault und blockiert `..`, Null-Bytes und `.obsidian/` (`403 Forbidden`).
- **SSRF-Schutz:** Lokale KI-Anfragen erlauben nur `127.0.0.1`, `localhost` oder `::1`.
- **Saubere `.gitignore`:** Lokale Konfigurationen, Vision-Caches und Anhänge unter `saves/blueprint/` bleiben außerhalb von Git.

---

## Tests ausführen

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

## Projektstruktur

```text
BlueprintUMLDiagram/
├── server.js                    # Abhängigkeitsfreier Node.js-HTTP-Server & API-Router
├── index.html                   # Single-Page-IDE-Oberfläche
├── config.js                    # Ebenen, Prioritäten und Startvorlagen
├── assets/                      # Vektor-SVG-Logo (greepless-logo.svg)
├── docs/                        # Lokalisierte README-Dateien (Lateinische Schrift)
├── engine/                      # Parser, Vault-Store, Canvas-Codec, KI & Vision
├── ui/                          # Dark-Theme, Grid-Hub, Freeplan, Suche/CRUD, Splash, i18n
├── skills/                      # Bearbeitbare KI-Skill-Prompts (.md)
├── infra/queue/                 # Event-Bus, ACL-Guard, Policy & Validator
├── saves/                       # Startzustand (lokale Caches in .gitignore)
└── tests/                       # Deterministische Unit- & E2E-Tests
```
