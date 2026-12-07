// Greepless — Project Folder Explorer & File Notes UI Module
(function (global) {
  "use strict";

  function createBlueprintFolderExplorer(deps) {
    var fsCurrentPath = []; // array of folder names e.g. ["engine"]
    var fsSelectedItem = null; // { name, path, type }
    var fsNotesMap = {}; // { "engine/api-runner.js": "..." }

    function findDirChildren(pathArr) {
      var list = deps.getLiveTree() || [];
      for (var i = 0; i < pathArr.length; i++) {
        var found = list.find(function (x) { return x.type === "dir" && x.name === pathArr[i]; });
        if (!found) return [];
        list = found.children || [];
      }
      return list;
    }

    function loadFsNotes() {
      return fetch((deps.getApiBase() || "") + "/api/fs/notes").then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok && d.notes) fsNotesMap = d.notes;
        return fsNotesMap;
      }).catch(function () { return fsNotesMap; });
    }

    function saveFsNote(relPath, noteText) {
      return fetch((deps.getApiBase() || "") + "/api/fs/notes", {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: relPath, note: noteText })
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok && d.notes) fsNotesMap = d.notes;
        else { if (String(noteText || "").trim()) fsNotesMap[relPath] = noteText; else delete fsNotesMap[relPath]; }
        deps.showToast("📝 File note saved: " + relPath);
        renderFolderExplorer();
      }).catch(function () {
        if (String(noteText || "").trim()) fsNotesMap[relPath] = noteText; else delete fsNotesMap[relPath];
        renderFolderExplorer();
        deps.showToast("📝 Note saved locally.");
      });
    }

    function addFsItemAsNode(item) {
      var state = deps.getState();
      var safeId = String(item.path || item.name).replace(/[^a-zA-Z0-9_]/g, "_").toUpperCase().slice(0, 22);
      if (state.nodes.some(function (n) { return n.id === safeId; })) {
        deps.showToast("ℹ️ This file/folder is already on the canvas: " + safeId);
        return;
      }
      var note = fsNotesMap[item.path] || "";
      state.nodes.push({
        id: safeId,
        title: (item.type === "dir" ? "📁 " : "📄 ") + item.name,
        layer: item.type === "dir" ? "core" : "middleware",
        status: "done",
        color: item.type === "dir" ? "#38BDF8" : "#22C55E",
        x: 120 + (state.nodes.length % 4) * 70,
        y: 120 + (state.nodes.length % 3) * 70,
        file: item.path,
        summary: note || (item.type === "dir" ? "Folder module" : "Project file")
      });
      deps.selectNode(safeId);
      deps.renderAll();
      deps.persistState(false);
      deps.showToast("➕ Added to canvas: " + item.path);
    }

    function renderFolderExplorer() {
      var container = document.getElementById("liveFolderTree");
      if (!container) return;
      var liveTree = deps.getLiveTree();
      if (!liveTree || !liveTree.length) {
        container.innerHTML = '<span style="color:#94a3b8;">No server connection (start with node server.js).</span>';
        return;
      }

      var esc = deps.esc;
      var children = findDirChildren(fsCurrentPath);
      var curRelDir = fsCurrentPath.join("/");

      var bcHtml = '<button type="button" class="bp-btn cyan" data-fs-bc="-1" style="padding:3px 9px;font-size:11.5px;">🏠 Root</button>';
      fsCurrentPath.forEach(function (seg, idx) {
        bcHtml += '<span style="color:#64748b;font-weight:800;">›</span>' +
          '<button type="button" class="bp-btn' + (idx === fsCurrentPath.length - 1 ? " active" : "") + '" data-fs-bc="' + idx + '" style="padding:3px 9px;font-size:11.5px;">📁 ' + esc(seg) + "</button>";
      });

      var upBtn = fsCurrentPath.length
        ? '<button type="button" id="btnFsUp" class="bp-btn amber" style="padding:3px 10px;font-size:11.5px;">⬅️ Up One Level</button>'
        : "";

      var dirs = children.filter(function (x) { return x.type === "dir"; });
      var files = children.filter(function (x) { return x.type === "file"; });

      var listHtml = "";
      dirs.forEach(function (d) {
        var cnt = Array.isArray(d.children) ? d.children.length : 0;
        var note = fsNotesMap[d.path] || "";
        listHtml +=
          '<div class="queue-item" data-fs-enter="' + esc(d.name) + '" style="border-color:#38bdf8;background:rgba(12,74,110,0.28);">' +
            '<div class="q-head" style="justify-content:space-between;">' +
              '<span class="q-title">📁 ' + esc(d.name) + '/ <span style="color:#7dd3fc;font-weight:400;">(' + cnt + ' items)</span></span>' +
              '<div style="display:flex;gap:4px;">' +
                '<button type="button" class="bp-btn" data-fs-sel-dir="' + esc(d.path) + '" style="padding:1px 6px;font-size:10px;">📝 Note</button>' +
                '<span class="q-badge" style="background:#38bdf8;color:#0f172a;">Open →</span>' +
              "</div>" +
            "</div>" +
            (note ? ('<div class="q-meta" style="color:#fef08a;">📝 ' + esc(note.slice(0, 90)) + "</div>") : "") +
          "</div>";
      });

      files.forEach(function (f) {
        var isSel = fsSelectedItem && fsSelectedItem.path === f.path;
        var note = fsNotesMap[f.path] || "";
        listHtml +=
          '<div class="queue-item" data-fs-file="' + esc(f.path) + '" style="' + (isSel ? "border-color:#facc15;background:rgba(113,63,18,0.32);" : "") + '">' +
            '<div class="q-head" style="justify-content:space-between;">' +
              '<span class="q-title">📄 ' + esc(f.name) + "</span>" +
              '<button type="button" class="bp-btn purple" data-fs-addnode="' + esc(f.path) + '" style="padding:1px 6px;font-size:10px;">➕ Canvas</button>' +
            "</div>" +
            '<div class="q-meta" style="' + (note ? "color:#fef08a;" : "color:#94a3b8;") + '">' + (note ? ("📝 " + esc(note.slice(0, 100))) : "Click file to add notes...") + "</div>" +
          "</div>";
      });

      if (!listHtml) listHtml = '<div class="q-meta">This folder is empty.</div>';

      var activeItem = fsSelectedItem || (curRelDir ? { name: fsCurrentPath[fsCurrentPath.length - 1], path: curRelDir, type: "dir" } : null);
      var detailHtml = activeItem
        ? '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">' +
            '<div><strong style="color:#f8fafc;font-size:13px;">' + (activeItem.type === "dir" ? "📁 " : "📄 ") + esc(activeItem.path) + "</strong></div>" +
            '<button type="button" id="btnFsDetailAddNode" class="bp-btn purple" style="padding:3px 9px;font-size:11px;">➕ Add Node to Canvas</button>' +
          "</div>" +
          '<label class="insp-label">📝 Notes for This File / Folder (saves/blueprint/file_notes.json)</label>' +
          '<textarea id="txtFsNote" class="insp-textarea" style="min-height:86px;" placeholder="Purpose, dependencies, TODOs, or warnings for this file...">' + esc(fsNotesMap[activeItem.path] || "") + "</textarea>" +
          '<div style="display:flex;justify-content:flex-end;margin-top:6px;">' +
            '<button type="button" id="btnSaveFsNote" class="bp-btn green">💾 Save Note</button>' +
          "</div>" +
          '<div id="fsPreviewArea" style="margin-top:10px;"></div>'
        : '<div class="q-meta">Click a folder to open it, or click a file to edit its notes and preview its contents!</div>';

      container.innerHTML =
        '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid #334155;">' +
          upBtn + bcHtml +
        "</div>" +
        '<div class="tree-grid">' +
          '<div><div class="queue-list">' + listHtml + "</div></div>" +
          '<div class="tree-card" style="background:#0b1120;">' + detailHtml + "</div>" +
        "</div>";

      var btnUp = document.getElementById("btnFsUp");
      if (btnUp) {
        btnUp.onclick = function () { fsCurrentPath.pop(); fsSelectedItem = null; renderFolderExplorer(); };
      }
      container.querySelectorAll("[data-fs-bc]").forEach(function (b) {
        b.onclick = function () {
          var idx = Number(b.getAttribute("data-fs-bc"));
          fsCurrentPath = idx < 0 ? [] : fsCurrentPath.slice(0, idx + 1);
          fsSelectedItem = null;
          renderFolderExplorer();
        };
      });
      container.querySelectorAll("[data-fs-enter]").forEach(function (el) {
        el.onclick = function (ev) {
          if (ev.target.closest("button")) return;
          fsCurrentPath.push(el.getAttribute("data-fs-enter"));
          fsSelectedItem = null;
          renderFolderExplorer();
        };
      });
      container.querySelectorAll("[data-fs-sel-dir]").forEach(function (b) {
        b.onclick = function (ev) {
          ev.stopPropagation();
          var p = b.getAttribute("data-fs-sel-dir");
          var d = dirs.find(function (x) { return x.path === p; });
          if (d) { fsSelectedItem = d; renderFolderExplorer(); }
        };
      });
      container.querySelectorAll("[data-fs-file]").forEach(function (el) {
        el.onclick = function (ev) {
          if (ev.target.closest("button")) return;
          var p = el.getAttribute("data-fs-file");
          var f = files.find(function (x) { return x.path === p; });
          if (f) { fsSelectedItem = f; renderFolderExplorer(); }
        };
      });
      container.querySelectorAll("[data-fs-addnode]").forEach(function (b) {
        b.onclick = function (ev) {
          ev.stopPropagation();
          var p = b.getAttribute("data-fs-addnode");
          var f = files.find(function (x) { return x.path === p; });
          if (f) addFsItemAsNode(f);
        };
      });

      if (activeItem) {
        var btnSaveN = document.getElementById("btnSaveFsNote");
        if (btnSaveN) {
          btnSaveN.onclick = function () {
            saveFsNote(activeItem.path, document.getElementById("txtFsNote").value);
          };
        }
        var btnAddN = document.getElementById("btnFsDetailAddNode");
        if (btnAddN) btnAddN.onclick = function () { addFsItemAsNode(activeItem); };

        if (activeItem.type === "file") {
          var pv = document.getElementById("fsPreviewArea");
          if (pv) {
            pv.innerHTML = '<div class="q-meta">⏳ Loading file contents...</div>';
            fetch((deps.getApiBase() || "") + "/api/fs/preview?path=" + encodeURIComponent(activeItem.path))
              .then(function (r) { return r.json(); })
              .then(function (d) {
                if (!d || !d.ok) { pv.innerHTML = '<div class="q-meta">Preview unavailable.</div>'; return; }
                if (d.isImage && d.dataUrl) {
                  pv.innerHTML = '<label class="insp-label">🖼️ Image / SVG Preview (' + Math.round(d.size / 1024 * 10) / 10 + ' KB)</label>' +
                    '<div style="background:#070d19;border:1px solid #334155;border-radius:8px;padding:10px;text-align:center;"><img src="' + d.dataUrl + '" style="max-width:100%;max-height:180px;object-fit:contain;"></div>';
                } else {
                  var isMdFile = /\.md$/i.test(activeItem.path || "");
                  var sizeMeta = Math.round(d.size / 1024 * 10) / 10 + " KB" + (d.truncated ? " · first 128 KB" : "");
                  var openFullBtn = '<button type="button" id="btnFsOpenReader" class="bp-btn green" style="padding:2px 8px;font-size:11px;">📖 Read Fullscreen</button>';
                  var bodyPreview = (isMdFile && global.BP_DOC_READER && typeof global.BP_DOC_READER.renderMarkdown === "function")
                    ? '<article class="bp-doc-prose" style="max-height:360px;overflow:auto;background:#070d19;border:1px solid #334155;border-radius:8px;padding:12px 14px;">' + global.BP_DOC_READER.renderMarkdown(d.content || "") + "</article>"
                    : '<pre style="margin:0;background:#070d19;border:1px solid #334155;border-radius:8px;padding:10px;font-size:11.5px;color:#86efac;max-height:320px;overflow:auto;white-space:pre-wrap;">' + esc(d.content || "") + "</pre>";
                  pv.innerHTML =
                    '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">' +
                      '<label class="insp-label" style="margin:0;">📄 ' + (isMdFile ? "Markdown Preview" : "Code / Text Preview") + " (" + sizeMeta + ")</label>" +
                      openFullBtn +
                    "</div>" + bodyPreview;
                  var bFull = document.getElementById("btnFsOpenReader");
                  if (bFull && global.BP_DOC_READER) {
                    bFull.onclick = function () {
                      var ovTree = document.getElementById("bpTreeOverlay");
                      if (ovTree) ovTree.classList.remove("open");
                      global.BP_DOC_READER.openDoc(activeItem.path);
                    };
                  }
                }
              }).catch(function () { pv.innerHTML = ""; });
          }
        }
      }
    }

    return {
      loadFsNotes: loadFsNotes,
      saveFsNote: saveFsNote,
      addFsItemAsNode: addFsItemAsNode,
      renderFolderExplorer: renderFolderExplorer
    };
  }

  global.createBlueprintFolderExplorer = createBlueprintFolderExplorer;
})(typeof window !== "undefined" ? window : globalThis);
