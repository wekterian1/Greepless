// Greepless — Pure Blueprint Compiler, Priority Sorter & Bilingual Search Helper
(function (global) {
  "use strict";

  function makeDefaultPriorities(CFG) {
    return ((CFG && CFG.defaultPriorities) || [
      { id: "P0", label: "P0 — Critical / Blocker", color: "#EF4444" },
      { id: "P1", label: "P1 — High Priority", color: "#F59E0B" },
      { id: "P2", label: "P2 — Medium Priority", color: "#3B82F6" },
      { id: "P3", label: "P3 — Low / Polish", color: "#64748B" }
    ]).map(function (p) { return Object.assign({}, p); });
  }

  function getPriorityLevels(state, CFG) {
    if (!Array.isArray(state.priorityLevels) || !state.priorityLevels.length) {
      state.priorityLevels = makeDefaultPriorities(CFG);
    }
    return state.priorityLevels;
  }

  function getPriorityRank(state, CFG, prioId) {
    var list = getPriorityLevels(state, CFG);
    for (var i = 0; i < list.length; i++) if (list[i].id === prioId) return i;
    return list.length + 1;
  }

  function getSortedRegions(state, CFG, onlyIncluded) {
    var list = (state.regions || []).slice();
    if (onlyIncluded) list = list.filter(function (r) { return r.included !== false; });
    return list.sort(function (a, b) {
      var pa = getPriorityRank(state, CFG, a.priority);
      var pb = getPriorityRank(state, CFG, b.priority);
      if (pa !== pb) return pa - pb;
      var oa = a.order != null ? Number(a.order) : 999;
      var ob = b.order != null ? Number(b.order) : 999;
      if (oa !== ob) return oa - ob;
      return String(a.id).localeCompare(String(b.id));
    });
  }

  function generateMermaid(state, CFG, mermaidApi) {
    if (mermaidApi && typeof mermaidApi.exportMermaid === "function") {
      return mermaidApi.exportMermaid(state, getSortedRegions(state, CFG, false), state.mermaidDirection || "LR");
    }
    return "flowchart LR";
  }

  function generateCompiledMarkdown(state, CFG, mermaidApi) {
    var regs = getSortedRegions(state, CFG, true);
    var lockedNodes = (state.nodes || []).filter(function (n) { return n.status === "done"; });
    var prioChain = getPriorityLevels(state, CFG).map(function (p) { return p.id; }).join(" → ");
    var proj = state.projectName || "Greepless";
    var md = [
      "# 🗺️ " + proj + " — Compiled AI Task Package",
      "Updated: " + new Date().toLocaleString("en-US"),
      "**Priority Rule:** `" + prioChain + "` (Only selected tasks included)",
      "",
      "## 🛡️ Working System Shield (DO NOT TOUCH / BREAK)",
      lockedNodes.length
        ? lockedNodes.map(function (n) { return "- `🟢 " + n.id + "` (" + n.title + ") — `" + (n.file || "-") + "`"; }).join("\n")
        : "_No components marked 🟢 Working yet._",
      "",
      "## 🔥 Selected Task Queue by AI Priority (" + prioChain + ")"
    ];
    if (!regs.length) {
      md.push("_No region comments added yet._");
    } else {
      regs.forEach(function (r, idx) {
        var modeTxt = r.mode === "fix" ? "🔧 Bug Fix Only" : "🛡️ Additive (Do Not Touch Working Code)";
        md.push("### " + (idx + 1) + ". [" + r.priority + "] " + (r.title || "Region Task"));
        md.push("- **Impact Mode:** " + modeTxt);
        md.push("- **Target Nodes:** " + ((r.targetNodeIds && r.targetNodeIds.length) ? r.targetNodeIds.join(", ") : "New Middleware"));
        md.push("- **Instruction / Comment:** " + (r.comment || "(empty)"));
        if (Array.isArray(r.attachments) && r.attachments.length) {
          md.push("- **Attached Images / Files:**");
          r.attachments.forEach(function (a) {
            md.push("  - `" + (a.relPath || a.name) + "`" + (a.isImage ? " (🖼️ Image)" : ""));
          });
        }
        md.push("");
      });
    }
    md.push("## 🔀 Current Blueprint Mermaid Diagram");
    md.push("```mermaid");
    md.push(generateMermaid(state, CFG, mermaidApi));
    md.push("```");
    return md.join("\n");
  }

  function normLatin(s) {
    return String(s == null ? "" : s)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\u0131/g, "i")
      .toLowerCase();
  }

  function matchesBilingual(haystack, rawQuery, CFG) {
    var q = normLatin(rawQuery).trim();
    if (!q) return true;
    var h = normLatin(haystack);
    if (h.indexOf(q) !== -1) return true;
    var aliases = (CFG && CFG.enTrAliases) || {};
    return q.split(/\s+/).filter(Boolean).every(function (tk) {
      if (h.indexOf(tk) !== -1) return true;
      var alias = aliases[tk];
      if (!alias) return false;
      return alias.split(/\s+/).some(function (a) { return h.indexOf(a) !== -1; });
    });
  }

  var api = {
    makeDefaultPriorities: makeDefaultPriorities,
    getPriorityLevels: getPriorityLevels,
    getPriorityRank: getPriorityRank,
    getSortedRegions: getSortedRegions,
    generateMermaid: generateMermaid,
    generateCompiledMarkdown: generateCompiledMarkdown,
    normLatin: normLatin,
    matchesBilingual: matchesBilingual
  };

  global.BP_COMPILER = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
