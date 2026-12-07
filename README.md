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

- **Scan real code in 1 click:** Extracts JS/TS (including `@/` & `tsconfig` aliases), HTML, Python, C/C++, Kotlin/Java, Go, Rust imports & `/api/` routes directly from disk and flags **code-to-diagram drift**.
- **Protected AI context:** Mark stable modules as `Working (🟢)` to inject `DO NOT MODIFY` guardrails and prioritized `P0–P3` tasks into a single `compiled_blueprint.md` prompt pack.
- **Zero lock-in, zero build step:** Standalone Node.js HTTP server (`127.0.0.1` default) with two-way **Mermaid** & **Obsidian `.canvas`** sync and local **Ollama** support.

<p align="center">
  <img src="assets/demo-intro-hub.gif" alt="Greepless Intro and View Transition Animation" width="820" />
</p>

---

## Why Greepless?

When a project grows, it gets hard to remember which file talks to which service, what is already stable, and what still needs work. Greepless lets you:

- Clone Greepless into its own standalone folder and point it at any local repository (`node server.js --root ../my-project`) — keeping your target repos completely clean.
- Map your system visually across clear layers (`UI`, `API`, `Core`, `Middleware`, `Data`, `Test/Infra`).
- Mark stable components as **Protected Context (`🟢 Working`)** so compiled AI prompts explicitly include `DO NOT MODIFY` guardrails alongside prioritized tasks.
- Sync two-way with **Obsidian `.canvas` and `.md` files** without losing Obsidian metadata.
- Run **local AI models (Ollama)** — or an optional local CLI bridge (`agy`) — to review plans or generate structured canvas updates.

<details>
<summary><strong>Example output: what <code>compiled_blueprint.md</code> looks like</strong></summary>

````markdown
# 🗺️ MyProject — Compiled AI Task Package
**Priority Rule:** `P0 → P1 → P2 → P3` (Only selected tasks included)

## 🛡️ Protected Context (DO NOT TOUCH / BREAK)
- `🟢 AUTH_SVC` (Auth Service) — `src/auth/jwt.js`
- `🟢 BILLING_DB` (Billing Repository) — `src/db/billing.js`

## 🔥 Selected Task Queue by AI Priority (P0 → P1 → P2 → P3)
### 1. [P0] Add rate limiting to webhook endpoint
- **Impact Mode:** 🛡️ Additive (Do Not Touch Working Code)
- **Target Nodes:** API_GW, WEBHOOK_HANDLER
- **Instruction / Comment:** Add a sliding-window rate limiter (60 req/min per IP) before webhook signature verification without altering AUTH_SVC.

## 🔀 Current Blueprint Mermaid Diagram
```mermaid
flowchart LR
  API_GW["API Gateway"] --> AUTH_SVC["Auth Service"]
  API_GW --> WEBHOOK_HANDLER["Webhook Handler"]
  WEBHOOK_HANDLER --> BILLING_DB["Billing Repository"]
```
````

</details>

---

## Core Modules

### 1. 12-Module Grid Hub & Floating Windows
- Switch cleanly between the **Grid Hub** (a 12-card overview of all tools) and the **Main Canvas**.
- Collapse any side of the workspace with a 4-panel dockbar (`Top [U]`, `Left [L]`, `Right [R]`, `Bottom [B]`) or enter **Zen Mode (`[F]`)**.
- Double-click any module card or press `[O]` to open it in a draggable, resizable floating window so you can work side by side.

### 2. Main Architecture Canvas & Bidirectional Mermaid
- Drag and drop nodes, connect wires, zoom around your cursor, and right-click any node or blank space for quick actions.
- Filter by architecture layer or press `[I]` (**I/O Only**) to isolate the direct inputs and outputs of the selected node.
- Draw **Area & Comment boxes (`[C]`)** with `P0–P3` priority tags to build an ordered AI task queue.
- Export live **Mermaid `flowchart LR` / `TD`** diagrams, import existing Mermaid code (**Merge** or **Replace**), and compile everything into a single `compiled_blueprint.md` task pack.
- **Protected Context / AI Guardrails (`🟢`):** Mark working components as protected so compiled prompts explicitly instruct AI agents not to modify them.

<p align="center">
  <img src="assets/demo-canvas-mermaid.gif" alt="Main Architecture Canvas, Protected Context Guardrails, and Live Mermaid Sync" width="820" />
</p>

### 3. Bidirectional Obsidian Freeplan (`.canvas` & `.md`)
- Open and edit Obsidian **JSON Canvas 1.0** files directly from your local vault while preserving custom fields (`color`, `subpath`, `fromEnd`, `toEnd`).
- Uses atomic writes (`tmp` + `rename`) and `mtime`/`sha256` conflict detection (`409 Conflict`) to prevent accidental overwrites.
- Built-in **Undo / Redo / Snapshot Rollback History** lets you restore any previous canvas state in one click.
- Edit linked Markdown notes with **Edit / Split / Preview** modes, plus full mobile touch support (1-finger pan, 2-finger pinch-zoom).

### 4. Local AI (Ollama) & Optional CLI Bridge
- **Plan Mode (Read-Only + Vision):** Summarizes images on your canvas locally with Ollama vision (`qwen2.5vl:7b`) and runs logic/architecture reviews without modifying files.
- **Build Mode (Structured Output):** Uses JSON Schema output (`qwen2.5-coder:7b`, `qwen3:1.7b`, `qwen3:8b`, `deepseek-r1:8b`) — or an optional local CLI bridge (`agy`, if installed) — to add/connect cards, update `.md` notes, and refresh Mermaid graphs.
- Customize each model's behavior by editing the plain Markdown files inside `skills/`.

<p align="center">
  <img src="assets/demo-obsidian-ai.gif" alt="Obsidian Freeplan Canvas Sync and Local AI Build Mode" width="820" />
</p>

### 5. Unified Global Search & CRUD (`Ctrl+K` / `/`)
- Search across both the **Main Canvas** and **Freeplan (Obsidian)** from one drawer.
- Filter by status (`Working`, `Partial`, `Broken`, `Planned`), edit titles/notes inline, delete items, or jump straight to any node (`panTo`).

### 6. Local UI Language Toggle (`EN` / `TR`)
- Switch the main local interface chrome (top bar, sidebars, Grid Hub, primary buttons, and placeholders) between **English** and **Türkçe** (`localStorage` persisted). The codebase and documentation remain in **English**.

### 7. Mobile & Touch Studio (`ui/mobile-layout.css`) & Live Flow (`ui/canvas-live-flow.js`)
- **Responsive Flex-Column Shell (`100dvh`):** Single-row compact mobile header, scrollable single-line canvas toolbar (`pan-x`), and zero-overlap bottom tabs (`Canvas / Queue / Inspector`).
- **Native Touch Gestures & CRUD:** 1-finger pan & node drag, jitter-free 2-finger midpoint-anchored pinch-zoom, 450ms long-press context menu, **Multi-Select** (tap or 1-finger marquee box + group drag), and a floating **Node & Wire CRUD bar** (`Edit`, `Connect/Disconnect`, `Dup`, `Status`, `Del`).
- **Live Architecture Flow & Quick Tasks (`▶ Live Flow`):** Step-by-step animated graph execution across real wires (`Play / Pause / Step / Stop`) with one-tap `P0–P3` task injection straight into the active node & `compiled_blueprint.md`.
- **Draggable 4-Corner Quick Actions & Windows Bubble:** Always-on floating bubble with edge-snap, 4-corner smart popover flipping, **Undo / Redo**, **Main Canvas** return, full window manager (`Prev/Next`, `Up/Down` reorder, individual open/minimize/close, `Close All`), and a **`+ Add` Shortcut Customizer** (`localStorage` persisted) with Material Symbols icons.
- **Mobile Freeplan & In-App Folder Browser:** Single-row Freeplan top/bottom bars, touch **Connect** mode & **Node CRUD bar** (`Edit`, `Dup`, `Color`, `Del`), plus a localhost-only **Web Folder Browser** (`GET /api/fs/dirs`) for opening projects and Obsidian vaults directly from Android/Linux without desktop dialogs.

<p align="center">
  <img src="assets/demo-mobile-studio.gif" alt="Greepless Mobile Studio Animated Demo (Canvas, Bubble Shortcuts, Freeplan)" width="320" />
</p>

<p align="center">
  <img src="assets/mobile-canvas.jpg" alt="Greepless Mobile Architecture Canvas" width="250" />
  <img src="assets/mobile-bubble.jpg" alt="Greepless Mobile Quick Actions and Shortcuts Bubble" width="250" />
  <img src="assets/mobile-freeplan.jpg" alt="Greepless Mobile Freeplan Studio" width="250" />
</p>

---

## Current Scope & Limitations

To be completely clear about what Greepless does (and does not do) today:

- **Lightweight static scanning (not a full compiler/LSP):** Clicking **Scan Codebase** (`GET /api/scan-codebase`) scans real JS/TS `require`/`import`/dynamic `import()` (with `@/`, `~/`, and `tsconfig.json` `paths` aliases), HTML `<script>`, Python `import`, C/C++ `#include`, Kotlin/Java `import`, Go `import`, Rust `mod`/`use`, and `/api/` route links, reporting code-to-diagram drift (`POST /api/drift`) while preserving your protected (`🟢 Working`) statuses. Computed runtime import expressions are not resolved statically.
- **GitHub Pages preview is read-only:** The online demo lets you explore the UI safely in your browser. Saving changes to disk, syncing with your Obsidian vault, and calling local Ollama models require running `node server.js` locally.
- **Platform support:** Verified in GitHub Actions CI on Ubuntu and Windows (Node.js 20 & 22); uses standard POSIX/Node APIs for macOS as well.

---

## Quick Start

Requires **Node.js 18+** (no `npm install` needed). Clone Greepless into its own standalone folder so you never have to add files to your target repository:

```bash
git clone https://github.com/wekterian1/Greepless.git
cd Greepless

# Point Greepless at any local repository (recommended)
node server.js --root ../my-project --port 4173 --name "MyProject"

# Or start on localhost (http://127.0.0.1:4173) and pick a folder from the UI
node server.js

# Optional: allow connections from your local network (LAN)
node server.js --lan
```

Open **`http://localhost:4173/`** in your browser.

### Environment Variables (Optional)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `PORT` | `4173` | HTTP server port |
| `HOST` | `127.0.0.1` | Bind address (use `--lan` or `0.0.0.0` for LAN access) |
| `OBSIDIAN_VAULT_ROOT` | `~/Documents/obsidian` | Default Obsidian Vault path for Freeplan sync |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | Local Ollama endpoint (localhost-only for SSRF safety) |
| `AGY_CLI_PATH` | Auto-detected (`agy`) | Optional custom path if using the local Antigravity CLI bridge |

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
| `Esc` | Close active panel/menu or clear selection |

---

## Security & Privacy

- **Localhost by Default:** Binds to `127.0.0.1` unless `--lan` or `--host` is explicitly set.
- **No Wildcard CORS:** API responses are same-origin only with `X-Content-Type-Options: nosniff`.
- **Path Traversal Protection:** Obsidian Vault file access validates canonical paths and blocks `..`, null bytes, and `.obsidian/` internals (`403 Forbidden`).
- **SSRF Protection:** Local AI requests only allow `127.0.0.1`, `localhost`, or `::1`.
- **Clean `.gitignore`:** Local vault configs, vision caches, attachments, and compiled task packs under `saves/blueprint/` are ignored by default.

---

## Running Tests

Run the full deterministic suite (syntax checks across all 50 JS files, 14 unit/E2E/mobile suites, and 2 engine self-tests — 17 checks total) in one command — also verified automatically in GitHub Actions CI across Ubuntu and Windows:

```bash
node tests/run-all.js
```

---

## Project Structure

```text
Greepless/
├── server.js                    # Zero-dependency Node.js HTTP server & API router
├── index.html                   # Single-page IDE shell
├── config.js                    # Layers, priority tiers, and starter UML templates
├── assets/                      # Brand SVG logo and demo GIFs
├── engine/                      # Pure backend stores, parsers, compiler, code scanner & local AI
├── ui/                          # Dark theme, Grid Hub, Freeplan, Folder Explorer, *_ui.js & i18n
├── examples/                    # Reference architecture demo (secure order/event-bus pipeline)
├── skills/                      # Editable per-model AI skill prompts (.md)
├── saves/                       # Starter blueprint state (local caches gitignored)
└── tests/                       # Single-command runner + deterministic unit & E2E suites
```

---

## Contributing — Help Wanted!

Whether you want to fix a small bug, improve the UI, test on macOS or Linux, or suggest a cleaner workflow, every contribution is welcome.

### Good Places to Help
- **Cross-platform testing:** Verify Obsidian sync, file paths, and local Ollama / CLI flows on macOS and Linux.
- **Starter templates:** Add clean starter architecture templates in `config.js` (e.g., mobile apps, event-driven backends, AI pipelines).
- **Canvas UX & accessibility:** Improve keyboard navigation, zoom/pan feel, touch gestures, and screen-reader labels.
- **Mermaid & JSON Canvas edge cases:** Help harden parsing for complex subgraphs, labels, and nested Obsidian groups.

### Simple Guidelines
1. Keep **zero external runtime dependencies** (plain Node.js + browser JS/CSS).
2. Write all **code, comments, and tests in English**.
3. Run `node tests/run-all.js` before opening a pull request.

Feel free to open an Issue to share an idea, report a bug, or ask where to start!

---

## License

Released under the [MIT License](LICENSE).
