// Greepless — Standalone Interactive Blueprint & UML Mermaid Studio Engine
// Project-agnostic, 100% offline-capable, zero external dependencies.
(function (global) {
  "use strict";

  var CFG = global.BP_UML_CONFIG || {};
  var STORAGE_KEY = CFG.storageKey || "blueprint_uml_diagram_standalone_v1";
  var LAYERS = CFG.defaultLayers || [
    { id: "ui", label: "1. 🖥️ UI / Frontend" },
    { id: "api", label: "2. 🔌 API / Gateway" },
    { id: "core", label: "3. ⚙️ Core / Domain Logic" },
    { id: "middleware", label: "4. 🧩 Middleware / Service" },
    { id: "data", label: "5. 💾 Data / DB / Cache" },
    { id: "infra", label: "6. 🚀 Test / Deploy / Infra" }
  ];
  var STATUS_LABEL = { done: "🟢 WORKING", partial: "🟡 PARTIAL", broken: "🔴 BROKEN", planned: "⚪ PLANNED" };

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function makeDefaultPriorities() {
    return clone(CFG.defaultPriorities || [
      { id: "P0", label: "🔥 P0 CRITICAL", color: "#EF4444" },
      { id: "P1", label: "⚡ P1 HIGH", color: "#F97316" },
      { id: "P2", label: "📌 P2 NORMAL", color: "#38BDF8" },
      { id: "P3", label: "💡 P3 IDEA", color: "#94A3B8" }
    ]);
  }

  function makeStateFromTemplate(tplKey) {
    var tpls = CFG.templates || {};
    var tpl = tpls[tplKey] || tpls.fullstack || { nodes: [], edges: [], regions: [] };
    return {
      version: "1.0",
      projectName: CFG.projectTitle || "Greepless",
      mermaidDirection: "LR",
      nodes: clone(tpl.nodes || []),
      edges: clone(tpl.edges || []),
      regions: clone(tpl.regions || []),
      priorityLevels: makeDefaultPriorities()
    };
  }

  var state = makeStateFromTemplate("fullstack");
  var liveTree = [];
  var compiledRelPath = "Greepless/saves/blueprint/compiled_blueprint.md";
  var hiddenLayers = {};
  var zoom = 0.9, panX = 20, panY = 20;
  var selectedType = state.regions.length ? "region" : (state.nodes.length ? "node" : null);
  var selectedId = state.regions.length ? state.regions[0].id : (state.nodes.length ? state.nodes[0].id : null);
  var selectedNodeIds = new Set(selectedType === "node" && selectedId ? [selectedId] : []);
  var drawRegionMode = false;
  var multiSelectMode = false;
  var canvasConnectMode = false;
  var undoStack = [];
  var redoStack = [];
  var isApplyingHistory = false;

  function snapshotStateForHistory() {
    if (isApplyingHistory) return;
    try {
      var snap = JSON.stringify(state);
      if (undoStack.length && undoStack[undoStack.length - 1] === snap) return;
      undoStack.push(snap);
      if (undoStack.length > 50) undoStack.shift();
      redoStack = [];
    } catch (e) {}
  }

  function undoState() {
    if (undoStack.length < 2) { showToast("Nothing to undo"); return false; }
    var current = undoStack.pop();
    redoStack.push(current);
    try {
      isApplyingHistory = true;
      state = JSON.parse(undoStack[undoStack.length - 1]);
      renderAll();
      persistState(false);
      showToast("Undo applied");
      return true;
    } catch (e) {
      return false;
    } finally {
      isApplyingHistory = false;
    }
  }

  function redoState() {
    if (!redoStack.length) { showToast("Nothing to redo"); return false; }
    var nextSnap = redoStack.pop();
    undoStack.push(nextSnap);
    try {
      isApplyingHistory = true;
      state = JSON.parse(nextSnap);
      renderAll();
      persistState(false);
      showToast("Redo applied");
      return true;
    } catch (e) {
      return false;
    } finally {
      isApplyingHistory = false;
    }
  }

  function syncMultiSelectBar() {
    var bar = document.getElementById("stMultiActionBar");
    var cnt = document.getElementById("stMultiCount");
    var btn = document.getElementById("stBtnMultiSelect");
    var connBtn = document.getElementById("stMultiConnect");
    var editBtn = document.getElementById("stMultiEdit");
    var n = selectedNodeIds.size;
    if (btn) btn.classList.toggle("active", multiSelectMode);
    if (connBtn) connBtn.classList.toggle("active", canvasConnectMode);
    if (editBtn) editBtn.hidden = n !== 1;
    if (cnt) {
      if (canvasConnectMode && selectedId) cnt.textContent = "Connect: " + selectedId;
      else if (n === 1 && selectedId) cnt.textContent = selectedId.slice(0, 14);
      else cnt.textContent = n + " selected";
    }
    if (bar) bar.hidden = !(multiSelectMode || canvasConnectMode || n >= 1);
  }

  function toggleCanvasEdgeBetween(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return;
    state.edges = Array.isArray(state.edges) ? state.edges : [];
    var existingIdx = state.edges.findIndex(function (e) {
      return e.from === fromId && e.to === toId;
    });
    if (existingIdx !== -1) {
      state.edges.splice(existingIdx, 1);
      renderWires();
      refreshCompilerOutputs();
      persistState(false);
      showToast("Removed wire: " + fromId + " -> " + toId);
    } else {
      state.edges.push({
        id: "E_" + Date.now().toString(36).slice(-5),
        from: fromId,
        to: toId,
        label: "uses"
      });
      renderWires();
      refreshCompilerOutputs();
      persistState(false);
      showToast("Connected: " + fromId + " -> " + toId);
    }
  }

  function syncSelectionPillAndClasses() {
    var world = document.getElementById("bpWorld");
    if (world) {
      world.querySelectorAll(".bp-node").forEach(function (el) {
        var nid = el.getAttribute("data-node-id");
        el.classList.toggle("selected", selectedType === "node" && selectedNodeIds.has(nid));
      });
      world.querySelectorAll(".bp-region").forEach(function (el) {
        el.classList.toggle("selected", selectedType === "region" && el.getAttribute("data-region-id") === selectedId);
      });
    }
    var pill = document.getElementById("stSelectedPill");
    if (pill) {
      if (selectedType === "node" && selectedNodeIds.size > 1) {
        pill.textContent = "Selected: " + selectedNodeIds.size + " nodes";
      } else if (selectedType === "node" && selectedId) {
        var sn = (state.nodes || []).find(function (x) { return x.id === selectedId; });
        pill.textContent = "Selected: " + (sn ? sn.title : selectedId);
      } else if (selectedType === "region" && selectedId) {
        pill.textContent = "Selected: " + selectedId;
      } else {
        pill.textContent = "Selected: —";
      }
    }
    syncMultiSelectBar();
  }

  function setSingleNodeSelection(id) {
    selectedType = id ? "node" : null;
    selectedId = id || null;
    selectedNodeIds = new Set(id ? [id] : []);
    syncSelectionPillAndClasses();
    renderInspector();
  }

  function toggleNodeInSelection(id) {
    if (!id) return;
    selectedType = "node";
    if (selectedNodeIds.has(id)) {
      selectedNodeIds.delete(id);
      selectedId = selectedNodeIds.size ? Array.from(selectedNodeIds)[selectedNodeIds.size - 1] : null;
      if (!selectedId) selectedType = null;
    } else {
      selectedNodeIds.add(id);
      selectedId = id;
    }
    syncSelectionPillAndClasses();
    renderInspector();
  }

  function clearSelection() {
    selectedType = null;
    selectedId = null;
    selectedNodeIds.clear();
    syncSelectionPillAndClasses();
    renderInspector();
  }

  function getActiveSelectedNodeIds() {
    if (selectedType === "node" && selectedNodeIds.size > 0) return Array.from(selectedNodeIds);
    if (selectedType === "node" && selectedId) return [selectedId];
    return [];
  }

  function createQuickNode() {
    var id = "NODE_" + Date.now().toString().slice(-4);
    var offset = (state.nodes.length % 8) * 28;
    state.nodes.push({
      id: id,
      title: "New Component",
      layer: "core",
      status: "planned",
      x: Math.round(140 + offset),
      y: Math.round(110 + offset),
      color: "#38bdf8",
      file: "",
      summary: "Created via keyboard shortcut (N)."
    });
    selectedType = "node";
    selectedId = id;
    selectedNodeIds = new Set([id]);
    renderAll();
    persistState(false);
    showToast("➕ New node created (" + id + ")");
    setTimeout(function () {
      var inp = document.getElementById("nodeTitle");
      if (inp) { inp.focus(); inp.select(); }
    }, 20);
  }

  function duplicateSelectedNodes() {
    var ids = getActiveSelectedNodeIds();
    if (!ids.length) return;
    var created = [];
    ids.forEach(function (nid, idx) {
      var orig = state.nodes.find(function (x) { return x.id === nid; });
      if (!orig) return;
      var copyId = orig.id + "_COPY_" + (Date.now().toString().slice(-3)) + (idx ? ("_" + idx) : "");
      var copy = Object.assign({}, orig, {
        id: copyId,
        title: orig.title + " (Copy)",
        x: orig.x + 36,
        y: orig.y + 36
      });
      state.nodes.push(copy);
      created.push(copyId);
    });
    if (created.length) {
      selectedType = "node";
      selectedId = created[created.length - 1];
      selectedNodeIds = new Set(created);
      renderAll();
      persistState(false);
      showToast("📄 Duplicated " + created.length + " node(s)");
    }
  }

  function deleteSelectedNodes() {
    var ids = getActiveSelectedNodeIds();
    if (!ids.length) return;
    var delSet = new Set(ids);
    state.nodes = state.nodes.filter(function (x) { return !delSet.has(x.id); });
    state.edges = state.edges.filter(function (e) { return !delSet.has(e.from) && !delSet.has(e.to); });
    clearSelection();
    renderAll();
    persistState(false);
    showToast("🗑️ Deleted " + ids.length + " node(s)");
  }

  function cycleSelectedNodesStatus() {
    var ids = getActiveSelectedNodeIds();
    if (!ids.length) return;
    var order = ["done", "partial", "broken", "planned"];
    var first = state.nodes.find(function (x) { return x.id === ids[0]; });
    var curIdx = order.indexOf(first ? first.status : "planned");
    var nextStatus = order[(curIdx + 1) % order.length];
    var idSet = new Set(ids);
    state.nodes.forEach(function (x) {
      if (idSet.has(x.id)) x.status = nextStatus;
    });
    renderAll();
    persistState(false);
    showToast("Status -> " + (STATUS_LABEL[nextStatus] || nextStatus) + " (" + ids.length + " node(s))");
  }
  var apiBase = (typeof location !== "undefined" && location.protocol === "file:") ? "http://127.0.0.1:4173" : "";

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    var el = document.getElementById("bpToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove("show"); }, 2800);
  }

  var COMPILER = global.BP_COMPILER || null;

  function getPriorityLevels() {
    if (COMPILER) return COMPILER.getPriorityLevels(state, CFG);
    if (!Array.isArray(state.priorityLevels) || !state.priorityLevels.length) {
      state.priorityLevels = makeDefaultPriorities();
    }
    return state.priorityLevels;
  }

  function getPriorityRank(prioId) {
    if (COMPILER) return COMPILER.getPriorityRank(state, CFG, prioId);
    var list = getPriorityLevels();
    for (var i = 0; i < list.length; i++) if (list[i].id === prioId) return i;
    return list.length + 1;
  }

  function getSortedRegions(onlyIncluded) {
    if (COMPILER) return COMPILER.getSortedRegions(state, CFG, onlyIncluded);
    return (state.regions || []).slice();
  }

  function moveRegionOrder(regId, delta) {
    var sorted = getSortedRegions(false);
    var idx = sorted.findIndex(function (r) { return r.id === regId; });
    if (idx === -1) return;
    var swapIdx = idx + delta;
    if (swapIdx < 0 || swapIdx >= sorted.length) return;
    sorted.forEach(function (r, i) { r.order = i + 1; });
    var a = sorted[idx], b = sorted[swapIdx];
    if (a.priority !== b.priority) a.priority = b.priority;
    var tmp = a.order; a.order = b.order; b.order = tmp;
    renderAll();
    persistState(false);
  }

  function generateMermaid() {
    if (COMPILER) return COMPILER.generateMermaid(state, CFG, global.BP_MERMAID);
    if (global.BP_MERMAID && typeof global.BP_MERMAID.exportMermaid === "function") {
      return global.BP_MERMAID.exportMermaid(state, getSortedRegions(false), state.mermaidDirection || "LR");
    }
    return "flowchart LR";
  }

  function generateCompiledMarkdown() {
    if (COMPILER) return COMPILER.generateCompiledMarkdown(state, CFG, global.BP_MERMAID);
    return "# " + (state.projectName || "Greepless");
  }

  function refreshCompilerOutputs() {
    var mEl = document.getElementById("mermaidOutput");
    var cEl = document.getElementById("compiledOutput");
    if (mEl) mEl.value = generateMermaid();
    if (cEl) cEl.value = generateCompiledMarkdown();
  }

  function copyTextSafe(text, toastMsg) {
    var str = String(text || "");
    if (!str) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(str).then(function () { showToast(toastMsg || "📋 Copied!"); }).catch(function () { fallbackCopy(str, toastMsg); });
    } else {
      fallbackCopy(str, toastMsg);
    }
  }

  function fallbackCopy(str, toastMsg) {
    try {
      var ta = document.createElement("textarea");
      ta.value = str; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.focus(); ta.select();
      document.execCommand("copy"); document.body.removeChild(ta);
      showToast(toastMsg || "📋 Copied!");
    } catch (e) {
      showToast("⚠️ Select the text in the box and copy with Ctrl+C.");
    }
  }

  function openCompileModal(savedToDisk) {
    var ov = document.getElementById("compileResultOverlay");
    if (!ov) return;
    var compiled = generateCompiledMarkdown();
    var mermaid = generateMermaid();
    var regs = getSortedRegions(true);
    var firstTask = regs.length ? ("[" + regs[0].priority + "] " + (regs[0].title || regs[0].id)) : "all open tasks";
    var quickCmd = "Read " + compiledRelPath + " and apply the " + regs.length + " selected task(s) in order (top priority: " + firstTask + ") without touching working systems.";

    document.getElementById("quickAiCmdInput").value = quickCmd;
    document.getElementById("modalCompiledMd").value = compiled;
    document.getElementById("modalMermaidCode").value = mermaid;
    document.getElementById("compileDiskNote").textContent = savedToDisk
      ? ("💾 Saved to disk: " + compiledRelPath + " (" + regs.length + " selected task(s))")
      : "⚠️ If the server is not running, copy '2. Full AI Task Package' or use 💾 Download .md!";
    ov.classList.add("open");
  }

  function persistState(showMsg) {
    snapshotStateForHistory();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    var compiled = generateCompiledMarkdown();
    refreshCompilerOutputs();
    var payload = JSON.stringify({ state: state, compiledMarkdown: compiled });
    return fetch((apiBase || "") + "/api/blueprint", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: payload
    }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      if (showMsg) {
        openCompileModal(Boolean(d && d.ok));
        showToast("✅ Saved to disk (compiled_blueprint.md)!");
      }
    }).catch(function () {
      if (showMsg) {
        openCompileModal(false);
        showToast("⚠️ Server offline — Saved to browser storage; you can download .md!");
      }
    });
  }

  function normLatin(s) {
    if (COMPILER) return COMPILER.normLatin(s);
    return String(s == null ? "" : s).toLowerCase();
  }

  function matchesBilingual(haystack, rawQuery) {
    if (COMPILER) return COMPILER.matchesBilingual(haystack, rawQuery, CFG);
    return normLatin(haystack).indexOf(normLatin(rawQuery).trim()) !== -1;
  }

  function applyWorldTransform(animate) {
    var world = document.getElementById("bpWorld");
    var lbl = document.getElementById("zoomLabel");
    if (world) {
      if (animate) {
        world.style.transition = "transform 160ms cubic-bezier(0.22, 1, 0.36, 1)";
        clearTimeout(world._animT);
        world._animT = setTimeout(function () { world.style.transition = ""; }, 180);
      } else {
        world.style.transition = "";
      }
      world.style.transform = "translate(" + panX.toFixed(1) + "px, " + panY.toFixed(1) + "px) scale(" + zoom.toFixed(4) + ")";
    }
    if (lbl) lbl.textContent = Math.round(zoom * 100) + "%";
  }

  function fitAllNodes(animate) {
    var wrap = document.getElementById("bpCanvasWrap");
    if (!wrap || !state.nodes.length) return;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    state.nodes.forEach(function (n) {
      if (hiddenLayers[n.layer]) return;
      if (n.x < minX) minX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.x + 230 > maxX) maxX = n.x + 230;
      if (n.y + 130 > maxY) maxY = n.y + 130;
    });
    if (!isFinite(minX)) return;
    var rect = wrap.getBoundingClientRect();
    var isMobile = rect.width <= 768;
    var padTop = isMobile ? 108 : 74;
    var padBottom = isMobile ? 76 : 64;
    var padX = isMobile ? 16 : 32;
    var availW = Math.max(120, rect.width - padX * 2);
    var availH = Math.max(120, rect.height - padTop - padBottom);
    var contentW = Math.max(160, maxX - minX);
    var contentH = Math.max(120, maxY - minY);
    zoom = Math.max(0.15, Math.min(1.15, Math.min(availW / contentW, availH / contentH)));
    var scaledW = contentW * zoom;
    var scaledH = contentH * zoom;
    panX = padX + (availW - scaledW) / 2 - minX * zoom;
    panY = padTop + (availH - scaledH) / 2 - minY * zoom;
    applyWorldTransform(Boolean(animate));
  }

  function setMobileTab(tab) {
    if (typeof document === "undefined") return;
    document.body.setAttribute("data-mobile-tab", tab || "canvas");
    document.querySelectorAll("[data-mob-tab]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-mob-tab") === (tab || "canvas"));
    });
  }

  function focusNodeById(nodeId) {
    var n = state.nodes.find(function (x) { return x.id === nodeId; });
    if (!n) return;
    hiddenLayers[n.layer] = false;
    setMobileTab("canvas");
    var wrap = document.getElementById("bpCanvasWrap");
    var rect = wrap ? wrap.getBoundingClientRect() : { width: 800, height: 600 };
    zoom = 0.92;
    panX = Math.round(rect.width / 2 - (n.x + 112) * zoom);
    panY = Math.round(rect.height / 2 - (n.y + 60) * zoom);
    selectedType = "node"; selectedId = n.id;
    renderAll();
  }

  function renderWires() {
    var svg = document.getElementById("bpWires");
    if (!svg) return;
    var byId = {};
    state.nodes.forEach(function (n) { byId[n.id] = n; });
    var html = "";
    state.edges.forEach(function (e) {
      var a = byId[e.from], b = byId[e.to];
      if (!a || !b || hiddenLayers[a.layer] || hiddenLayers[b.layer]) return;
      var x0 = a.x + 224, y0 = a.y + 58;
      var x1 = b.x, y1 = b.y + 58;
      var dx = Math.max(55, Math.abs(x1 - x0) * 0.45);
      var d = "M " + x0 + " " + y0 + " C " + (x0 + dx) + " " + y0 + ", " + (x1 - dx) + " " + y1 + ", " + x1 + " " + y1;
      html += '<path data-from="' + esc(e.from) + '" data-to="' + esc(e.to) + '" d="' + d + '" fill="none" stroke="' + esc(e.color || "#38BDF8") + '" stroke-width="2.8" stroke-opacity="0.78" />';
    });
    svg.innerHTML = html;
  }

  function renderSidebarSearch(query) {
    var box = document.getElementById("bpSearchResults");
    if (!box) return;
    var q = String(query || "").trim();
    if (!q) { box.innerHTML = ""; return; }
    var hits = state.nodes.filter(function (n) {
      return matchesBilingual([n.id, n.title, n.file, n.summary, n.layer].join(" "), q);
    }).slice(0, 8);
    if (!hits.length) {
      box.innerHTML = '<div class="q-meta">No matching nodes found.</div>';
      return;
    }
    box.innerHTML = hits.map(function (n) {
      return '<div class="queue-item" data-find-node="' + esc(n.id) + '">' +
        '<div class="q-title">🔷 ' + esc(n.title) + "</div>" +
        '<div class="q-meta">' + esc(n.id) + " · " + esc(n.file || n.layer) + "</div></div>";
    }).join("");
    box.querySelectorAll("[data-find-node]").forEach(function (el) {
      el.onclick = function () { focusNodeById(el.getAttribute("data-find-node")); };
    });
  }

  function renderSidebar() {
    var qBox = document.getElementById("priorityQueueList");
    var regs = getSortedRegions(false);
    if (qBox) {
      qBox.innerHTML = regs.length ? regs.map(function (r, idx) {
        var pCls = String(r.priority || "P2").toLowerCase();
        var inc = r.included !== false;
        return '<div class="queue-item ' + esc(pCls) + '" data-sel-reg="' + esc(r.id) + '" style="' + (inc ? "" : "opacity:0.48;") + '">' +
          '<div class="q-head">' +
            '<input type="checkbox" class="q-inc-chk" data-inc-reg="' + esc(r.id) + '"' + (inc ? " checked" : "") + ' title="Include in Compilation">' +
            '<span class="q-badge">' + esc(r.priority) + " #" + (idx + 1) + "</span>" +
            '<span class="q-title" style="flex:1;">' + esc(r.title || r.id) + "</span>" +
            '<button type="button" class="bp-btn" data-mv-up="' + esc(r.id) + '" style="padding:1px 5px;font-size:10px;">▲</button>' +
            '<button type="button" class="bp-btn" data-mv-dn="' + esc(r.id) + '" style="padding:1px 5px;font-size:10px;">▼</button>' +
          "</div>" +
          '<div class="q-meta">' + (r.mode === "fix" ? "🔧 Fix" : "🛡️ Additive") + " · " + esc((r.targetNodeIds || []).join(", ") || "Middleware") + "</div>" +
        "</div>";
      }).join("") : '<div class="q-meta">No task comments yet. Add one with ✏️ Draw Region!</div>';

      qBox.querySelectorAll("[data-sel-reg]").forEach(function (el) {
        el.onclick = function (ev) {
          if (ev.target.closest("input,button")) return;
          selectedType = "region"; selectedId = el.getAttribute("data-sel-reg");
          renderAll();
        };
      });
      qBox.querySelectorAll("[data-inc-reg]").forEach(function (chk) {
        chk.onchange = function () {
          var r = state.regions.find(function (x) { return x.id === chk.getAttribute("data-inc-reg"); });
          if (r) { r.included = chk.checked; renderSidebar(); refreshCompilerOutputs(); persistState(false); }
        };
      });
      qBox.querySelectorAll("[data-mv-up]").forEach(function (b) {
        b.onclick = function () { moveRegionOrder(b.getAttribute("data-mv-up"), -1); };
      });
      qBox.querySelectorAll("[data-mv-dn]").forEach(function (b) {
        b.onclick = function () { moveRegionOrder(b.getAttribute("data-mv-dn"), 1); };
      });
    }

    var lf = document.getElementById("layerFilters");
    if (lf) {
      lf.innerHTML = LAYERS.map(function (l) {
        var count = state.nodes.filter(function (n) { return n.layer === l.id; }).length;
        return '<label class="layer-chk"><input type="checkbox" data-layer="' + esc(l.id) + '"' + (!hiddenLayers[l.id] ? " checked" : "") + "> " + esc(l.label) + " (" + count + ")</label>";
      }).join("");
      lf.querySelectorAll("[data-layer]").forEach(function (chk) {
        chk.onchange = function () { hiddenLayers[chk.getAttribute("data-layer")] = !chk.checked; renderCanvas(); };
      });
    }

    var done = state.nodes.filter(function (n) { return n.status === "done"; }).length;
    var total = state.nodes.length;
    var edges = state.edges.length;
    var sum = document.getElementById("statusSummary");
    if (sum) {
      var partial = state.nodes.filter(function (n) { return n.status === "partial"; }).length;
      var planned = state.nodes.filter(function (n) { return n.status === "planned"; }).length;
      var broken = state.nodes.filter(function (n) { return n.status === "broken"; }).length;
      sum.innerHTML =
        "🟢 Working (Shield): <strong>" + done + "</strong><br>" +
        "🟡 Partial: <strong>" + partial + "</strong> · 🔴 Broken: <strong>" + broken + "</strong><br>" +
        "⚪ Planned: <strong>" + planned + "</strong><br>" +
        "🔷 Total: <strong>" + total + " Nodes</strong> · <strong>" + edges + " Wires</strong>";
    }
    var stBadge = document.getElementById("stStatusBadge");
    if (stBadge) stBadge.textContent = done + "/" + total + " WORKING";
    var stShield = document.getElementById("stShieldCount");
    if (stShield) stShield.textContent = String(done);
    var stSub = document.getElementById("stSummarySub");
    if (stSub) stSub.textContent = total + " Nodes · " + edges + " Wires";
  }

  function renderCanvas() {
    var world = document.getElementById("bpWorld");
    if (!world) return;
    world.querySelectorAll(".bp-node, .bp-region").forEach(function (el) { el.remove(); });

    (state.regions || []).forEach(function (r) {
      var el = document.createElement("div");
      el.setAttribute("data-region-id", r.id);
      el.className = "bp-region " + String(r.priority || "P2").toLowerCase() + (selectedType === "region" && selectedId === r.id ? " selected" : "");
      el.style.left = r.x + "px"; el.style.top = r.y + "px";
      el.style.width = r.w + "px"; el.style.height = r.h + "px";
      el.innerHTML = '<div class="bp-region-head">' + esc(r.priority) + " · " + esc(r.title || r.id) + "</div>";
      el.addEventListener("pointerdown", function (ev) {
        if (ev.pointerType === "touch") return;
        if (drawRegionMode) return;
        ev.stopPropagation();
        selectedType = "region"; selectedId = r.id;
        renderInspector();
        var sx = ev.clientX, sy = ev.clientY, ox = r.x, oy = r.y;
        function onMove(mv) {
          r.x = Math.round(ox + (mv.clientX - sx) / zoom);
          r.y = Math.round(oy + (mv.clientY - sy) / zoom);
          el.style.left = r.x + "px"; el.style.top = r.y + "px";
        }
        function onUp() {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
          persistState(false);
        }
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      });
      world.appendChild(el);
    });

    (state.nodes || []).forEach(function (n) {
      if (hiddenLayers[n.layer]) return;
      var el = document.createElement("div");
      el.setAttribute("data-node-id", n.id);
      el.setAttribute("data-id", n.id);
      var isSel = selectedType === "node" && (selectedNodeIds.has(n.id) || selectedId === n.id);
      el.className = "bp-node" + (isSel ? " selected" : "");
      el.style.left = n.x + "px"; el.style.top = n.y + "px";
      el.style.borderColor = n.color || "#38bdf8";
      var uiMiniHtml = "";
      if (n.uiComponentId && global.BP_UI_BUILDER) {
        var uc = global.BP_UI_BUILDER.getComponentById(n.uiComponentId);
        if (uc) uiMiniHtml = '<div style="margin:5px 0;background:#070d19;border-radius:6px;padding:5px;text-align:center;">' + global.BP_UI_BUILDER.renderLiveComponentHtml(uc, true) + "</div>";
      } else if (n.thumbUrl || (n.file && /\.(svg|png|jpg|jpeg|webp|gif)(\?|$)/i.test(n.file))) {
        var rawSrc = n.thumbUrl || (n.file.startsWith("/") || n.file.startsWith("http") ? n.file : ("/" + n.file));
        var imgSrc = rawSrc.startsWith("http") || rawSrc.startsWith("data:") ? rawSrc : ((apiBase || "") + rawSrc);
        uiMiniHtml = '<div style="margin:5px 0;background:#070d19;border:1px solid #334155;border-radius:6px;padding:5px;text-align:center;"><img src="' + esc(imgSrc) + '" alt="' + esc(n.title) + '" style="max-width:100%;max-height:54px;object-fit:contain;display:block;margin:0 auto;"></div>';
      }
      el.innerHTML =
        '<span class="pin-in"></span><span class="pin-out"></span>' +
        '<div class="bp-node-head" style="background:' + esc(n.color || "#38bdf8") + ';">' +
          '<span>' + esc(n.title) + "</span>" +
          '<span class="bp-status-dot st-' + esc(n.status || "planned") + '"></span>' +
        "</div>" +
        '<div class="bp-node-body">' +
          '<div class="bp-node-file">' + esc(n.file || n.id) + "</div>" +
          uiMiniHtml +
          '<div>' + esc(n.summary || "") + "</div>" +
          '<div class="bp-node-foot"><span>' + esc(STATUS_LABEL[n.status] || STATUS_LABEL.planned) + '</span><span style="color:#94a3b8;">' + esc(n.id) + "</span></div>" +
        "</div>";

      el.addEventListener("pointerdown", function (ev) {
        if (ev.pointerType === "touch") return;
        if (drawRegionMode) return;
        ev.stopPropagation();

        // Right-click (button 2): select node cleanly without starting a drag
        if (ev.button === 2) {
          if (!selectedNodeIds.has(n.id)) {
            setSingleNodeSelection(n.id);
          } else {
            selectedType = "node";
            selectedId = n.id;
            syncSelectionPillAndClasses();
            renderInspector();
          }
          return;
        }

        // Only left-click (button 0) selects / drags
        if (ev.button !== 0) return;

        // Ctrl / Cmd / Shift + Click toggles multi-selection
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey) {
          toggleNodeInSelection(n.id);
          return;
        }

        var wasMulti = selectedNodeIds.size > 1 && selectedNodeIds.has(n.id);
        if (!wasMulti) {
          setSingleNodeSelection(n.id);
        } else {
          selectedType = "node";
          selectedId = n.id;
          syncSelectionPillAndClasses();
          renderInspector();
        }

        // Group drag for all selected nodes (or single node)
        var dragIds = selectedNodeIds.size > 0 ? Array.from(selectedNodeIds) : [n.id];
        var origins = dragIds.map(function (id) {
          var nodeObj = state.nodes.find(function (x) { return x.id === id; });
          var nodeEl = world.querySelector('.bp-node[data-node-id="' + id + '"]');
          return nodeObj ? { node: nodeObj, el: nodeEl, ox: nodeObj.x, oy: nodeObj.y } : null;
        }).filter(Boolean);

        var sx = ev.clientX, sy = ev.clientY, moved = false;
        function onMove(mv) {
          var dx = (mv.clientX - sx) / zoom;
          var dy = (mv.clientY - sy) / zoom;
          if (!moved && Math.hypot(mv.clientX - sx, mv.clientY - sy) > 3) moved = true;
          if (!moved) return;
          origins.forEach(function (item) {
            item.node.x = Math.max(0, Math.round(item.ox + dx));
            item.node.y = Math.max(0, Math.round(item.oy + dy));
            if (item.el) {
              item.el.style.left = item.node.x + "px";
              item.el.style.top = item.node.y + "px";
            }
          });
          renderWires();
        }
        function onUp() {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
          window.removeEventListener("pointercancel", onUp);
          if (moved) {
            persistState(false);
          } else if (wasMulti) {
            setSingleNodeSelection(n.id);
          }
        }
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onUp);
      });
      world.appendChild(el);
    });

    syncSelectionPillAndClasses();
    renderWires();
  }

  function renderInspector() {
    var box = document.getElementById("inspectorBody");
    if (!box) return;

    if (selectedType === "region") {
      var r = (state.regions || []).find(function (x) { return x.id === selectedId; });
      if (!r) { box.innerHTML = '<div class="insp-card">Select a node or comment region.</div>'; return; }
      var prioOpts = getPriorityLevels().map(function (p) {
        return '<option value="' + esc(p.id) + '"' + (r.priority === p.id ? " selected" : "") + ">" + esc(p.label) + "</option>";
      }).join("");
      var attHtml = (r.attachments || []).map(function (a, i) {
        return '<div class="attach-item" style="justify-content:space-between;">' +
          '<div style="display:flex;align-items:center;gap:6px;">' +
            (a.isImage && a.url ? '<img class="attach-thumb" src="' + esc(apiBase + a.url) + '" alt="">' : "📎") +
            '<span>' + esc(a.name) + "</span>" +
          '</div>' +
          '<button type="button" class="bp-btn red" data-del-att="' + i + '" style="padding:1px 6px;font-size:10px;">✕</button>' +
        "</div>";
      }).join("");

      box.innerHTML =
        '<div class="insp-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<h3 class="sec-title purple" style="margin:0;">💬 Region Task</h3>' +
            '<button type="button" id="btnDelRegion" class="bp-btn red" style="padding:3px 7px;font-size:11px;">🗑️ Delete</button>' +
          "</div>" +
          '<div><label class="insp-label">Task Title</label><input id="regTitle" class="insp-input" value="' + esc(r.title || "") + '"></div>' +
          '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
            '<div><label class="insp-label">AI Priority</label><select id="regPrio" class="insp-select">' + prioOpts + "</select></div>" +
            '<div><label class="insp-label">Impact Mode</label><select id="regMode" class="insp-select">' +
              '<option value="additive"' + (r.mode !== "fix" ? " selected" : "") + '>🛡️ Additive (Non-Destructive)</option>' +
              '<option value="fix"' + (r.mode === "fix" ? " selected" : "") + '>🔧 Bug Fix</option>' +
            "</select></div>" +
          "</div>" +
          '<div><label class="insp-label">AI Instruction / Comment</label><textarea id="regComment" class="insp-textarea">' + esc(r.comment || "") + "</textarea></div>" +
          '<div><label class="insp-label">Attach Screenshot / File</label><input type="file" id="regFileInput" class="insp-input" style="font-size:11px;"></div>' +
          (attHtml ? ('<div class="attach-list">' + attHtml + "</div>") : "") +
        "</div>";

      document.getElementById("regTitle").oninput = function (e) { r.title = e.target.value; renderSidebar(); renderCanvas(); refreshCompilerOutputs(); };
      document.getElementById("regPrio").onchange = function (e) { r.priority = e.target.value; renderAll(); persistState(false); };
      document.getElementById("regMode").onchange = function (e) { r.mode = e.target.value; renderAll(); persistState(false); };
      document.getElementById("regComment").oninput = function (e) { r.comment = e.target.value; refreshCompilerOutputs(); };
      document.getElementById("btnDelRegion").onclick = function () {
        state.regions = state.regions.filter(function (x) { return x.id !== r.id; });
        selectedType = null; selectedId = null;
        renderAll(); persistState(false);
        showToast("🗑️ Task region deleted.");
      };
      box.querySelectorAll("[data-del-att]").forEach(function (b) {
        b.onclick = function () {
          r.attachments.splice(Number(b.getAttribute("data-del-att")), 1);
          renderInspector(); refreshCompilerOutputs(); persistState(false);
        };
      });
      document.getElementById("regFileInput").onchange = function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var fr = new FileReader();
        fr.onload = function () {
          fetch((apiBase || "") + "/api/blueprint/attachment", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: f.name, dataUrl: fr.result })
          }).then(function (res) { return res.json(); }).then(function (d) {
            if (d && d.ok && d.attachment) {
              r.attachments = r.attachments || [];
              r.attachments.push(d.attachment);
              renderInspector(); refreshCompilerOutputs(); persistState(false);
              showToast("📎 File attached: " + d.attachment.name);
            }
          }).catch(function () {
            r.attachments = r.attachments || [];
            r.attachments.push({ name: f.name, relPath: f.name, isImage: /^image\//.test(f.type) });
            renderInspector(); refreshCompilerOutputs(); persistState(false);
            showToast("📎 File attached locally: " + f.name);
          });
        };
        fr.readAsDataURL(f);
      };
      return;
    }

    if (selectedType === "node") {
      var n = (state.nodes || []).find(function (x) { return x.id === selectedId; });
      if (!n) { box.innerHTML = '<div class="insp-card">Select a node or comment region.</div>'; return; }
      var layerOpts = LAYERS.map(function (l) {
        return '<option value="' + esc(l.id) + '"' + (n.layer === l.id ? " selected" : "") + ">" + esc(l.label) + "</option>";
      }).join("");
      var otherNodes = state.nodes.filter(function (x) { return x.id !== n.id; }).map(function (x) {
        return '<option value="' + esc(x.id) + '">' + esc(x.id + " · " + x.title) + "</option>";
      }).join("");
      var wiresHtml = state.edges.map(function (e, idx) { return { e: e, idx: idx }; })
        .filter(function (x) { return x.e.from === n.id || x.e.to === n.id; })
        .map(function (x) {
          return '<div class="attach-item" style="justify-content:space-between;"><span>🔗 ' + esc(x.e.from) + " → " + esc(x.e.to) + '</span><button type="button" class="bp-btn red" data-del-wire="' + x.idx + '" style="padding:1px 6px;font-size:10px;">✕</button></div>';
        }).join("");

      var uiPreviewHtml = "";
      if (n.uiComponentId && global.BP_UI_BUILDER) {
        var uComp = global.BP_UI_BUILDER.getComponentById(n.uiComponentId);
        if (uComp) {
          uiPreviewHtml =
            '<div style="background:#0b1120;border:1.5px solid #f59e0b;border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;">' +
                '<strong style="font-size:11.5px;color:#fde047;">🎨 Live UI Preview</strong>' +
                '<button type="button" id="btnEditUiComp" class="bp-btn amber" style="padding:2px 7px;font-size:10.5px;">✏️ Edit CRUD</button>' +
              "</div>" +
              '<div style="text-align:center;">' + global.BP_UI_BUILDER.renderLiveComponentHtml(uComp, false) + "</div>" +
            "</div>";
        }
      } else if (n.thumbUrl || (n.file && /\.(svg|png|jpg|jpeg|webp|gif)(\?|$)/i.test(n.file))) {
        var rSrc = n.thumbUrl || (n.file.startsWith("/") || n.file.startsWith("http") ? n.file : ("/" + n.file));
        var iSrc = rSrc.startsWith("http") || rSrc.startsWith("data:") ? rSrc : ((apiBase || "") + rSrc);
        uiPreviewHtml =
          '<div style="background:#0b1120;border:1.5px solid #38bdf8;border-radius:8px;padding:8px;text-align:center;">' +
            '<img src="' + esc(iSrc) + '" alt="' + esc(n.title) + '" style="max-width:100%;max-height:110px;object-fit:contain;display:block;margin:0 auto;">' +
          "</div>";
      }

      var assetPickHtml = "";
      if (global.BP_UI_BUILDER && typeof global.BP_UI_BUILDER.getAssets === "function") {
        var allAs = global.BP_UI_BUILDER.getAssets();
        if (allAs && allAs.length) {
          assetPickHtml =
            '<div><label class="insp-label">🖼️ Bind Generated SVG / Visual Asset</label>' +
              '<select id="nodeAssetBind" class="insp-select">' +
                '<option value="">— Select asset (shown on node) —</option>' +
                allAs.map(function (a) {
                  return '<option value="' + esc(a.url) + '"' + (n.thumbUrl === a.url || n.file === a.relPath ? " selected" : "") + '>' + esc(a.name) + "</option>";
                }).join("") +
              "</select></div>";
        }
      }

      var apiRunHtml = "";
      var btnEditUi = document.getElementById("btnEditUiComp");
      if (btnEditUi && n.uiComponentId && global.BP_UI_BUILDER) {
        btnEditUi.onclick = function () { global.BP_UI_BUILDER.openModal(n.uiComponentId); };
      }

      if (n.apiId && global.BP_API_STUDIO) {
        apiRunHtml =
          '<div style="background:#0b1120;border:1.5px solid #22c55e;border-radius:8px;padding:8px;display:flex;flex-direction:column;gap:6px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;">' +
              '<strong style="font-size:11.5px;color:#86efac;">⚡ Live API Runner (' + esc(n.apiId) + ')</strong>' +
              '<button type="button" id="btnNodePingApi" class="bp-btn cyan" style="padding:2px 7px;font-size:10.5px;">🩺 Ping</button>' +
            "</div>" +
            '<textarea id="nodeApiPrompt" class="insp-textarea" style="min-height:46px;" placeholder="Enter prompt or JSON..."></textarea>' +
            '<button type="button" id="btnNodeRunApi" class="bp-btn green" style="justify-content:center;">▶ Run This API</button>' +
            '<pre id="nodeApiOut" style="display:none;margin:0;background:#070d19;border:1px solid #334155;border-radius:6px;padding:6px;font-size:11px;color:#86efac;max-height:140px;overflow:auto;white-space:pre-wrap;"></pre>' +
          "</div>";
      }

      box.innerHTML =
        '<div class="insp-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">' +
            '<h3 class="sec-title" style="margin:0;">🔷 Node CRUD (' + esc(n.id) + ')</h3>' +
            '<div style="display:flex;gap:4px;">' +
              '<button type="button" id="btnAddNodeComment" class="bp-btn purple" style="padding:3px 7px;font-size:11px;">💬 Comment</button>' +
              '<button type="button" id="btnDupNode" class="bp-btn cyan" style="padding:3px 7px;font-size:11px;">📄</button>' +
              '<button type="button" id="btnDelNode" class="bp-btn red" style="padding:3px 7px;font-size:11px;">🗑️</button>' +
            "</div>" +
          "</div>" +
          uiPreviewHtml +
          apiRunHtml +
          '<div><label class="insp-label">Node Name</label><input id="nodeTitle" class="insp-input" value="' + esc(n.title) + '"></div>' +
          '<div style="display:grid;grid-template-columns:1fr 62px;gap:6px;">' +
            '<div><label class="insp-label">Layer</label><select id="nodeLayer" class="insp-select">' + layerOpts + "</select></div>" +
            '<div><label class="insp-label">Color</label><input type="color" id="nodeColor" class="insp-input" style="height:31px;padding:2px;" value="' + esc(n.color || "#38bdf8") + '"></div>' +
          "</div>" +
          '<div><label class="insp-label">Linked File / Folder Path</label>' +
            '<div style="display:flex;gap:5px;">' +
              '<input id="nodeFile" class="insp-input" style="flex:1;" value="' + esc(n.file || "") + '">' +
              (n.file && /\.(md|mmd|txt|json|js|mjs|cjs|py|ts|tsx|jsx|html|css)$/i.test(n.file)
                ? '<button type="button" id="btnNodeReadDoc" class="bp-btn green" style="padding:3px 8px;font-size:11px;white-space:nowrap;">📖 Read</button>'
                : "") +
            "</div></div>" +
          assetPickHtml +
          '<div><label class="insp-label">Status</label><div class="insp-row">' +
            [["done", "🟢 Working"], ["partial", "🟡 Partial"], ["broken", "🔴 Broken"], ["planned", "⚪ Planned"]].map(function (pair) {
              return '<button type="button" class="status-chip' + (n.status === pair[0] ? (" active-" + pair[0]) : "") + '" data-st="' + pair[0] + '">' + pair[1] + "</button>";
            }).join("") +
          "</div></div>" +
          '<div><label class="insp-label">Summary / Description</label><textarea id="nodeSummary" class="insp-textarea" style="min-height:52px;">' + esc(n.summary || "") + "</textarea></div>" +
          '<div class="insp-row" style="align-items:center;">' +
            '<select id="wireTargetSel" class="insp-select" style="flex:1;">' + otherNodes + "</select>" +
            '<button type="button" id="btnConnectWire" class="bp-btn cyan" style="padding:5px 8px;">🔗 Connect</button>' +
          "</div>" +
          (wiresHtml ? ('<div><label class="insp-label">Connected Wires</label><div class="attach-list">' + wiresHtml + "</div></div>") : "") +
        "</div>";

      var btnEditUi = document.getElementById("btnEditUiComp");
      if (btnEditUi && n.uiComponentId && global.BP_UI_BUILDER) {
        btnEditUi.onclick = function () { global.BP_UI_BUILDER.openModal(n.uiComponentId); };
      }

      if (n.apiId && global.BP_API_STUDIO) {
        var btnNRun = document.getElementById("btnNodeRunApi");
        var btnNPing = document.getElementById("btnNodePingApi");
        var nOut = document.getElementById("nodeApiOut");
        var nPr = document.getElementById("nodeApiPrompt");
        if (btnNPing) {
          btnNPing.onclick = function () {
            nOut.style.display = "block"; nOut.style.color = "#bae6fd"; nOut.textContent = "🩺 Pinging...";
            global.BP_API_STUDIO.pingApiById(n.apiId).then(function (d) {
              nOut.style.color = d.ok ? "#86efac" : "#fca5a5";
              nOut.textContent = d.ok ? ("✅ " + d.detail + " (" + d.latencyMs + "ms)") : ("❌ " + (d.error || "Error"));
            });
          };
        }
        if (btnNRun) {
          btnNRun.onclick = function () {
            nOut.style.display = "block"; nOut.style.color = "#fef08a"; nOut.textContent = "⏳ Running...";
            global.BP_API_STUDIO.runApiById(n.apiId, nPr ? nPr.value : "").then(function (d) {
              nOut.style.color = d.ok ? "#86efac" : "#fca5a5";
              nOut.textContent = d.ok ? ("✅ HTTP " + d.status + " (" + d.latencyMs + "ms)\n" + (d.outputText || "")) : ("❌ " + (d.error || "Error"));
            });
          };
        }
      }

      var assetBindEl = document.getElementById("nodeAssetBind");
      if (assetBindEl) {
        assetBindEl.onchange = function (e) {
          n.thumbUrl = e.target.value || "";
          if (n.thumbUrl) n.file = n.thumbUrl.replace(/^\//, "");
          renderAll(); persistState(false);
          showToast("🖼️ Visual asset bound to node!");
        };
      }

      document.getElementById("nodeTitle").oninput = function (e) { n.title = e.target.value; renderCanvas(); refreshCompilerOutputs(); };
      document.getElementById("nodeLayer").onchange = function (e) { n.layer = e.target.value; renderAll(); persistState(false); };
      document.getElementById("nodeColor").oninput = function (e) { n.color = e.target.value; renderCanvas(); persistState(false); };
      document.getElementById("nodeFile").oninput = function (e) { n.file = e.target.value; renderCanvas(); refreshCompilerOutputs(); };
      var btnReadDoc = document.getElementById("btnNodeReadDoc");
      if (btnReadDoc && global.BP_DOC_READER) {
        btnReadDoc.onclick = function () { global.BP_DOC_READER.openDoc(n.file); };
      }
      document.getElementById("nodeSummary").oninput = function (e) { n.summary = e.target.value; renderCanvas(); };
      box.querySelectorAll("[data-st]").forEach(function (b) {
        b.onclick = function () { n.status = b.getAttribute("data-st"); renderAll(); persistState(false); };
      });
      box.querySelectorAll("[data-del-wire]").forEach(function (b) {
        b.onclick = function () { state.edges.splice(Number(b.getAttribute("data-del-wire")), 1); renderAll(); persistState(false); };
      });
      document.getElementById("btnConnectWire").onclick = function () {
        var tid = document.getElementById("wireTargetSel").value;
        if (tid && !state.edges.some(function (e) { return e.from === n.id && e.to === tid; })) {
          state.edges.push({ from: n.id, to: tid, color: n.color || "#38BDF8" });
          renderWires(); refreshCompilerOutputs(); persistState(false);
          showToast("🔗 Wire connected: " + n.id + " → " + tid);
        }
      };
      document.getElementById("btnDupNode").onclick = function () {
        var newId = "NODE_" + Date.now().toString().slice(-4);
        state.nodes.push(Object.assign({}, n, { id: newId, title: n.title + " (Copy)", x: n.x + 36, y: n.y + 36 }));
        selectedType = "node"; selectedId = newId;
        renderAll(); persistState(false);
      };
      document.getElementById("btnDelNode").onclick = function () {
        state.nodes = state.nodes.filter(function (x) { return x.id !== n.id; });
        state.edges = state.edges.filter(function (e) { return e.from !== n.id && e.to !== n.id; });
        selectedType = null; selectedId = null;
        renderAll(); persistState(false);
      };
      document.getElementById("btnAddNodeComment").onclick = function () {
        var rid = "REG_" + Date.now().toString().slice(-4);
        state.regions.push({
          id: rid, title: n.title + " — New Addition", priority: "P0", order: state.regions.length + 1, included: true, mode: "additive",
          x: Math.max(10, n.x - 16), y: Math.max(10, n.y - 18), w: 256, h: 158,
          targetNodeIds: [n.id], comment: "Add the following feature without breaking working code: ", attachments: []
        });
        selectedType = "region"; selectedId = rid;
        renderAll(); persistState(false);
      };
      return;
    }

    box.innerHTML = '<div class="insp-card">Click a node or use <strong>✏️ Draw Region</strong> above to create a new task box!</div>';
  }

  function renderPriorityCrudModal() {
    var body = document.getElementById("priorityCrudBody");
    if (!body) return;
    var list = getPriorityLevels();
    body.innerHTML =
      '<div class="tree-card" style="margin-bottom:10px;">' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
          '<input id="newPrioId" class="insp-input" style="width:90px;" placeholder="e.g. P4">' +
          '<input id="newPrioLbl" class="insp-input" style="flex:1;" placeholder="e.g. 🧪 P4 TEST">' +
          '<input id="newPrioCol" type="color" class="insp-input" style="width:52px;height:32px;padding:2px;" value="#22c55e">' +
          '<button type="button" id="btnAddPrioTier" class="bp-btn green">+ Add</button>' +
        "</div>" +
      "</div>" +
      '<div class="queue-list">' +
      list.map(function (p, i) {
        return '<div class="attach-item" style="justify-content:space-between;padding:8px 10px;">' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<span class="q-badge" style="background:' + esc(p.color) + ';color:#0f172a;">' + esc(p.id) + "</span>" +
            '<strong>' + esc(p.label) + "</strong>" +
          "</div>" +
          '<div style="display:flex;gap:4px;">' +
            '<button type="button" class="bp-btn" data-p-up="' + i + '" style="padding:2px 7px;">▲</button>' +
            '<button type="button" class="bp-btn" data-p-dn="' + i + '" style="padding:2px 7px;">▼</button>' +
            '<button type="button" class="bp-btn red" data-p-del="' + i + '" style="padding:2px 7px;">🗑️</button>' +
          "</div>" +
        "</div>";
      }).join("") +
      "</div>";

    document.getElementById("btnAddPrioTier").onclick = function () {
      var id = String(document.getElementById("newPrioId").value || "").trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
      var lbl = String(document.getElementById("newPrioLbl").value || "").trim();
      var col = document.getElementById("newPrioCol").value || "#38bdf8";
      if (!id) { showToast("⚠️ Enter a priority ID (e.g. P4)"); return; }
      list.push({ id: id, label: lbl || id, color: col });
      renderPriorityCrudModal(); renderAll(); persistState(false);
    };
    body.querySelectorAll("[data-p-up]").forEach(function (b) {
      b.onclick = function () {
        var idx = Number(b.getAttribute("data-p-up"));
        if (idx > 0) { var t = list[idx - 1]; list[idx - 1] = list[idx]; list[idx] = t; renderPriorityCrudModal(); renderAll(); persistState(false); }
      };
    });
    body.querySelectorAll("[data-p-dn]").forEach(function (b) {
      b.onclick = function () {
        var idx = Number(b.getAttribute("data-p-dn"));
        if (idx < list.length - 1) { var t = list[idx + 1]; list[idx + 1] = list[idx]; list[idx] = t; renderPriorityCrudModal(); renderAll(); persistState(false); }
      };
    });
    body.querySelectorAll("[data-p-del]").forEach(function (b) {
      b.onclick = function () {
        if (list.length <= 1) return;
        list.splice(Number(b.getAttribute("data-p-del")), 1);
        renderPriorityCrudModal(); renderAll(); persistState(false);
      };
    });
  }

  var folderExplorer = (typeof global.createBlueprintFolderExplorer === "function")
    ? global.createBlueprintFolderExplorer({
        getLiveTree: function () { return liveTree; },
        getApiBase: function () { return apiBase; },
        getState: function () { return state; },
        selectNode: function (id) { selectedType = "node"; selectedId = id; },
        renderAll: renderAll,
        persistState: persistState,
        showToast: showToast,
        esc: esc
      })
    : { loadFsNotes: function () { return Promise.resolve({}); }, renderFolderExplorer: function () {} };

  function loadFsNotes() { return folderExplorer.loadFsNotes(); }
  function renderFolderExplorer() { return folderExplorer.renderFolderExplorer(); }

  function renderAll() {
    applyWorldTransform();
    renderSidebar();
    renderCanvas();
    renderInspector();
    refreshCompilerOutputs();
  }

  function bindEvents() {
    var wrap = document.getElementById("bpCanvasWrap");
    var draft = document.getElementById("bpDraftRect");

    var activePointers = {};
    var pinchStartDist = 0, pinchStartZoom = 0.9;

    wrap.addEventListener("pointerdown", function (ev) {
      if (ev.target.closest(".bp-canvas-hud") || ev.target.closest(".bp-tree-overlay") || ev.target.closest(".st-canvas-topbar") || ev.target.closest(".gh-ctx-menu")) return;
      if (ev.pointerType === "touch" && !drawRegionMode) return;
      activePointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var pKeys = Object.keys(activePointers);

      // 2-finger pinch-to-zoom on Xiaomi 11T / Redmi Pad 2
      if (pKeys.length === 2) {
        var p1 = activePointers[pKeys[0]], p2 = activePointers[pKeys[1]];
        pinchStartDist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        pinchStartZoom = zoom;
        return;
      }

      var rect = wrap.getBoundingClientRect();

      if (drawRegionMode) {
        var sx = (ev.clientX - rect.left - panX) / zoom;
        var sy = (ev.clientY - rect.top - panY) / zoom;
        draft.style.display = "block";
        draft.style.left = sx + "px"; draft.style.top = sy + "px";
        draft.style.width = "10px"; draft.style.height = "10px";

        function onDragRegion(mv) {
          var cx = (mv.clientX - rect.left - panX) / zoom;
          var cy = (mv.clientY - rect.top - panY) / zoom;
          draft.style.left = Math.min(sx, cx) + "px";
          draft.style.top = Math.min(sy, cy) + "px";
          draft.style.width = Math.max(60, Math.abs(cx - sx)) + "px";
          draft.style.height = Math.max(50, Math.abs(cy - sy)) + "px";
        }
        function onEndRegion(up) {
          window.removeEventListener("pointermove", onDragRegion);
          window.removeEventListener("pointerup", onEndRegion);
          window.removeEventListener("pointercancel", onEndRegion);
          delete activePointers[up.pointerId];
          draft.style.display = "none";
          var cx = (up.clientX - rect.left - panX) / zoom;
          var cy = (up.clientY - rect.top - panY) / zoom;
          var rx = Math.round(Math.min(sx, cx)), ry = Math.round(Math.min(sy, cy));
          var rw = Math.round(Math.max(140, Math.abs(cx - sx))), rh = Math.round(Math.max(100, Math.abs(cy - sy)));
          var inside = state.nodes.filter(function (n) {
            return n.x < rx + rw && (n.x + 224) > rx && n.y < ry + rh && (n.y + 120) > ry;
          }).map(function (n) { return n.id; });
          var rid = "REG_" + Date.now().toString().slice(-4);
          state.regions.push({
            id: rid, title: inside.length ? ("Region: " + inside.join(" + ")) : "New Task Comment",
            priority: "P0", order: state.regions.length + 1, included: true, mode: "additive",
            x: rx, y: ry, w: rw, h: rh, targetNodeIds: inside, comment: "", attachments: []
          });
          drawRegionMode = false;
          document.getElementById("btnDrawRegion").classList.remove("active");
          wrap.classList.remove("draw-region-mode");
          selectedType = "region"; selectedId = rid;
          renderAll(); persistState(false);
          showToast("💬 Region comment box added!");
        }
        window.addEventListener("pointermove", onDragRegion);
        window.addEventListener("pointerup", onEndRegion);
        window.addEventListener("pointercancel", onEndRegion);
        return;
      }

      // Shift + Left-Drag on empty canvas = Marquee Multi-Select Box
      if (ev.button === 0 && ev.shiftKey && !drawRegionMode) {
        var mRect = wrap.getBoundingClientRect();
        var mDraft = document.getElementById("bpDraftRect");
        var msx = (ev.clientX - mRect.left - panX) / zoom;
        var msy = (ev.clientY - mRect.top - panY) / zoom;
        mDraft.style.display = "block";
        mDraft.style.left = msx + "px"; mDraft.style.top = msy + "px";
        mDraft.style.width = "4px"; mDraft.style.height = "4px";
        function onMarqueeMove(mv) {
          var mcx = (mv.clientX - mRect.left - panX) / zoom;
          var mcy = (mv.clientY - mRect.top - panY) / zoom;
          mDraft.style.left = Math.min(msx, mcx) + "px";
          mDraft.style.top = Math.min(msy, mcy) + "px";
          mDraft.style.width = Math.abs(mcx - msx) + "px";
          mDraft.style.height = Math.abs(mcy - msy) + "px";
        }
        function onMarqueeEnd(up) {
          window.removeEventListener("pointermove", onMarqueeMove);
          window.removeEventListener("pointerup", onMarqueeEnd);
          window.removeEventListener("pointercancel", onMarqueeEnd);
          delete activePointers[up.pointerId];
          mDraft.style.display = "none";
          var mcx = (up.clientX - mRect.left - panX) / zoom;
          var mcy = (up.clientY - mRect.top - panY) / zoom;
          var rx = Math.min(msx, mcx), ry = Math.min(msy, mcy);
          var rw = Math.abs(mcx - msx), rh = Math.abs(mcy - msy);
          var picked = state.nodes.filter(function (n) {
            return !hiddenLayers[n.layer] && n.x < rx + rw && (n.x + 224) > rx && n.y < ry + rh && (n.y + 120) > ry;
          }).map(function (n) { return n.id; });
          selectedNodeIds = new Set(picked);
          selectedType = picked.length ? "node" : null;
          selectedId = picked.length ? picked[picked.length - 1] : null;
          syncSelectionPillAndClasses();
          renderInspector();
          if (picked.length) showToast("Selected " + picked.length + " node(s)");
        }
        window.addEventListener("pointermove", onMarqueeMove);
        window.addEventListener("pointerup", onMarqueeEnd);
        window.addEventListener("pointercancel", onMarqueeEnd);
        return;
      }

      // Only pan with left or middle mouse button (never right-click!)
      if (ev.button === 2) return;

      var px0 = ev.clientX, py0 = ev.clientY, ox = panX, oy = panY, panned = false;
      function onPan(mv) {
        if (activePointers[mv.pointerId]) activePointers[mv.pointerId] = { x: mv.clientX, y: mv.clientY };
        var keys = Object.keys(activePointers);
        if (keys.length === 2 && pinchStartDist > 0) {
          var a = activePointers[keys[0]], b = activePointers[keys[1]];
          var dist = Math.hypot(b.x - a.x, b.y - a.y);
          zoom = Math.max(0.32, Math.min(1.6, pinchStartZoom * (dist / pinchStartDist)));
          applyWorldTransform();
          panned = true;
          return;
        }
        if (Math.hypot(mv.clientX - px0, mv.clientY - py0) > 4) panned = true;
        panX = ox + (mv.clientX - px0);
        panY = oy + (mv.clientY - py0);
        applyWorldTransform();
      }
      function onPanEnd(up) {
        delete activePointers[up.pointerId];
        if (Object.keys(activePointers).length < 2) pinchStartDist = 0;
        if (Object.keys(activePointers).length === 0) {
          window.removeEventListener("pointermove", onPan);
          window.removeEventListener("pointerup", onPanEnd);
          window.removeEventListener("pointercancel", onPanEnd);
          if (!panned && up.button === 0) {
            clearSelection();
          }
        }
      }
      window.addEventListener("pointermove", onPan);
      window.addEventListener("pointerup", onPanEnd);
      window.addEventListener("pointercancel", onPanEnd);
    });

    document.querySelectorAll("[data-mob-tab]").forEach(function (btn) {
      btn.onclick = function () { setMobileTab(btn.getAttribute("data-mob-tab")); };
    });

    document.getElementById("selTemplate").onchange = function (e) {
      if (!e.target.value) return;
      state = makeStateFromTemplate(e.target.value);
      selectedType = state.nodes.length ? "node" : null;
      selectedId = state.nodes.length ? state.nodes[0].id : null;
      e.target.value = "";
      renderAll(); fitAllNodes(); persistState(false);
      showToast("📐 Template loaded!");
    };

    document.getElementById("selMermaidDir").onchange = function (e) {
      state.mermaidDirection = e.target.value === "TD" ? "TD" : "LR";
      refreshCompilerOutputs(); persistState(false);
    };

    document.getElementById("btnImportMermaid").onclick = function () {
      document.getElementById("mermaidImportOverlay").classList.add("open");
    };
    document.getElementById("btnCloseImport").onclick = function () {
      document.getElementById("mermaidImportOverlay").classList.remove("open");
    };

    function runMermaidImport(replaceAll) {
      var raw = document.getElementById("mermaidImportInput").value;
      var parsed = global.BP_MERMAID.parseMermaid(raw);
      if (!parsed.nodes.length) { showToast("⚠️ No valid Mermaid flowchart code found!"); return; }
      state.mermaidDirection = parsed.direction;
      document.getElementById("selMermaidDir").value = parsed.direction;
      if (replaceAll) {
        state.nodes = parsed.nodes;
        state.edges = parsed.edges;
        state.regions = [];
      } else {
        var existingIds = {};
        state.nodes.forEach(function (n) { existingIds[n.id] = true; });
        parsed.nodes.forEach(function (n) {
          if (!existingIds[n.id]) { state.nodes.push(n); existingIds[n.id] = true; }
        });
        parsed.edges.forEach(function (e) {
          if (!state.edges.some(function (x) { return x.from === e.from && x.to === e.to; })) state.edges.push(e);
        });
      }
      document.getElementById("mermaidImportOverlay").classList.remove("open");
      selectedType = "node"; selectedId = state.nodes[0].id;
      renderAll(); fitAllNodes(); persistState(false);
      showToast("📥 Mermaid imported: " + parsed.nodes.length + " Nodes, " + parsed.edges.length + " Wires!");
    }
    document.getElementById("btnRunImportReplace").onclick = function () { runMermaidImport(true); };
    document.getElementById("btnRunImportMerge").onclick = function () { runMermaidImport(false); };

    document.getElementById("btnDrawRegion").onclick = function () {
      drawRegionMode = !drawRegionMode;
      this.classList.toggle("active", drawRegionMode);
      wrap.classList.toggle("draw-region-mode", drawRegionMode);
    };

    document.getElementById("btnAddNode").onclick = function () {
      var id = "NODE_" + Date.now().toString().slice(-3);
      state.nodes.push({
        id: id, title: "NEW COMPONENT", layer: "middleware", status: "planned",
        color: "#EC4899", x: 420, y: 200, file: "src/new_module.js", summary: "Newly added component."
      });
      selectedType = "node"; selectedId = id;
      renderAll(); persistState(false);
      showToast("➕ New node added!");
    };

    document.getElementById("btnPriorityCrud").onclick = function () {
      renderPriorityCrudModal();
      document.getElementById("priorityCrudOverlay").classList.add("open");
    };
    document.getElementById("btnClosePrioCrud").onclick = function () {
      document.getElementById("priorityCrudOverlay").classList.remove("open");
    };

    document.getElementById("btnToggleTree").onclick = function () {
      var ov = document.getElementById("bpTreeOverlay");
      ov.classList.toggle("open");
      if (ov.classList.contains("open")) {
        loadFsNotes().then(renderFolderExplorer);
      }
    };
    document.getElementById("btnCloseTree").onclick = function () {
      document.getElementById("bpTreeOverlay").classList.remove("open");
    };

    document.getElementById("btnCompile").onclick = function () { persistState(true); };
    document.getElementById("btnCloseCompileModal").onclick = function () {
      document.getElementById("compileResultOverlay").classList.remove("open");
    };
    document.getElementById("btnCopyQuickCmd").onclick = function () { copyTextSafe(document.getElementById("quickAiCmdInput").value, "📋 Quick command copied!"); };
    document.getElementById("btnModalCopyFull").onclick = function () { copyTextSafe(document.getElementById("modalCompiledMd").value, "📋 Full task package copied!"); };
    document.getElementById("btnModalCopyMermaid").onclick = function () { copyTextSafe(document.getElementById("modalMermaidCode").value, "📋 Mermaid diagram copied!"); };
    document.getElementById("btnCopyMermaid").onclick = function () { copyTextSafe(document.getElementById("mermaidOutput").value, "📋 Mermaid diagram copied!"); };
    document.getElementById("btnCopyCompiled").onclick = function () { copyTextSafe(document.getElementById("compiledOutput").value, "🤖 AI task package copied!"); };
    document.getElementById("btnDownloadMd").onclick = function () {
      var blob = new Blob([document.getElementById("modalCompiledMd").value], { type: "text/markdown;charset=utf-8" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "compiled_blueprint.md"; a.click();
      showToast("💾 compiled_blueprint.md downloaded!");
    };

    function zoomAtPoint(nextZoom, clientX, clientY, animate) {
      var wrapEl = document.getElementById("bpCanvasWrap");
      var rect = wrapEl ? wrapEl.getBoundingClientRect() : { left: 0, top: 0, width: 800, height: 600 };
      var cx = (typeof clientX === "number" ? clientX : (rect.left + rect.width / 2)) - rect.left;
      var cy = (typeof clientY === "number" ? clientY : (rect.top + rect.height / 2)) - rect.top;
      var clamped = Math.max(0.15, Math.min(2.5, nextZoom));
      var ratio = clamped / (zoom || 1);
      panX = cx - (cx - panX) * ratio;
      panY = cy - (cy - panY) * ratio;
      zoom = clamped;
      applyWorldTransform(Boolean(animate));
    }

    var canvasElForWheel = document.getElementById("bpCanvasWrap");
    if (canvasElForWheel) {
      canvasElForWheel.addEventListener("wheel", function (ev) {
        if (ev.target.closest(".bp-tree-overlay") || ev.target.closest(".gh-ctx-menu")) return;
        ev.preventDefault();
        var factor = ev.deltaY < 0 ? 1.12 : 0.89;
        zoomAtPoint(zoom * factor, ev.clientX, ev.clientY);
      }, { passive: false });

      // M2 (CANVAS-TOUCH): 1-finger pan/node-drag/group-drag/marquee, 2-finger pinch-zoom, and 450ms long-press
      var touchMode = null; // "pan" | "node" | "pinch" | "marquee"
      var touchStartX = 0, touchStartY = 0;
      var touchOriginPanX = 0, touchOriginPanY = 0;
      var touchDragNode = null, touchNodeOrigX = 0, touchNodeOrigY = 0, touchNodeMoved = false;
      var touchGroupOrig = []; // [{ node, x, y, el }]
      var touchMarqueeStartX = 0, touchMarqueeStartY = 0;
      var pinchStartDist = 0, pinchStartZoom = 1;
      var pinchStartMidX = 0, pinchStartMidY = 0;
      var pinchStartPanX = 0, pinchStartPanY = 0;
      var touchLongPressTimer = null;

      function clearTouchLongPress() {
        if (touchLongPressTimer) {
          clearTimeout(touchLongPressTimer);
          touchLongPressTimer = null;
        }
      }

      canvasElForWheel.addEventListener("touchstart", function (ev) {
        if (ev.target.closest(".bp-tree-overlay, .gh-ctx-menu, .bp-zoom-controls, .bp-canvas-hud, .st-canvas-topbar, .st-area-panel, .st-multi-bar, .st-live-flow-bar, button, input, select, textarea, a")) return;
        clearTouchLongPress();

        if (ev.touches.length === 2) {
          ev.preventDefault();
          touchMode = "pinch";
          var rect = canvasElForWheel.getBoundingClientRect();
          var dx = ev.touches[0].clientX - ev.touches[1].clientX;
          var dy = ev.touches[0].clientY - ev.touches[1].clientY;
          pinchStartDist = Math.hypot(dx, dy) || 1;
          pinchStartZoom = zoom || 1;
          pinchStartMidX = (ev.touches[0].clientX + ev.touches[1].clientX) / 2 - rect.left;
          pinchStartMidY = (ev.touches[0].clientY + ev.touches[1].clientY) / 2 - rect.top;
          pinchStartPanX = panX;
          pinchStartPanY = panY;
          return;
        }

        if (ev.touches.length === 1) {
          var t = ev.touches[0];
          touchStartX = t.clientX;
          touchStartY = t.clientY;
          var targetEl = ev.target;
          var nodeEl = targetEl && targetEl.closest ? targetEl.closest(".bp-node") : null;

          // Long-press (~450ms) triggers synthetic contextmenu for mobile touchscreens
          touchLongPressTimer = setTimeout(function () {
            touchLongPressTimer = null;
            touchMode = null;
            if (targetEl && typeof MouseEvent === "function") {
              targetEl.dispatchEvent(new MouseEvent("contextmenu", {
                bubbles: true,
                cancelable: true,
                clientX: touchStartX,
                clientY: touchStartY
              }));
            }
          }, 450);

          if (nodeEl) {
            var nid = nodeEl.getAttribute("data-node-id") || nodeEl.getAttribute("data-id");
            var found = (state.nodes || []).find(function (n) { return n.id === nid; });
            if (found) {
              touchMode = "node";
              touchDragNode = found;
              touchNodeOrigX = found.x || 0;
              touchNodeOrigY = found.y || 0;
              touchNodeMoved = false;
              touchGroupOrig = [];
              if (selectedNodeIds.has(found.id) && selectedNodeIds.size > 1) {
                selectedNodeIds.forEach(function (sid) {
                  var sn = (state.nodes || []).find(function (x) { return x.id === sid; });
                  if (sn) {
                    touchGroupOrig.push({
                      node: sn,
                      x: sn.x || 0,
                      y: sn.y || 0,
                      el: document.querySelector('.bp-node[data-node-id="' + sn.id + '"]')
                    });
                  }
                });
              }
              return;
            }
          }

          if (multiSelectMode) {
            ev.preventDefault();
            clearTouchLongPress();
            var mRect = canvasElForWheel.getBoundingClientRect();
            touchMode = "marquee";
            touchMarqueeStartX = (t.clientX - mRect.left - panX) / (zoom || 1);
            touchMarqueeStartY = (t.clientY - mRect.top - panY) / (zoom || 1);
            var draftEl = document.getElementById("bpDraftRect");
            if (draftEl) {
              draftEl.style.display = "block";
              draftEl.style.left = touchMarqueeStartX + "px";
              draftEl.style.top = touchMarqueeStartY + "px";
              draftEl.style.width = "4px";
              draftEl.style.height = "4px";
            }
            return;
          }

          touchMode = "pan";
          touchOriginPanX = panX;
          touchOriginPanY = panY;
        }
      }, { passive: false });

      canvasElForWheel.addEventListener("touchmove", function (ev) {
        if (!touchMode) return;
        if (touchMode === "pinch" && ev.touches.length === 2) {
          ev.preventDefault();
          clearTouchLongPress();
          var rect = canvasElForWheel.getBoundingClientRect();
          var dx = ev.touches[0].clientX - ev.touches[1].clientX;
          var dy = ev.touches[0].clientY - ev.touches[1].clientY;
          var dist = Math.hypot(dx, dy) || 1;
          var nextZoom = Math.max(0.15, Math.min(2.5, pinchStartZoom * (dist / pinchStartDist)));
          var ratio = nextZoom / pinchStartZoom;
          var curMidX = (ev.touches[0].clientX + ev.touches[1].clientX) / 2 - rect.left;
          var curMidY = (ev.touches[0].clientY + ev.touches[1].clientY) / 2 - rect.top;
          zoom = nextZoom;
          panX = curMidX - (pinchStartMidX - pinchStartPanX) * ratio;
          panY = curMidY - (pinchStartMidY - pinchStartPanY) * ratio;
          applyWorldTransform();
          return;
        }

        if (ev.touches.length === 1) {
          var t = ev.touches[0];
          var mdx = t.clientX - touchStartX;
          var mdy = t.clientY - touchStartY;
          if (Math.hypot(mdx, mdy) > 10) clearTouchLongPress();

          if (touchMode === "marquee") {
            ev.preventDefault();
            var mRect = canvasElForWheel.getBoundingClientRect();
            var cx = (t.clientX - mRect.left - panX) / (zoom || 1);
            var cy = (t.clientY - mRect.top - panY) / (zoom || 1);
            var draftEl = document.getElementById("bpDraftRect");
            if (draftEl) {
              draftEl.style.left = Math.min(touchMarqueeStartX, cx) + "px";
              draftEl.style.top = Math.min(touchMarqueeStartY, cy) + "px";
              draftEl.style.width = Math.max(4, Math.abs(cx - touchMarqueeStartX)) + "px";
              draftEl.style.height = Math.max(4, Math.abs(cy - touchMarqueeStartY)) + "px";
            }
          } else if (touchMode === "pan" && Math.hypot(mdx, mdy) > 4) {
            ev.preventDefault();
            panX = Math.round(touchOriginPanX + mdx);
            panY = Math.round(touchOriginPanY + mdy);
            applyWorldTransform();
          } else if (touchMode === "node" && touchDragNode && Math.hypot(mdx, mdy) > 6) {
            ev.preventDefault();
            touchNodeMoved = true;
            var dWorldX = mdx / (zoom || 1);
            var dWorldY = mdy / (zoom || 1);
            if (touchGroupOrig.length > 1) {
              touchGroupOrig.forEach(function (g) {
                g.node.x = Math.round(g.x + dWorldX);
                g.node.y = Math.round(g.y + dWorldY);
                if (g.el) {
                  g.el.style.left = g.node.x + "px";
                  g.el.style.top = g.node.y + "px";
                }
              });
            } else {
              touchDragNode.x = Math.round(touchNodeOrigX + dWorldX);
              touchDragNode.y = Math.round(touchNodeOrigY + dWorldY);
              var nEl = document.querySelector('.bp-node[data-node-id="' + touchDragNode.id + '"]');
              if (nEl) {
                nEl.style.left = touchDragNode.x + "px";
                nEl.style.top = touchDragNode.y + "px";
              }
            }
            renderWires();
          }
        }
      }, { passive: false });

      canvasElForWheel.addEventListener("touchend", function () {
        clearTouchLongPress();
        if (touchMode === "marquee") {
          var draftEl = document.getElementById("bpDraftRect");
          if (draftEl) {
            var rx = parseFloat(draftEl.style.left) || 0;
            var ry = parseFloat(draftEl.style.top) || 0;
            var rw = parseFloat(draftEl.style.width) || 0;
            var rh = parseFloat(draftEl.style.height) || 0;
            draftEl.style.display = "none";
            if (rw > 12 || rh > 12) {
              var picked = (state.nodes || []).filter(function (n) {
                return !hiddenLayers[n.layer] && n.x < rx + rw && (n.x + 224) > rx && n.y < ry + rh && (n.y + 120) > ry;
              });
              picked.forEach(function (n) { selectedNodeIds.add(n.id); });
              if (picked.length) {
                selectedType = "node";
                selectedId = picked[picked.length - 1].id;
                syncSelectionPillAndClasses();
                renderInspector();
                showToast("☑️ Selected " + selectedNodeIds.size + " node(s)");
              }
            }
          }
        } else if (touchMode === "node" && touchDragNode) {
          if (touchNodeMoved) {
            persistState(false);
          } else if (canvasConnectMode && selectedId && selectedId !== touchDragNode.id) {
            toggleCanvasEdgeBetween(selectedId, touchDragNode.id);
            canvasConnectMode = false;
            syncMultiSelectBar();
          } else if (multiSelectMode) {
            toggleNodeInSelection(touchDragNode.id);
            renderInspector();
          } else {
            setSingleNodeSelection(touchDragNode.id);
            renderInspector();
          }
        }
        touchMode = null;
        touchDragNode = null;
        touchGroupOrig = [];
        touchNodeMoved = false;
      });

      canvasElForWheel.addEventListener("touchcancel", function () {
        clearTouchLongPress();
        touchMode = null;
        touchDragNode = null;
        touchNodeMoved = false;
      });
    }

    var btnMulti = document.getElementById("stBtnMultiSelect");
    if (btnMulti) {
      btnMulti.onclick = function () {
        multiSelectMode = !multiSelectMode;
        syncMultiSelectBar();
        showToast(multiSelectMode ? "☑️ Multi-Select ON: Tap nodes or drag a box to select multiple" : "Multi-Select OFF");
      };
    }
    var btnMEdit = document.getElementById("stMultiEdit");
    if (btnMEdit) {
      btnMEdit.onclick = function () {
        if (!selectedId) return;
        setMobileTab("inspector");
        renderInspector();
        setTimeout(function () {
          var inp = document.getElementById("inTitle");
          if (inp) inp.focus();
        }, 60);
      };
    }
    var btnMConn = document.getElementById("stMultiConnect");
    if (btnMConn) {
      btnMConn.onclick = function () {
        if (!selectedId) { showToast("Select a source node first."); return; }
        canvasConnectMode = !canvasConnectMode;
        syncMultiSelectBar();
        if (canvasConnectMode) showToast("Tap a target node to connect or disconnect wire from " + selectedId);
      };
    }
    var btnMDup = document.getElementById("stMultiDup");
    if (btnMDup) btnMDup.onclick = duplicateSelectedNodes;
    var btnMStat = document.getElementById("stMultiStatus");
    if (btnMStat) btnMStat.onclick = cycleSelectedNodesStatus;
    var btnMDel = document.getElementById("stMultiDel");
    if (btnMDel) btnMDel.onclick = deleteSelectedNodes;
    var btnMClear = document.getElementById("stMultiClear");
    if (btnMClear) {
      btnMClear.onclick = function () {
        multiSelectMode = false;
        canvasConnectMode = false;
        clearSelection();
        syncMultiSelectBar();
      };
    }

    document.getElementById("bpSidebarSearch").addEventListener("input", function (e) { renderSidebarSearch(e.target.value); });
    document.getElementById("btnZoomIn").onclick = function () { zoomAtPoint(zoom * 1.25, null, null, true); };
    document.getElementById("btnZoomOut").onclick = function () { zoomAtPoint(zoom / 1.25, null, null, true); };
    document.getElementById("btnFitAll").onclick = function () { fitAllNodes(true); };
    document.getElementById("btnResetView").onclick = function () {
      var wrap = document.getElementById("bpCanvasWrap");
      var rect = wrap ? wrap.getBoundingClientRect() : { width: 800, height: 600 };
      if (rect.width <= 768) {
        fitAllNodes(true);
      } else {
        zoom = 0.9;
        panX = 32;
        panY = 80;
        applyWorldTransform(true);
      }
    };
  }

  function boot() {
    bindEvents();
    try {
      var localRaw = localStorage.getItem(STORAGE_KEY);
      if (localRaw) {
        var parsed = JSON.parse(localRaw);
        if (parsed && Array.isArray(parsed.nodes) && parsed.nodes.length) state = parsed;
      }
    } catch (e) {}

    var uiFetch = (global.BP_UI_BUILDER && typeof global.BP_UI_BUILDER.fetchAll === "function")
      ? global.BP_UI_BUILDER.fetchAll().catch(function () { return []; })
      : Promise.resolve([]);

    Promise.all([
      fetch((apiBase || "") + "/api/blueprint").then(function (r) { return r.json(); }).catch(function () { return null; }),
      uiFetch
    ]).then(function (pair) {
      var d = pair[0];
      if (d && d.ok) {
        if (d.projectName) {
          state.projectName = d.projectName;
          var h1Span = document.querySelector("#bpBrandTitle span");
          if (h1Span) {
            h1Span.textContent = (d.projectName === "Greepless")
              ? "Greepless"
              : ("Greepless — " + d.projectName);
          }
        }
        if (d.compiledRelPath) compiledRelPath = d.compiledRelPath;
        if (Array.isArray(d.tree)) liveTree = d.tree;
        if (d.state && Array.isArray(d.state.nodes) && d.state.nodes.length) state = d.state;
      }
      var dirSel = document.getElementById("selMermaidDir");
      if (dirSel) dirSel.value = state.mermaidDirection || "LR";
      if (global.BP_DOC_READER && typeof global.BP_DOC_READER.init === "function") {
        global.BP_DOC_READER.init({ apiBase: apiBase });
      }
      renderAll();
      snapshotStateForHistory();
      fitAllNodes();
      refreshDriftBadge();
      var scanBtn = document.getElementById("stBtnScanCode");
      if (scanBtn && !scanBtn.dataset.boundScan) {
        scanBtn.dataset.boundScan = "1";
        scanBtn.addEventListener("click", scanCodebaseIntoCanvas);
      }
      bindOpenProjectBar();
      bindCanvasKeyboardCrud();
    }).catch(function () {
      renderAll();
      snapshotStateForHistory();
      fitAllNodes();
      bindOpenProjectBar();
      bindCanvasKeyboardCrud();
    });
  }

  function bindCanvasKeyboardCrud() {
    if (global.__bpKeyboardCrudBound) return;
    global.__bpKeyboardCrudBound = true;
    document.addEventListener("keydown", function (e) {
      var tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (document.activeElement && document.activeElement.isContentEditable)) return;
      if (document.body.classList.contains("hub-open")) return;
      if (global.ObsidianFreeplan && global.ObsidianFreeplan.isActive && global.ObsidianFreeplan.isActive()) return;
      if (document.querySelector(".bp-tree-overlay.open")) return;

      var k = (e.key || "").toLowerCase();

      // Ctrl+A: Select all visible nodes
      if ((e.ctrlKey || e.metaKey) && k === "a") {
        e.preventDefault();
        var vis = (state.nodes || []).filter(function (n) { return !hiddenLayers[n.layer]; }).map(function (n) { return n.id; });
        selectedNodeIds = new Set(vis);
        selectedType = vis.length ? "node" : null;
        selectedId = vis.length ? vis[vis.length - 1] : null;
        syncSelectionPillAndClasses();
        renderInspector();
        showToast("Selected all " + vis.length + " visible nodes");
        return;
      }

      // Ctrl+D or D: Duplicate selected node(s)
      if (((e.ctrlKey || e.metaKey) && k === "d") || (!e.ctrlKey && !e.metaKey && !e.altKey && k === "d")) {
        if (getActiveSelectedNodeIds().length) {
          e.preventDefault();
          duplicateSelectedNodes();
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // N: Create new node
      if (k === "n") {
        e.preventDefault();
        createQuickNode();
        return;
      }

      // Delete / Backspace: Delete selected node(s)
      if (e.key === "Delete" || e.key === "Backspace") {
        if (getActiveSelectedNodeIds().length) {
          e.preventDefault();
          deleteSelectedNodes();
        }
        return;
      }

      // F2 or Enter: Edit selected node title
      if (e.key === "F2" || e.key === "Enter") {
        if (selectedType === "node" && selectedId) {
          e.preventDefault();
          var titleInp = document.getElementById("nodeTitle");
          if (titleInp) { titleInp.focus(); titleInp.select(); }
        }
        return;
      }

      // W: Cycle Working/Partial/Broken/Planned status on selected node(s)
      if (k === "w") {
        if (getActiveSelectedNodeIds().length) {
          e.preventDefault();
          cycleSelectedNodesStatus();
        }
        return;
      }

      // Tab / Arrows: Navigate nodes (Shift+Arrow extends multi-selection!)
      if (e.key === "Tab" || e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowUp") {
        var visibleNodes = (state.nodes || []).filter(function (n) { return !hiddenLayers[n.layer]; });
        if (!visibleNodes.length) return;
        e.preventDefault();
        var curIdx = selectedId ? visibleNodes.findIndex(function (n) { return n.id === selectedId; }) : -1;
        var delta = (e.key === "ArrowLeft" || e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey)) ? -1 : 1;
        var nextIdx = curIdx === -1 ? 0 : (curIdx + delta + visibleNodes.length) % visibleNodes.length;
        var nextId = visibleNodes[nextIdx].id;
        if (e.shiftKey && e.key !== "Tab") {
          selectedType = "node";
          selectedNodeIds.add(nextId);
          selectedId = nextId;
          syncSelectionPillAndClasses();
          renderInspector();
        } else {
          setSingleNodeSelection(nextId);
        }
        return;
      }

      // Esc: Clear selection
      if (e.key === "Escape") {
        if (selectedNodeIds.size || selectedId) clearSelection();
      }
    });
  }

  function bindOpenProjectBar() {
    var openBtn = document.getElementById("stBtnOpenProject");
    var bar = document.getElementById("stProjectBar");
    var closeBtn = document.getElementById("stCloseProjectBar");
    var pathInp = document.getElementById("stProjectPathInput");
    var browseBtn = document.getElementById("stProjectBrowseBtn");
    var applyBtn = document.getElementById("stProjectApplyBtn");
    if (!openBtn || !bar || openBtn.dataset.boundOpenProj) return;
    openBtn.dataset.boundOpenProj = "1";

    openBtn.addEventListener("click", function () {
      bar.hidden = !bar.hidden;
      if (!bar.hidden && pathInp) {
        if (!pathInp.value) {
          fetch((apiBase || "") + "/api/meta").then(function (r) { return r.json(); }).then(function (m) {
            if (m && m.projectRoot && !pathInp.value) pathInp.value = m.projectRoot;
          }).catch(function () {});
        }
        pathInp.focus();
      }
    });
    if (closeBtn) closeBtn.addEventListener("click", function () { bar.hidden = true; });
    function openWebFolderBrowser(startPath) {
      var box = document.getElementById("stFolderBrowserBox");
      if (!box) {
        box = document.createElement("div");
        box.id = "stFolderBrowserBox";
        box.style.cssText = "margin-top:8px;padding:8px;border:1px solid #334155;border-radius:8px;background:#0b1120;max-height:220px;overflow-y:auto;";
        bar.appendChild(box);
      }
      box.hidden = false;
      box.innerHTML = '<div style="font-size:12px;color:#94a3b8;">⏳ Loading folders...</div>';
      var q = startPath ? ("?path=" + encodeURIComponent(startPath)) : "";
      fetch((apiBase || "") + "/api/fs/dirs" + q)
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d || !d.ok) {
            box.innerHTML = '<div style="font-size:12px;color:#f87171;">' + esc((d && d.error) || "Cannot list directories.") + '</div>';
            return;
          }
          var html = '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:6px;">' +
            '<span style="font-size:11px;color:#93c5fd;word-break:break-all;">📁 ' + esc(d.current) + '</span>' +
            '<div style="display:flex;gap:4px;">' +
              (d.parent ? '<button type="button" class="bp-btn" data-wb-dir="' + esc(d.parent) + '" style="padding:3px 8px;min-height:34px;font-size:11px;">⬆️ Up</button>' : '') +
              '<button type="button" class="bp-btn green" data-wb-use="' + esc(d.current) + '" style="padding:3px 8px;min-height:34px;font-size:11px;">✅ Select</button>' +
            '</div></div>';
          if (Array.isArray(d.dirs) && d.dirs.length) {
            html += '<div style="display:flex;flex-direction:column;gap:4px;">';
            d.dirs.forEach(function (sub) {
              html += '<button type="button" class="bp-btn" data-wb-dir="' + esc(sub.path) + '" style="justify-content:flex-start;text-align:left;padding:6px 10px;min-height:38px;font-size:12px;">📁 ' + esc(sub.name) + '</button>';
            });
            html += '</div>';
          } else {
            html += '<div style="font-size:11.5px;color:#94a3b8;">No subfolders here. Tap Select to open this folder.</div>';
          }
          box.innerHTML = html;
          box.querySelectorAll("[data-wb-dir]").forEach(function (b) {
            b.onclick = function () {
              var next = b.getAttribute("data-wb-dir");
              if (pathInp) pathInp.value = next;
              openWebFolderBrowser(next);
            };
          });
          var useBtn = box.querySelector("[data-wb-use]");
          if (useBtn) {
            useBtn.onclick = function () {
              var chosen = useBtn.getAttribute("data-wb-use");
              if (pathInp) pathInp.value = chosen;
              box.hidden = true;
              openProjectFolder(chosen);
            };
          }
        })
        .catch(function () {
          box.innerHTML = '<div style="font-size:12px;color:#f87171;">Could not load directories.</div>';
        });
    }

    if (browseBtn) {
      browseBtn.addEventListener("click", function () {
        browseBtn.disabled = true;
        fetch((apiBase || "") + "/api/pick-folder", { method: "POST" })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (d && d.ok && d.path && pathInp) {
              pathInp.value = d.path;
              openProjectFolder(d.path);
            } else if (d && d.unsupported) {
              openWebFolderBrowser(pathInp ? pathInp.value.trim() : "");
            } else if (d && d.error && !d.cancelled) {
              openWebFolderBrowser(pathInp ? pathInp.value.trim() : "");
            }
          })
          .catch(function () { openWebFolderBrowser(pathInp ? pathInp.value.trim() : ""); })
          .finally(function () { browseBtn.disabled = false; });
      });
    }
    if (applyBtn) {
      applyBtn.addEventListener("click", function () {
        var p = pathInp ? pathInp.value.trim() : "";
        if (!p) { showToast("Please enter or browse a project folder path."); return; }
        openProjectFolder(p);
      });
    }
    if (pathInp) {
      pathInp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); if (applyBtn) applyBtn.click(); }
        if (e.key === "Escape") { bar.hidden = true; }
      });
    }
  }

  function openProjectFolder(rootPath) {
    var bar = document.getElementById("stProjectBar");
    var applyBtn = document.getElementById("stProjectApplyBtn");
    if (applyBtn) applyBtn.disabled = true;
    fetch((apiBase || "") + "/api/project-root", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rootPath: rootPath })
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) {
          showToast("Open project failed: " + ((d && d.error) || "Unknown error"));
          return;
        }
        if (Array.isArray(d.tree)) liveTree = d.tree;
        if (d.graph) state = d.graph;
        var sub = document.querySelector("#stitchAppHeader .st-brand-sub");
        if (sub && d.projectName) sub.textContent = d.projectName + " · Live Scan";
        renderAll();
        fitAllNodes();
        persistState(false);
        updateDriftBadgeUI(d.drift || { synced: true, driftCount: 0, freshnessScore: 100 });
        if (bar) bar.hidden = true;
        var st = d.stats || {};
        if (st.truncated) {
          var totalFound = st.totalFilesFound || st.totalFiles || st.totalDiscovered || st.filesFound || st.filesScanned || 0;
          var capLimit = st.maxFiles || st.filesScanned || 150;
          showToast("Warning: Scanned " + (st.filesScanned || 0) + " of " + totalFound + " files (capped at " + capLimit + ") — opened " + d.projectName + " (" + (st.edgesCount || 0) + " real dependencies)");
        } else {
          showToast("Opened " + d.projectName + " (" + (st.filesScanned || 0) + " files, " + (st.edgesCount || 0) + " real dependencies)");
        }
      })
      .catch(function (e) { showToast("Error opening project: " + (e && e.message ? e.message : e)); })
      .finally(function () { if (applyBtn) applyBtn.disabled = false; });
  }

  function updateDriftBadgeUI(drift) {
    var el = document.getElementById("stDriftBadge");
    if (!el || !drift) return;
    if (drift.synced) {
      el.textContent = "Code Sync: 100%";
      el.style.borderColor = "#10B981";
      el.style.color = "#34D399";
      el.title = "Diagram matches real files and imports on disk (0 drift).";
    } else {
      var parts = [];
      if (drift.missingFiles && drift.missingFiles.length) parts.push(drift.missingFiles.length + " missing files");
      if (drift.unmappedFiles && drift.unmappedFiles.length) parts.push(drift.unmappedFiles.length + " unmapped files");
      if (drift.missingEdges && drift.missingEdges.length) parts.push(drift.missingEdges.length + " missing edges");
      el.textContent = "Drift: " + drift.driftCount + " (" + drift.freshnessScore + "%)";
      el.style.borderColor = "#F59E0B";
      el.style.color = "#FCD34D";
      el.title = "Code differs from diagram: " + parts.join(", ") + ". Click Scan Codebase to sync.";
    }
  }

  function refreshDriftBadge() {
    fetch((apiBase || "") + "/api/drift", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: state })
    })
      .then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.ok && d.drift) updateDriftBadgeUI(d.drift); })
      .catch(function () {});
  }

  function scanCodebaseIntoCanvas() {
    var btn = document.getElementById("stBtnScanCode");
    if (btn) btn.disabled = true;
    fetch((apiBase || "") + "/api/scan-codebase")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok || !d.graph) {
          showToast("Scan failed: " + ((d && d.error) || "Unknown error"));
          return;
        }
        state = d.graph;
        renderAll();
        fitAllNodes();
        persistState(false);
        updateDriftBadgeUI({ synced: true, driftCount: 0, freshnessScore: 100 });
        var st = d.stats || {};
        if (st.truncated) {
          var totalFound = st.totalFilesFound || st.totalFiles || st.totalDiscovered || st.filesFound || st.filesScanned || 0;
          var capLimit = st.maxFiles || st.filesScanned || 150;
          showToast("Warning: Scanned " + (st.filesScanned || 0) + " of " + totalFound + " files (capped at " + capLimit + ") — " + (st.nodesCount || 0) + " nodes, " + (st.edgesCount || 0) + " real dependencies");
        } else {
          showToast("Scanned " + (st.filesScanned || 0) + " files -> " + (st.nodesCount || 0) + " nodes, " + (st.edgesCount || 0) + " real dependencies!");
        }
      })
      .catch(function (e) {
        showToast("Codebase scan failed: " + (e && e.message ? e.message : e));
      })
      .finally(function () {
        if (btn) btn.disabled = false;
      });
  }

  if (typeof document !== "undefined") {
    window.addEventListener("DOMContentLoaded", boot);
  }

  global.BP_UML_STUDIO = {
    getState: function () { return state; },
    undo: undoState,
    redo: redoState,
    canUndo: function () { return undoStack.length >= 2; },
    canRedo: function () { return redoStack.length > 0; },
    setState: function (s) { state = s; renderAll(); persistState(false); },
    getSelectedIds: getActiveSelectedNodeIds,
    setSelectedIds: function (ids) {
      var list = Array.isArray(ids) ? ids : [];
      selectedNodeIds = new Set(list);
      selectedType = list.length ? "node" : null;
      selectedId = list.length ? list[list.length - 1] : null;
      syncSelectionPillAndClasses();
      renderInspector();
    },
    clearSelection: clearSelection,
    createQuickNode: createQuickNode,
    duplicateSelected: duplicateSelectedNodes,
    deleteSelected: deleteSelectedNodes,
    cycleSelectedStatus: cycleSelectedNodesStatus,
    persistState: persistState,
    loadTemplate: function (k) { state = makeStateFromTemplate(k); renderAll(); persistState(false); },
    scanCodebase: scanCodebaseIntoCanvas,
    refreshDrift: refreshDriftBadge,
    generateMermaid: generateMermaid,
    generateCompiledMarkdown: generateCompiledMarkdown,
    getSortedRegions: getSortedRegions,
    matchesBilingual: matchesBilingual
  };
})(typeof window !== "undefined" ? window : globalThis);
