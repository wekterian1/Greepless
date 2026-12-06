<p align="center">
  <img src="assets/greepless-logo.svg" alt="Greepless Blueprint Logo" width="84" height="84" />
</p>

<h1 align="center">Greepless</h1>

<p align="center">
  <strong>Stop grepping. See the architecture.</strong><br/>
  Zero-dependency visual architecture studio for live codebases, Mermaid diagrams, and Obsidian <code>.canvas</code> plans.
</p>

<p align="center">
  <a href="https://github.com/wekterian1/Greepless/actions/workflows/ci.yml"><img src="https://github.com/wekterian1/Greepless/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <img src="https://img.shields.io/badge/dependencies-0%20npm-10B981?style=flat-square" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/node-%3E%3D18-2563EB?style=flat-square" alt="Node.js 18+" />
  <img src="https://img.shields.io/badge/license-MIT-64748B?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <a href="https://wekterian1.github.io/Greepless/"><strong>▶ Live Interactive Demo</strong></a> ·
  <a href="#quick-start"><strong>Quick Start (<code>node server.js</code>)</strong></a> ·
  <a href="ARCHITECTURE.md"><strong>Architecture</strong></a> ·
  <a href="#security--privacy"><strong>Security</strong></a>
</p>

<p align="center">
  <sub><strong>English (US)</strong> · <a href="docs/README.tr.md">Türkçe</a> · <a href="docs/README.es.md">Español</a> · <a href="docs/README.de.md">Deutsch</a> · <a href="docs/README.fr.md">Français</a> · <a href="docs/README.pt.md">Português</a> · <a href="docs/README.it.md">Italiano</a></sub>
</p>

- **Scan real code in 1 click:** Extracts JS/TS, HTML, Python, C/C++, Kotlin/Java imports & `/api/` routes directly from disk and flags **code-to-diagram drift**.
- **Protect working code:** Mark stable modules with the **Working System Shield** and compile a single `compiled_blueprint.md` task pack for AI agents.
- **Zero lock-in, zero build step:** Plain Node.js HTTP server (`127.0.0.1` default) with two-way **Mermaid** & **Obsidian `.canvas`** sync and local **Ollama** support.

<p align="center">
  <img src="assets/demo-intro-hub.gif" alt="Greepless Intro and View Transition Animation" width="820" />
</p>

---

## Why Greepless?

When a project grows, it gets hard to remember which file talks to which service, what is already stable, and what still needs work. Greepless lets you:

- Drop one folder (`BlueprintUMLDiagram/`) into any repository and launch it with Node.js.
- Map your system visually across clear layers (`UI`, `API`, `Core`, `Middleware`, `Data`, `Test/Infra`).
- Protect stable code using the **Working System Shield** so AI tools only touch what you ask them to change.
- Sync two-way with **Obsidian `.canvas` and `.md` files** without losing Obsidian metadata.
- Run **local AI models (Ollama)** or the local **Antigravity CLI (`agy`)** to review plans or generate canvas changes.

---

## Core Modules

### 1. 12-Module Grid Hub & Floating Windows
- Switch cleanly between the **Grid Hub** (a 12-card overview of all tools) and the **Main Canvas**.
- Collapse any side of the workspace with a 4-panel dockbar (`Top [U]`, `Left [L]`, `Right [R]`, `Bottom [B]`) or enter **Zen Mode (`[F]`)**.
- Double-click any module card or press `[O]` to open it in a draggable, resizable floating window so you can work side by side.
- Includes an opt-in animated `Gr` splash and quick view-switch transitions (disabled by default for `0ms` startup; click the top-left logo or pass `?splash=1` to play, or press `Esc` to skip).

### 2. Main Architecture Canvas & Bidirectional Mermaid
- Drag and drop nodes, connect wires, zoom around your cursor, and right-click any node or blank space for quick actions.
- Filter by architecture layer or press `[I]` (**I/O Only**) to isolate the direct inputs and outputs of the selected node.
- Draw **Area & Comment boxes (`[C]`)** with `P0–P3` priority tags to build an ordered AI task queue.
- Export live **Mermaid `flowchart LR` / `TD`** diagrams, import existing Mermaid code (**Merge** or **Replace**), and compile everything into a single `compiled_blueprint.md` task pack.
- **Working System Shield (`🟢`):** Mark working components as shielded so compiled prompts explicitly instruct AI agents not to break them.

<p align="center">
  <img src="assets/demo-canvas-mermaid.gif" alt="Main Architecture Canvas, Working System Shield, and Live Mermaid Sync" width="820" />
</p>

### 3. Bidirectional Obsidian Freeplan (`.canvas` & `.md`)
- Open and edit Obsidian **JSON Canvas 1.0** files directly from your local vault while preserving custom fields (`color`, `subpath`, `fromEnd`, `toEnd`).
- Uses atomic writes (`tmp` + `rename`) and `mtime`/`sha256` conflict detection (`409 Conflict`) to prevent accidental overwrites.
- Built-in **Undo / Redo / Snapshot Rollback History** lets you restore any previous canvas state in one click.
- Edit linked Markdown notes with **Edit / Split / Preview** modes, plus full mobile touch support (1-finger pan, 2-finger pinch-zoom).

### 4. Local AI (Ollama) & Antigravity CLI
- **Plan Mode (Read-Only + Vision):** Summarizes images on your canvas locally with Ollama vision (`qwen2.5vl:7b`) and runs logic/architecture reviews without modifying files.
- **Build Mode (Structured Output):** Uses JSON Schema output (`qwen2.5-coder:7b`, `qwen3:1.7b`, `qwen3:8b`, `deepseek-r1:8b`) or `agy` CLI to add/connect cards, update `.md` notes, and refresh Mermaid graphs.
- Customize each model's behavior by editing the plain Markdown files inside `skills/`.

<p align="center">
  <img src="assets/demo-obsidian-ai.gif" alt="Obsidian Freeplan Canvas Sync and Local AI Build Mode" width="820" />
</p>

### 5. Unified Global Search & CRUD (`Ctrl+K` / `/`)
- Search across both the **Main Canvas** and **Freeplan (Obsidian)** from one drawer.
- Filter by status (`Working`, `Partial`, `Broken`, `Planned`), edit titles/notes inline, delete items, or jump straight to any node (`panTo`).

### 6. UI Language Switcher (Latin Script)
- Switch the main interface chrome (top bar, sidebars, Grid Hub, primary buttons, and placeholders) between **English (US)**, **Türkçe**, **Español**, **Deutsch**, **Français**, **Português**, and **Italiano** (`localStorage` persisted). Deeper tool modals and the entire source codebase remain in **Native US English**.

---

## Current Scope & Limitations

To be completely clear about what Greepless does (and does not do) today:

- **Lightweight static scanning (not a full compiler/LSP):** Clicking **Scan Codebase** (`GET /api/scan-codebase`) scans real JS/TS `require`/`import`, HTML `<script>`, Python `import`, C/C++ `#include`, Kotlin/Java `import`, and `/api/` route links and reports code-to-diagram drift (`POST /api/drift`) while preserving your Working System Shield statuses. Dynamic runtime imports, path aliases (`@/`), or Go/Rust are not parsed yet.
- **Zero-friction startup:** The animated `Gr` splash is disabled by default so you land straight on the canvas in `0ms` (click the top-left logo or pass `?splash=1` to play it on demand).
- **GitHub Pages preview is read-only:** The online demo lets you explore the UI safely in your browser. Saving changes to disk, syncing with your Obsidian vault, and calling local Ollama models require running `node server.js` locally.
- **Platform support:** Developed and verified on Windows + Node.js 18+; macOS and Linux paths follow standard POSIX/Node APIs and community testing is welcome.

---

## Quick Start

Requires **Node.js 18+** (no `npm install` needed).

```bash
# Start on localhost (default: http://127.0.0.1:4173)
node BlueprintUMLDiagram/server.js

# Point to a specific project folder, port, or display name
node BlueprintUMLDiagram/server.js --root ./my-project --port 4173 --name "MyProject"

# Optional: allow connections from your local network (LAN)
node BlueprintUMLDiagram/server.js --lan
```

Open **`http://localhost:4173/`** in your browser.

### Environment Variables (Optional)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `4173` | HTTP server port |
| `HOST` | `127.0.0.1` | Bind address (use `--lan` or `0.0.0.0` for LAN access) |
| `OBSIDIAN_VAULT_ROOT` | `~/Documents/obsidian` | Default Obsidian Vault path for Freeplan sync |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Local Ollama endpoint (localhost-only for SSRF safety) |
| `AGY_CLI_PATH` | Auto-detected (`agy`) | Custom path to the Antigravity CLI binary |

---

## Keyboard Shortcuts

Single-key shortcuts pause automatically while you are typing in any input, textarea, or select field.

| Shortcut | Action |
| :--- | :--- |
| `Ctrl+K` / `/` | Open or close Global Search & CRUD |
| `Ctrl+S` | Save current Blueprint or Obsidian `.canvas` / `.md` |
| `U` / `L` / `R` / `B` | Show or hide Top / Left / Right / Bottom panels |
| `F` | Toggle Zen Mode (hide/show all panels) or Fit View in Freeplan |
| `O` / `Double-Click` | Open selected module or node in a floating window |
| `I` | Toggle Input/Output-only focus filter on Main Canvas |
| `C` | Open or close the Area & Comment (`P0–P3`) panel |
| `Arrow Keys` / `1–9` | Move selection across nodes or Grid Hub modules |
| `Right-Click` | Open context menu (attach nodes, add comments, jump links) |
| `Esc` | Close active panel/menu, skip splash, or clear selection |

---

## Security & Privacy

- **Localhost by Default:** Binds to `127.0.0.1` unless `--lan` or `--host` is explicitly set.
- **No Wildcard CORS:** API responses are same-origin only with `X-Content-Type-Options: nosniff`.
- **Path Traversal Protection:** Obsidian Vault file access validates canonical paths and blocks `..`, null bytes, and `.obsidian/` internals (`403 Forbidden`).
- **SSRF Protection:** Local AI requests only allow `127.0.0.1`, `localhost`, or `::1`.
- **Clean `.gitignore`:** Local vault configs, vision caches, attachments, and compiled task packs under `saves/blueprint/` are ignored by default.

---

## Running Tests

Run the full deterministic suite (syntax checks across all JS files, 12 unit/E2E suites, and 2 engine self-tests) in one command — also verified automatically in GitHub Actions CI across Ubuntu and Windows:

```bash
node BlueprintUMLDiagram/tests/run_all.js
```

Individual suites can also be run directly:

```bash
node BlueprintUMLDiagram/tests/test_code_graph_scanner_ic.js
node BlueprintUMLDiagram/tests/test_standalone_studio.js
node BlueprintUMLDiagram/tests/obsidian-freeplan.test.js
node BlueprintUMLDiagram/tests/obsidian-ai-history.test.js
node BlueprintUMLDiagram/tests/test_doc_reader_ic.js
node BlueprintUMLDiagram/tests/test_security_hardening_ic.js
node BlueprintUMLDiagram/tests/test_demo_shim_and_crud_ic.js
node BlueprintUMLDiagram/tests/test_order_pipeline_ic.js
node BlueprintUMLDiagram/tests/test_event_bus_ic.js
node BlueprintUMLDiagram/tests/learn_ic01_mermaid.js
node BlueprintUMLDiagram/tests/lesson00_config_rules.js
node -e "require('./BlueprintUMLDiagram/engine/obsidian-vault-store').selfTest()"
node -e "require('./BlueprintUMLDiagram/engine/obsidian-canvas-codec').selfTest()"
```

---

## Project Structure

```text
BlueprintUMLDiagram/
├── server.js                    # Zero-dependency Node.js HTTP server & API router
├── index.html                   # Single-page IDE shell
├── config.js                    # Layers, priority tiers, and starter UML templates
├── assets/                      # Brand SVG logo (greepless-logo.svg)
├── docs/                        # Localized Latin-script READMEs
├── engine/                      # Parsers, vault store, canvas codec, AI chat & vision
├── ui/                          # Dark theme, Grid Hub, Freeplan, Search/CRUD, Splash, i18n
├── skills/                      # Editable per-model AI skill prompts (.md)
├── infra/queue/                 # Event bus, ACL guard, gateway policy & validator
├── saves/                       # Starter blueprint state (local caches gitignored)
└── tests/                       # Deterministic unit & E2E test suites
```

---

## Contributing — Help Wanted!

Greepless is an independent open-source project and contributions are welcome.

Whether you want to fix a small bug, improve the UI, test on macOS or Linux, or suggest a cleaner workflow, every contribution is welcome.

### Good Places to Help
- **Cross-platform testing:** Verify Obsidian sync, file paths, and local Ollama / CLI flows on macOS and Linux.
- **Starter templates:** Add clean starter architecture templates in `config.js` (e.g., mobile apps, event-driven backends, AI pipelines).
- **Canvas UX & accessibility:** Improve keyboard navigation, zoom/pan feel, touch gestures, and screen-reader labels.
- **Mermaid & JSON Canvas edge cases:** Help harden parsing for complex subgraphs, labels, and nested Obsidian groups.
- **UI translations:** Refine the Latin-script UI strings in `ui/i18n.js` and `docs/README.*.md`.

### Simple Guidelines
1. Keep **zero external runtime dependencies** (plain Node.js + browser JS/CSS).
2. Write all **code, comments, identifiers, logs, and tests in plain Native US English**.
3. Run the test commands above before opening a pull request.

Feel free to open an Issue to share an idea, report a bug, or ask where to start!

---

## License

Released under the [MIT License](LICENSE).
