// Per-IC TDD Test for IC-100-02 & IC-100-03: Offline Dynamic Icon Fallback, Vision Cache Isolation & README Alignment
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

function run() {
  // 1. Offline icon fallback in index.html must cover all static AND dynamic Grid Hub icons + MutationObserver
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const requiredIcons = [
    "grid_view", "account_tree", "bolt", "search", "verified_user",
    "folder_open", "radar", "add", "edit_square", "filter_alt", "hub",
    "dashboard_customize", "manage_search", "widgets", "api",
    "fact_check", "low_priority", "description", "sync_alt", "terminal"
  ];
  for (const ico of requiredIcons) {
    assert.ok(html.includes(ico + ":") || html.includes("'" + ico + "'") || html.includes('"' + ico + '"'), "index.html FALLBACK_ICONS must include: " + ico);
  }
  assert.ok(/MutationObserver/.test(html), "index.html offline icon fallback must attach a MutationObserver for dynamically rendered Grid Hub cards");

  // 2. engine/obsidian-api.js must accept injected saveDir / visionCachePath (not hardcoded __dirname only)
  const obsApi = fs.readFileSync(path.join(ROOT, "engine", "obsidian-api.js"), "utf8");
  assert.ok(/saveDir|visionCachePath/.test(obsApi) && !/const visionCachePath = path\.join\(__dirname/.test(obsApi),
    "engine/obsidian-api.js must derive visionCachePath from injected saveDir/studioRoot rather than hardcoded __dirname");

  // 3. README.md must include standalone git clone Quick Start, single-command test runner, and compiled output example
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  assert.ok(/git clone https:\/\/github\.com\/wekterian1\/Greepless\.git/.test(readme),
    "README.md Quick Start must show standalone git clone workflow");
  assert.ok(/node tests\/run-all\.js/.test(readme),
    "README.md must document the single-command test runner (node tests/run-all.js)");
  assert.ok(/<details>[\s\S]*compiled_blueprint\.md[\s\S]*<\/details>/.test(readme),
    "README.md must include a concrete compiled_blueprint.md example inside a <details> block");

  console.log("IC100_OFFLINE_ICONS_AND_HYGIENE_PASS", {
    requiredIconsChecked: requiredIcons.length,
    dynamicObserverVerified: true,
    visionCacheInjectionVerified: true,
    readmeDxAligned: true
  });
}

try {
  run();
} catch (err) {
  console.error("IC100_OFFLINE_ICONS_AND_HYGIENE_FAIL:", err.message);
  process.exit(1);
}
