#!/usr/bin/env node
// Deterministic Mobile Responsiveness & Touch Contract Suite (TDD Baseline)
// Covers every page/view in Greepless: Shell/Chrome, Main Canvas, Grid Hub,
// Obsidian Freeplan, Global Search/CRUD, and Modals/Folder Explorer.
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

const checks = [];
function test(page, codename, name, fn) {
  checks.push({ page, codename, name, fn });
}

const html = read("index.html");
const studioCss = read("ui/blueprint-studio.css");
const stitchCss = read("ui/greepless-stitch-theme.css");
const freeplanCss = read("ui/obsidian-freeplan.css");
const mobileCss = read("ui/mobile-layout.css");
const bpEngineJs = read("engine/blueprint-engine.js");
const gridHubJs = read("ui/grid-hub.js");
const searchJs = read("ui/unified-map-search-crud.js");
const freeplanJs = read("ui/obsidian-freeplan.js");

const allMobileCss = studioCss + "\n" + stitchCss + "\n" + freeplanCss + "\n" + mobileCss;

// 1. Page: Shell & Chrome (index.html + CSS)
test("Shell/Chrome", "MOBILE-CHROME", "viewport meta includes viewport-fit=cover", () => {
  if (!/viewport-fit=cover/.test(html)) throw new Error("Missing viewport-fit=cover in index.html");
});

test("Shell/Chrome", "MOBILE-CHROME", "uses 100dvh and safe-area-inset-bottom for mobile browsers", () => {
  if (!/100dvh/.test(allMobileCss)) throw new Error("Missing 100dvh mobile viewport height rule");
  if (!/safe-area-inset-bottom/.test(allMobileCss)) throw new Error("Missing env(safe-area-inset-bottom) rule");
});

test("Shell/Chrome", "MOBILE-CHROME", "hides desktop dockbar & keyboard hint chips on <=768px", () => {
  if (!/@media\s*\(max-width:\s*768px\)[\s\S]*?\.st-dockbar[\s\S]*?\.st-shortcuts-pill[\s\S]*?display:\s*none/i.test(allMobileCss)) {
    throw new Error("Desktop dockbar (.st-dockbar) / keyboard hints (.st-shortcuts-pill) are not hidden under @media (max-width: 768px)");
  }
});

// 2. Page: Main Architecture Canvas (engine/blueprint-engine.js)
test("Main Canvas", "CANVAS-TOUCH", "implements 1-finger touch pan & 2-finger pinch-zoom", () => {
  if (!/touchstart/.test(bpEngineJs) || !/touchmove/.test(bpEngineJs) || !/touches\.length\s*===?\s*2/.test(bpEngineJs)) {
    throw new Error("engine/blueprint-engine.js lacks touchstart/touchmove + 2-finger pinch-zoom handlers");
  }
});

test("Main Canvas", "CANVAS-TOUCH", "supports long-press context menu on touchscreens", () => {
  if (!/longPress|longpress|touchLongPress/i.test(bpEngineJs + "\n" + gridHubJs)) {
    throw new Error("Missing long-press context menu handler for mobile touch");
  }
});

test("Main Canvas", "CANVAS-TOUCH", "hides .bp-sidebar and .bp-inspector on mobile so Canvas is visible by default", () => {
  if (!/@media\s*\(max-width:\s*1024px\)[\s\S]*?\.bp-sidebar,\s*\.bp-inspector\s*\{[\s\S]*?display:\s*none\s*!important;/i.test(mobileCss)) {
    throw new Error("ui/mobile-layout.css must override .bp-sidebar { display: flex !important } on mobile so Canvas is visible");
  }
  if (!/body\[data-mobile-tab="sidebar"\]\s*\.bp-sidebar\s*\{\s*display:\s*flex\s*!important;/i.test(mobileCss)) {
    throw new Error("Missing body[data-mobile-tab=\"sidebar\"] .bp-sidebar { display: flex !important } rule");
  }
  if (!/\.st-header\s*\{[\s\S]*?height:\s*auto\s*!important;/i.test(mobileCss)) {
    throw new Error("ui/mobile-layout.css must set .st-header { height: auto !important } to prevent 2-row header overlap");
  }
});

test("Main Canvas", "CANVAS-TOUCH", "does not hijack touch events on .st-canvas-topbar / .st-area-panel and enables pan-x toolbar scroll", () => {
  if (!/\.st-canvas-topbar/.test(bpEngineJs) || !/\.st-area-panel/.test(bpEngineJs)) {
    throw new Error("engine/blueprint-engine.js touchstart must exclude .st-canvas-topbar and .st-area-panel so buttons and horizontal scroll work on touchscreens");
  }
  if (!/\.st-canvas-pill-group\s*\{[\s\S]*?touch-action:\s*pan-x\s*!important;/i.test(mobileCss)) {
    throw new Error("ui/mobile-layout.css must set touch-action: pan-x !important on .st-canvas-pill-group");
  }
  if (!/ev\.pointerType\s*===\s*"touch"/.test(bpEngineJs)) {
    throw new Error("engine/blueprint-engine.js must guard pointerdown against touch events so pointer and touch pinch handlers do not fight");
  }
});

test("Main Canvas", "CANVAS-TOUCH", "provides touch-friendly Multi-Select toggle, single-node CRUD & wire Connect bar", () => {
  if (!/id="stBtnMultiSelect"/.test(html) || !/id="stMultiActionBar"/.test(html) || !/id="stMultiConnect"/.test(html)) {
    throw new Error("index.html missing #stBtnMultiSelect, #stMultiActionBar, or #stMultiConnect");
  }
  if (!/multiSelectMode/.test(bpEngineJs) || !/touchGroupOrig/.test(bpEngineJs) || !/toggleCanvasEdgeBetween/.test(bpEngineJs)) {
    throw new Error("engine/blueprint-engine.js missing multiSelectMode / touchGroupOrig / toggleCanvasEdgeBetween");
  }
});

test("Main Canvas", "CANVAS-TOUCH", "provides Live Flow runner & quick task injector wired to toolbar and bubble", () => {
  const liveFlowJs = read("ui/canvas-live-flow.js");
  if (!/id="stBtnLiveFlow"/.test(html) || !/id="stLiveFlowBar"/.test(html)) {
    throw new Error("index.html missing #stBtnLiveFlow or #stLiveFlowBar");
  }
  if (!/buildExecutionOrder/.test(liveFlowJs) || !/addTaskForCurrentStep/.test(liveFlowJs)) {
    throw new Error("ui/canvas-live-flow.js missing buildExecutionOrder or addTaskForCurrentStep");
  }
  if (!/id:\s*'live_flow'/.test(gridHubJs)) {
    throw new Error("ui/grid-hub.js missing live_flow shortcut in mobile bubble");
  }
});

// 3. Page: Grid Hub & Floating Windows (ui/grid-hub.js + CSS)
test("Grid Hub", "MOBILE-SHEETS", "floating windows adapt to full-screen sheet on <=768px", () => {
  if (!/@media\s*\(max-width:\s*768px\)[\s\S]*?\.st-page-win[\s\S]*?100vw/i.test(allMobileCss)) {
    throw new Error("Floating windows (.st-page-win) do not collapse to full-screen mobile sheets on <=768px");
  }
});

test("Grid Hub", "HUB-TOUCH", "enforces >=44px mobile touch targets for buttons/tabs", () => {
  if (!/@media\s*\(max-width:\s*768px\)[\s\S]*?min-height:\s*44px/i.test(allMobileCss)) {
    throw new Error("Missing min-height: 44px touch target rule under @media (max-width: 768px)");
  }
});

test("Grid Hub", "HUB-TOUCH", "sets form inputs/textareas/selects to 16px on mobile to prevent auto-zoom", () => {
  if (!/@media\s*\(max-width:\s*768px\)[\s\S]*?input[\s\S]*?font-size:\s*16px/i.test(allMobileCss)) {
    throw new Error("Missing font-size: 16px on mobile form controls to prevent auto-zoom");
  }
});

test("Grid Hub", "MOBILE-SHEETS", "provides draggable floating window & shortcut bubble (#stMobileWinBubble) with undo/redo, reorder/switch & close-all", () => {
  if (!/stMobileWinBubble/.test(gridHubJs) || !/MOBILE_SHORTCUT_CATALOG/.test(gridHubJs) || !/data-pop-closeall/.test(gridHubJs) || !/data-pop-up/.test(gridHubJs) || !/data-pop-undo/.test(gridHubJs) || !/data-pop-redo/.test(gridHubJs)) {
    throw new Error("Missing #stMobileWinBubble window manager controls (undo/redo / closeall / reorder / shortcuts) in ui/grid-hub.js");
  }
  const winBlock = mobileCss.match(/\.st-page-win\s*\{[^}]*\}/);
  if (winBlock && /z-index:\s*\d+\s*!important/i.test(winBlock[0])) {
    throw new Error(".st-page-win must NOT hardcode z-index !important so bubble window switching works");
  }
});

// 4. Page: Obsidian Freeplan & Markdown Editor
test("Obsidian Freeplan", "CANVAS-TOUCH", "retains touch pan and pinch-zoom support", () => {
  if (!/touchstart/.test(freeplanJs) || !/touchmove/.test(freeplanJs)) {
    throw new Error("ui/obsidian-freeplan.js missing touch handlers");
  }
});

test("Obsidian Freeplan", "MOBILE-SHEETS", "stacks split panes & AI drawer vertically on <=768px", () => {
  if (!/@media\s*\(max-width:\s*768px\)/.test(freeplanCss)) {
    throw new Error("ui/obsidian-freeplan.css missing @media (max-width: 768px) mobile stacking rules");
  }
});

test("Obsidian Freeplan", "MOBILE-SHEETS", "provides collapsible Vault drawer, /api/fs/dirs browser & 1-row mobile bars", () => {
  if (!/obsVaultToggleBtn/.test(freeplanJs) || !/obsVaultBrowseBtn/.test(freeplanJs)) {
    throw new Error("ui/obsidian-freeplan.js missing #obsVaultToggleBtn or #obsVaultBrowseBtn");
  }
  if (!/\.obs-bottombar[\s\S]*?flex-wrap:\s*nowrap\s*!important;/i.test(mobileCss)) {
    throw new Error("ui/mobile-layout.css must make .obs-bottombar single-row nowrap on mobile");
  }
});

test("Obsidian Freeplan", "CANVAS-TOUCH", "supports touch node connecting (Connect mode + elementFromPoint port drag)", () => {
  if (!/obsConnectBtn/.test(freeplanJs) || !/connectMode/.test(freeplanJs) || !/elementFromPoint/.test(freeplanJs)) {
    throw new Error("ui/obsidian-freeplan.js missing #obsConnectBtn, connectMode, or elementFromPoint for touch edge creation");
  }
});

test("Obsidian Freeplan", "CANVAS-TOUCH", "provides touch Node CRUD bar (Edit, Duplicate, Color, Delete)", () => {
  if (!/obsNodeCrudBar/.test(freeplanJs) || !/duplicateSelectedObsNode/.test(freeplanJs) || !/deleteSelectedObsNode/.test(freeplanJs)) {
    throw new Error("ui/obsidian-freeplan.js missing #obsNodeCrudBar CRUD actions");
  }
});

// 5. Page: Global Search & CRUD Drawer (ui/unified-map-search-crud.js)
test("Global Search", "MOBILE-SHEETS", "search drawer adapts cleanly to full-width mobile viewport", () => {
  if (!/@media\s*\(max-width:\s*768px\)[\s\S]*?\.ucd-drawer[\s\S]*?100vw/i.test(allMobileCss)) {
    throw new Error("Global Search drawer (.ucd-drawer) has no <=768px mobile layout rules");
  }
});

// 6. Page: Modals & Folder Explorer (ui/blueprint-studio.css)
test("Modals/Explorer", "MOBILE-SHEETS", "Folder Explorer .tree-grid stacks to 1 column on <=768px", () => {
  if (!/@media\s*\(max-width:\s*768px\)[\s\S]*?\.tree-grid[\s\S]*?grid-template-columns:\s*1fr/i.test(allMobileCss)) {
    throw new Error(".tree-grid does not stack to 1fr under @media (max-width: 768px)");
  }
});

let passed = 0;
let failed = 0;
const failuresByCodename = {};

for (const c of checks) {
  try {
    c.fn();
    console.log(`[PASS] [${c.page}] (${c.codename}) ${c.name}`);
    passed++;
  } catch (err) {
    console.log(`[FAIL] [${c.page}] (${c.codename}) ${c.name} -> ${err.message}`);
    failed++;
    failuresByCodename[c.codename] = (failuresByCodename[c.codename] || 0) + 1;
  }
}

console.log(`\nMOBILE_CONTRACT_SUMMARY: ${passed} passed, ${failed} failed`, failuresByCodename);
process.exit(failed > 0 ? 1 : 0);
