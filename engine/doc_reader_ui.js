// BlueprintUMLDiagram — Zero-Dependency Markdown & Document Reader UI (IC-DOC)
// Exposes window.BP_DOC_READER for reading .md, .mmd, .txt and code files cleanly inside Blueprint Studio.
(function (global) {
  "use strict";

  var apiBase = "";
  var docsList = [];
  var activePath = "";
  var activeRaw = "";
  var viewMode = "rendered"; // "rendered" | "raw"
  var searchQuery = "";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderInline(line) {
    var out = esc(line);
    // Inline code
    out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
    // Links [text](url)
    out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_m, txt, url) {
      var safeUrl = /^(https?:|file:|\/|#)/i.test(url) ? url : "#";
      return '<a href="' + safeUrl + '" target="_blank" rel="noopener">' + txt + "</a>";
    });
    // Bold + Italic
    out = out.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
    // Bold
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // Italic
    out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");
    return out;
  }

  function isTableSep(line) {
    return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
  }

  function splitTableRow(line) {
    var trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    return trimmed.split("|").map(function (c) { return c.trim(); });
  }

  function renderMarkdown(md) {
    var lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    var html = [];
    var i = 0;
    var inUl = false;
    var inOl = false;

    function closeLists() {
      if (inUl) { html.push("</ul>"); inUl = false; }
      if (inOl) { html.push("</ol>"); inOl = false; }
    }

    while (i < lines.length) {
      var line = lines[i];

      // Fenced code block
      var fence = line.match(/^```(\w*)/);
      if (fence) {
        closeLists();
        var lang = fence[1] || "";
        var codeLines = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) {
          codeLines.push(lines[i]);
          i++;
        }
        i++;
        html.push(
          '<pre class="bp-doc-pre"' + (lang ? ' data-lang="' + esc(lang) + '"' : "") + ">" +
          "<code>" + esc(codeLines.join("\n")) + "</code></pre>"
        );
        continue;
      }

      // Blank line
      if (!line.trim()) {
        closeLists();
        i++;
        continue;
      }

      // Horizontal rule
      if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
        closeLists();
        html.push("<hr>");
        i++;
        continue;
      }

      // Headings
      var hMatch = line.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        closeLists();
        var lvl = hMatch[1].length;
        html.push("<h" + lvl + ">" + renderInline(hMatch[2].trim()) + "</h" + lvl + ">");
        i++;
        continue;
      }

      // Blockquote
      if (/^\s*>\s?/.test(line)) {
        closeLists();
        var qLines = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          qLines.push(renderInline(lines[i].replace(/^\s*>\s?/, "")));
          i++;
        }
        html.push("<blockquote>" + qLines.join("<br>") + "</blockquote>");
        continue;
      }

      // GFM Table
      if (line.indexOf("|") !== -1 && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        closeLists();
        var headers = splitTableRow(line);
        i += 2;
        var tHtml = '<div class="bp-doc-table-wrap"><table><thead><tr>';
        headers.forEach(function (h) { tHtml += "<th>" + renderInline(h) + "</th>"; });
        tHtml += "</tr></thead><tbody>";
        while (i < lines.length && lines[i].trim() && lines[i].indexOf("|") !== -1) {
          var cols = splitTableRow(lines[i]);
          tHtml += "<tr>";
          headers.forEach(function (_h, idx) {
            tHtml += "<td>" + renderInline(cols[idx] || "") + "</td>";
          });
          tHtml += "</tr>";
          i++;
        }
        tHtml += "</tbody></table></div>";
        html.push(tHtml);
        continue;
      }

      // Unordered list
      var ulMatch = line.match(/^\s*[-*+]\s+(.+)$/);
      if (ulMatch) {
        if (inOl) { html.push("</ol>"); inOl = false; }
        if (!inUl) { html.push("<ul>"); inUl = true; }
        html.push("<li>" + renderInline(ulMatch[1]) + "</li>");
        i++;
        continue;
      }

      // Ordered list
      var olMatch = line.match(/^\s*\d+\.\s+(.+)$/);
      if (olMatch) {
        if (inUl) { html.push("</ul>"); inUl = false; }
        if (!inOl) { html.push("<ol>"); inOl = true; }
        html.push("<li>" + renderInline(olMatch[1]) + "</li>");
        i++;
        continue;
      }

      // Paragraph
      closeLists();
      var pLines = [renderInline(line.trim())];
      i++;
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^(#{1,4}\s|```|\s*[-*+]\s|\s*\d+\.\s|\s*>|\s*([-*_])\1{2,}\s*$)/.test(lines[i]) &&
        !(lines[i].indexOf("|") !== -1 && i + 1 < lines.length && isTableSep(lines[i + 1]))
      ) {
        pLines.push(renderInline(lines[i].trim()));
        i++;
      }
      html.push("<p>" + pLines.join(" ") + "</p>");
    }

    closeLists();
    return html.join("\n");
  }

  function loadDocsList() {
    return fetch((apiBase || "") + "/api/docs")
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d && d.ok && Array.isArray(d.docs)) docsList = d.docs;
        return docsList;
      })
      .catch(function () { return docsList; });
  }

  function fetchDocContent(relPath) {
    activePath = relPath;
    renderReaderShell();
    var bodyEl = document.getElementById("docReaderContent");
    if (bodyEl) bodyEl.innerHTML = '<div class="q-meta">⏳ Loading document...</div>';

    return fetch((apiBase || "") + "/api/fs/preview?path=" + encodeURIComponent(relPath))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) {
          activeRaw = "";
          if (bodyEl) bodyEl.innerHTML = '<div class="q-meta" style="color:#f87171;">Failed to read document: ' + esc((d && d.error) || relPath) + "</div>";
          return;
        }
        activeRaw = d.content || "";
        renderDocContent(d);
      })
      .catch(function (err) {
        if (bodyEl) bodyEl.innerHTML = '<div class="q-meta" style="color:#f87171;">Connection error: ' + esc(err && err.message || err) + "</div>";
      });
  }

  function renderDocContent(meta) {
    var bodyEl = document.getElementById("docReaderContent");
    var titleEl = document.getElementById("docReaderActiveTitle");
    var mmdBtn = document.getElementById("btnDocImportMermaid");
    if (titleEl) {
      var kb = meta && meta.size ? (" · " + (Math.round(meta.size / 102.4) / 10) + " KB") : "";
      titleEl.textContent = (activePath || "Select a Document") + kb;
    }
    var isMermaid = /\.mmd$/i.test(activePath || "");
    if (mmdBtn) mmdBtn.style.display = isMermaid ? "inline-flex" : "none";

    if (!bodyEl) return;
    var isMd = /\.md$/i.test(activePath || "");
    if (viewMode === "rendered" && isMd) {
      bodyEl.innerHTML = '<article class="bp-doc-prose">' + renderMarkdown(activeRaw) + "</article>";
    } else {
      bodyEl.innerHTML = '<pre class="bp-doc-pre" style="max-height:none;min-height:320px;"><code>' + esc(activeRaw) + "</code></pre>";
    }
  }

  function renderReaderShell() {
    var wrap = document.getElementById("docReaderBody");
    if (!wrap) return;

    var q = searchQuery.trim().toLowerCase();
    var filtered = docsList.filter(function (d) {
      if (!q) return true;
      return (d.name || "").toLowerCase().indexOf(q) !== -1 || (d.path || "").toLowerCase().indexOf(q) !== -1;
    });

    var listHtml = filtered.map(function (d) {
      var isAct = d.path === activePath;
      var icon = /\.mmd$/i.test(d.name) ? "🔀" : /\.md$/i.test(d.name) ? "📖" : "📄";
      var kb = Math.max(0.1, Math.round((d.size || 0) / 102.4) / 10);
      return (
        '<div class="queue-item" data-doc-path="' + esc(d.path) + '" style="cursor:pointer;' +
          (isAct ? "border-color:#38bdf8;background:rgba(14,116,144,0.34);" : "") + '">' +
          '<div class="q-head" style="justify-content:space-between;">' +
            '<span class="q-title">' + icon + " " + esc(d.name) + "</span>" +
            '<span class="q-badge" style="background:#1e293b;color:#94a3b8;">' + kb + " KB</span>" +
          "</div>" +
          '<div class="q-meta">' + esc(d.path) + "</div>" +
        "</div>"
      );
    }).join("") || '<div class="q-meta">No matching documents found.</div>';

    wrap.innerHTML =
      '<div class="bp-doc-grid">' +
        '<div class="tree-card bp-doc-sidebar">' +
          '<input type="search" id="docReaderSearch" class="insp-input" placeholder="🔍 Search docs (.md, .mmd)..." value="' + esc(searchQuery) + '" style="margin-bottom:8px;">' +
          '<div class="queue-list">' + listHtml + "</div>" +
        "</div>" +
        '<div class="tree-card bp-doc-main">' +
          '<div class="bp-doc-toolbar">' +
            '<strong id="docReaderActiveTitle" style="color:#f8fafc;font-size:13px;">' + esc(activePath || "Select a document on the left") + "</strong>" +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
              '<button type="button" id="btnDocModeRendered" class="bp-btn' + (viewMode === "rendered" ? " active" : "") + '" style="padding:3px 9px;font-size:11px;">📖 Rendered View</button>' +
              '<button type="button" id="btnDocModeRaw" class="bp-btn' + (viewMode === "raw" ? " active" : "") + '" style="padding:3px 9px;font-size:11px;">📝 Raw Text</button>' +
              '<button type="button" id="btnDocImportMermaid" class="bp-btn green" style="display:none;padding:3px 9px;font-size:11px;">📥 Import to Canvas</button>' +
            "</div>" +
          "</div>" +
          '<div id="docReaderContent" class="bp-doc-scroll">' +
            (activePath ? "" : '<div class="q-meta">Browse and read all project <code>.md</code> and <code>.mmd</code> documents here.</div>') +
          "</div>" +
        "</div>" +
      "</div>";

    var inp = document.getElementById("docReaderSearch");
    if (inp) {
      inp.oninput = function () {
        searchQuery = inp.value;
        renderReaderShell();
        if (activePath && activeRaw) renderDocContent({ size: activeRaw.length });
      };
    }

    wrap.querySelectorAll("[data-doc-path]").forEach(function (el) {
      el.onclick = function () {
        fetchDocContent(el.getAttribute("data-doc-path"));
      };
    });

    var btnRen = document.getElementById("btnDocModeRendered");
    var btnRaw = document.getElementById("btnDocModeRaw");
    if (btnRen) btnRen.onclick = function () { viewMode = "rendered"; renderReaderShell(); renderDocContent({ size: activeRaw.length }); };
    if (btnRaw) btnRaw.onclick = function () { viewMode = "raw"; renderReaderShell(); renderDocContent({ size: activeRaw.length }); };

    var btnImp = document.getElementById("btnDocImportMermaid");
    if (btnImp) {
      btnImp.onclick = function () {
        if (!activeRaw) return;
        var ta = document.getElementById("mermaidImportInput");
        var ov = document.getElementById("mermaidImportOverlay");
        var docOv = document.getElementById("docReaderOverlay");
        if (ta) ta.value = activeRaw;
        if (docOv) docOv.classList.remove("open");
        if (ov) ov.classList.add("open");
      };
    }
  }

  function openModal(optionalPath) {
    var ov = document.getElementById("docReaderOverlay");
    if (!ov) return;
    ov.classList.add("open");
    loadDocsList().then(function (list) {
      var target = optionalPath || activePath || (list[0] && list[0].path) || "";
      renderReaderShell();
      if (target) fetchDocContent(target);
    });
  }

  function init(opts) {
    if (opts && opts.apiBase) apiBase = opts.apiBase;
    var btnOpen = document.getElementById("btnDocReader");
    var btnClose = document.getElementById("btnCloseDocReader");
    if (btnOpen) btnOpen.onclick = function () { openModal(); };
    if (btnClose) btnClose.onclick = function () {
      var ov = document.getElementById("docReaderOverlay");
      if (ov) ov.classList.remove("open");
    };
  }

  global.BP_DOC_READER = {
    init: init,
    openModal: openModal,
    openDoc: openModal,
    renderMarkdown: renderMarkdown
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { renderMarkdown: renderMarkdown };
  }
})(typeof window !== "undefined" ? window : globalThis);
