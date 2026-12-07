# Architecture — Greepless

This document describes the high-level architecture, core invariants, security boundaries, and deliberate design trade-offs of **Greepless** following the [`ARCHITECTURE.md`](https://matklad.github.io/2021/02/06/ARCHITECTURE.md.html) convention.

---

## 1. Bird's-Eye View

Greepless is a **zero-dependency, local-first visual architecture studio** built on plain Node.js (`http`, `fs`, `path`, `crypto`, `dns`, `child_process`) and vanilla browser JS/CSS. It solves two recurring engineering problems:

1. **Diagram Drift:** Hand-drawn architecture diagrams go stale as soon as code moves. Greepless scans real project files (`require`, `import`, `export ... from`, `<script>`, `#include`, `/api/` routes), merges them non-destructively with your canvas layout, and surfaces live **code-to-diagram drift**.
2. **AI Context & Stability:** When collaborating with AI coding agents, stable modules often break unintentionally. Greepless lets you mark working components as **Protected Context (`status: "done"`)**, prioritize area tasks (`P0–P3`), and compile a single deterministic `compiled_blueprint.md` task pack with explicit `DO NOT MODIFY` guardrails — alongside lossless two-way **Obsidian `.canvas` (JSON Canvas 1.0)** editing.

```mermaid
flowchart LR
  subgraph Browser["Browser UI (Vanilla JS / CSS)"]
    HUB["ui/grid-hub.js\n12-Module Hub & Windows"]
    CANVAS["engine/blueprint-engine.js\nMain Canvas, Multi-Select & Mermaid"]
    FREEPLAN["ui/obsidian-freeplan.js\nJSON Canvas 1.0 & Markdown"]
    SEARCH["ui/unified-map-search-crud.js\nDual-Mode Global Search"]
    SHIM["ui/static-demo-shim.js\nGitHub Pages Read-Only Shim"]
  end

  subgraph Server["Local Node.js Server (127.0.0.1:4173)"]
    HTTP["server.js\nHTTP Router & Loopback Gates"]
    SCAN["engine/code-graph-scanner.js\nStatic Dependency & Drift Engine"]
    OBS_API["engine/obsidian-api.js\nObsidian REST & AI Bridge"]
    VAULT["engine/obsidian-vault-store.js\nAtomic Save & 409 Conflict Guard"]
    SEC["engine/security-skills.js\nSSRF & Validation Guard"]
    AI["engine/obsidian-ai-chat.js\nLocal Ollama / agy CLI"]
  end

  Browser -->|"Same-Origin JSON"| HTTP
  HTTP --> SCAN
  HTTP --> OBS_API
  HTTP --> SEC
  OBS_API --> VAULT
  OBS_API --> AI
  SHIM -.->|"*.github.io only"| Browser
```

---

## 2. Codemap

| Path | Responsibility |
| :--- | :--- |
| `server.js` | Standalone HTTP server, static asset serving (`nosniff`, `realpathSync`), loopback guards, and per-project state persistence (`project_state_<hash8>.json`). |
| `engine/code-graph-scanner.js` | Zero-dependency static scanner (`JS/TS/HTML/Python/C/C++/Kotlin/Java/Go/Rust`, `@/` & `tsconfig` aliases, `/api/` routes), regex-safe comment stripper, non-destructive merge, and drift calculator. |
| `engine/blueprint-compiler.js` & `architecture-guard.js` | Pure priority sorter, bilingual search matcher, `compiled_blueprint.md` compiler, and architecture boundary validator. |
| `engine/blueprint-engine.js` & `ui/blueprint-folder-explorer.js` | Interactive canvas renderer, cursor-anchored zoom/pan, multi-select + group drag, keyboard CRUD, and modular project folder explorer. |
| `engine/obsidian-vault-store.js` | Safe vault file access (`realpathSync` ancestor checks, `.obsidian/` block), atomic writes (`tmp` + `rename`), and `mtime` + `sha256` optimistic concurrency (`409`). |
| `engine/obsidian-canvas-codec.js` | Lossless **JSON Canvas 1.0** parser/serializer preserving all custom Obsidian fields (`_rawExtras`). |
| `engine/obsidian-api.js` | REST endpoints for Obsidian vault config, `.canvas`/`.md` CRUD, binary asset upload, vision cache, and AI chat routing. |
| `engine/obsidian-ai-chat.js` & `obsidian-vision.js` | Localhost-only Ollama (Plan/Vision + Build JSON Schema) and local `agy` CLI integration. |
| `engine/security-skills.js` & `api-runner.js` | Guarded web fetch (SSRF + IPv4-mapped IPv6 + post-DNS lookup check), skill manager, and deterministic graph validator. |
| `ui/grid-hub.js` & `ui/mobile-layout.css` | 12-module Grid Hub, 4-panel collapsible dockbar (`U/L/R/B/F`), floating windows, responsive mobile sheets, and draggable 4-corner Quick Actions / Window Manager bubble (`+ Add` shortcuts, Undo/Redo, reorder, switch, close). |
| `ui/canvas-live-flow.js` | Step-by-step animated Live Flow graph runner (`Play/Pause/Step/Stop`) with quick `P0–P3` task injection onto active nodes. |
| `ui/unified-map-search-crud.js` | Dual-mode (`All Maps` / `Active Map`) search & inline CRUD with status filters (`Working/Partial/Broken/Planned`). |
| `ui/static-demo-shim.js` | Activates only on `*.github.io` or `?demo=1` to provide a read-only interactive preview with zero backend. |
| `ui/i18n.js` | Lightweight local UI chrome toggle (`EN` / `TR`); codebase and docs stay in English. |
| `tests/run-all.js` | Single-command deterministic runner executing syntax checks (50 JS files), 14 unit/E2E/mobile suites, and 2 engine self-tests (17 checks total). |

---

## 3. Core Invariants

1. **Zero External Runtime Dependencies:** Everything runs on Node.js 18+ built-ins and standard browser APIs. No `node_modules`, no bundler, no transpiler.
2. **Non-Destructive Code Sync:** Running `Scan Codebase` must never wipe a user's manual `(x, y)` coordinates, protected (`status: "done"`) guardrails, custom non-file architecture nodes, or `P0–P3` regions.
3. **Lossless Obsidian Round-Trip:** Reading and saving any `.canvas` file must preserve unknown Obsidian fields (`color`, `subpath`, `fromEnd`, `toEnd`) and reject stale writes (`409 Conflict`) before creating temporary files.
4. **Localhost-First Security Boundary:**
   - Binds strictly to `127.0.0.1` unless `--lan` or `--host` is explicitly passed.
   - High-privilege mutations (`/api/project-root`, `/api/pick-folder`, `/api/security`, `/api/obsidian/config`, `/api/obsidian/asset`) reject non-loopback clients with `403`.
   - File reads and writes enforce canonical `fs.realpathSync` + `path.sep` containment (blocking sibling-prefix and symlink escapes).
   - Outbound local AI and guarded web requests block private/local/link-local/metadata IPv4, IPv6, and IPv4-mapped IPv6 addresses, including post-DNS resolution checks.

---

## 4. Key Design Decisions & Trade-Offs (Mini-ADRs)

### ADR-01: Zero-Dependency Node HTTP Server vs. Framework (Express / Vite)
- **Decision:** Use Node's built-in `http` module and static browser assets.
- **Why:** Greepless is designed to run from a standalone folder against any target repository via `--root` and start in `<100ms` with zero supply-chain risk or install step.
- **Trade-off:** Manual routing and static MIME handling in `server.js` (~650 LOC), mitigated by deterministic security & HTTP integration tests.

### ADR-02: State-Machine Regex Scanner vs. Full AST / LSP
- **Decision:** Use a string- and regex-literal-aware comment stripper + static import/route extractor in `engine/code-graph-scanner.js`.
- **Why:** Keeps scanning instant (`<50ms`), zero-dependency, and multi-language (`JS/TS/HTML/Python/C/C++/Kotlin/Java/Go/Rust` + `@/`/`tsconfig` aliases) without bundling multi-hundred-MB compiler toolchains.
- **Trade-off:** Does not evaluate computed runtime import expressions (e.g. `import(varName)`). Capped at `150` files per scan with an explicit `truncated` warning in the UI.

### ADR-03: Per-Project Hashed JSON State vs. SQLite
- **Decision:** Store each opened project's canvas state in `saves/blueprint/project_state_<sha256_8>.json` with atomic `tmp + rename` writes.
- **Why:** Human-readable, trivially debuggable, zero native binary compilation issues across Windows/macOS/Linux, and switching projects never clobbers another project's shields or notes.

### ADR-04: Client-Side Read-Only Demo Shim for GitHub Pages
- **Decision:** Intercept `/api/*` in `ui/static-demo-shim.js` strictly when `location.hostname` ends with `.github.io` or `?demo=1`.
- **Why:** Lets anyone test the real UI in a browser without cloning or deploying a backend, while adding zero runtime overhead or risk to local `node server.js` execution.
