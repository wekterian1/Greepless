// BlueprintUMLDiagram — Interactive Frontend & ComfyUI UI Builder CRUD Studio
// Add, edit, duplicate, delete, live-preview UI components (buttons, images, cards, inputs, navbars, modals),
// upload visuals or generate via local ComfyUI, and drop them directly onto the Blueprint canvas!
(function (global) {
  "use strict";

  var apiBase = (typeof location !== "undefined" && location.protocol === "file:") ? "http://127.0.0.1:4173" : "";
  var components = [];
  var assets = [];
  var filterKind = "all";
  var editingId = null;

  var KIND_META = {
    button: { icon: "🔘", label: "Button" },
    image:  { icon: "🖼️", label: "Image / ComfyUI" },
    card:   { icon: "🃏", label: "Card / Panel" },
    input:  { icon: "⌨️", label: "Input / Form" },
    navbar: { icon: "🧭", label: "Navbar" },
    modal:  { icon: "🪟", label: "Modal / Dialog" }
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function toast(msg) {
    var el = document.getElementById("bpToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove("show"); }, 3000);
  }

  function fetchAll() {
    return fetch(apiBase + "/api/ui-builder").then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok) {
        if (Array.isArray(d.components)) components = d.components;
        if (Array.isArray(d.assets)) assets = d.assets;
      }
      return components;
    }).catch(function () { return components; });
  }

  function getComponentById(id) {
    return components.find(function (c) { return c.id === id; }) || null;
  }

  function renderLiveComponentHtml(c, compact) {
    var r = Number(c.radius != null ? c.radius : 10);
    var pad = compact ? "5px 10px" : (c.size === "lg" ? "11px 18px" : (c.size === "sm" ? "5px 10px" : "8px 14px"));
    var fz = compact ? "11px" : (c.size === "lg" ? "14px" : (c.size === "sm" ? "11px" : "12.5px"));
    var imgSrc = c.imageUrl ? (c.imageUrl.startsWith("http") || c.imageUrl.startsWith("data:") ? c.imageUrl : (apiBase + c.imageUrl)) : "";

    if (c.kind === "button") {
      if (imgSrc && /\.svg(\?|$)/i.test(imgSrc)) {
        return '<img src="' + esc(imgSrc) + '" alt="' + esc(c.label || c.name) + '" style="max-width:100%;height:' + (compact ? "36px" : "48px") + ';object-fit:contain;display:inline-block;cursor:pointer;">';
      }
      return '<button type="button" style="display:inline-flex;align-items:center;gap:6px;background:' + esc(c.bgColor) + ';color:' + esc(c.textColor) + ';border:2px solid ' + esc(c.borderColor) + ';border-radius:' + r + 'px;padding:' + pad + ';font-size:' + fz + ';font-weight:800;cursor:pointer;">' +
        (imgSrc ? '<img src="' + esc(imgSrc) + '" style="width:18px;height:18px;object-fit:contain;border-radius:3px;">' : "") +
        '<span>' + esc(c.label || c.name) + "</span></button>";
    }
    if (c.kind === "image") {
      if (imgSrc) {
        return '<div style="border:2px solid ' + esc(c.borderColor) + ';border-radius:' + r + 'px;overflow:hidden;background:' + esc(c.bgColor) + ';text-align:center;">' +
          '<img src="' + esc(imgSrc) + '" style="max-width:100%;max-height:' + (compact ? "64px" : "115px") + ';object-fit:contain;display:block;margin:0 auto;">' +
        "</div>";
      }
      return '<div style="border:2px dashed ' + esc(c.borderColor) + ';border-radius:' + r + 'px;background:' + esc(c.bgColor) + ';color:' + esc(c.textColor) + ';padding:' + (compact ? "8px" : "14px") + ';text-align:center;font-size:' + fz + ';">🖼️ ' + esc(c.label || "ComfyUI Image Slot") + "</div>";
    }
    if (c.kind === "input") {
      return '<div style="display:flex;flex-direction:column;gap:3px;width:100%;">' +
        '<span style="font-size:10.5px;font-weight:700;color:' + esc(c.textColor) + ';">' + esc(c.label) + "</span>" +
        '<input readonly value="" placeholder="' + esc(c.placeholder || "Enter text...") + '" style="width:100%;background:' + esc(c.bgColor) + ';color:' + esc(c.textColor) + ';border:1.5px solid ' + esc(c.borderColor) + ';border-radius:' + r + 'px;padding:' + pad + ';font-size:' + fz + ';">' +
      "</div>";
    }
    if (c.kind === "navbar") {
      return '<div style="display:flex;align-items:center;justify-content:space-between;background:' + esc(c.bgColor) + ';color:' + esc(c.textColor) + ';border:1.5px solid ' + esc(c.borderColor) + ';border-radius:' + r + 'px;padding:6px 10px;font-size:11px;font-weight:800;">' +
        '<span>🧭 ' + esc(c.label) + '</span><span style="opacity:0.75;">' + esc(c.placeholder || "Home · Gallery · Settings") + "</span></div>";
    }
    if (c.kind === "modal") {
      return '<div style="background:' + esc(c.bgColor) + ';color:' + esc(c.textColor) + ';border:2px solid ' + esc(c.borderColor) + ';border-radius:' + r + 'px;padding:8px 10px;font-size:11.5px;">' +
        '<div style="display:flex;justify-content:space-between;font-weight:800;border-bottom:1px solid rgba(255,255,255,0.15);padding-bottom:4px;margin-bottom:4px;"><span>🪟 ' + esc(c.label) + '</span><span>✕</span></div>' +
        '<div style="opacity:0.85;font-size:11px;">' + esc(c.placeholder || c.notes || "Modal content") + "</div></div>";
    }
    // card
    return '<div style="background:' + esc(c.bgColor) + ';color:' + esc(c.textColor) + ';border:2px solid ' + esc(c.borderColor) + ';border-radius:' + r + 'px;padding:8px 10px;font-size:11.5px;">' +
      (imgSrc ? '<img src="' + esc(imgSrc) + '" style="width:100%;max-height:' + (compact ? "54px" : "80px") + ';object-fit:cover;border-radius:6px;margin-bottom:5px;">' : "") +
      '<div style="font-weight:800;">' + esc(c.label) + "</div>" +
      '<div style="opacity:0.8;font-size:11px;margin-top:2px;">' + esc(c.placeholder || c.notes || "") + "</div></div>";
  }

  function getLocalModelOptions(selectedId) {
    var list = [
      { id: "API_DEEPSEEK_R1", name: "🧠 DeepSeek R1 8B (Architecture Audit)" },
      { id: "API_OLLAMA_CODER", name: "🦙 Qwen2.5-Coder 7B (Code & SVG CRUD)" },
      { id: "API_OLLAMA_LOGIC", name: "⚡ Qwen3 8B (Logic & Debug)" },
      { id: "API_OLLAMA_VISION", name: "👁️ Qwen2.5-VL 7B (Visual QA)" },
      { id: "API_OLLAMA_MICRO", name: "🚀 Qwen3 1.7B (Quick Summary)" },
      { id: "API_COMFYUI_LOCAL", name: "🎨 ComfyUI Local (Image Gen)" }
    ];
    return '<option value="">— Link Local Model (Optional) —</option>' +
      list.map(function (m) {
        return '<option value="' + esc(m.id) + '"' + (selectedId === m.id ? " selected" : "") + ">" + esc(m.name) + "</option>";
      }).join("");
  }

  function ensureModelNodeAndWire(st, fromNodeId, modelId) {
    if (!modelId) return;
    if (!st.nodes.some(function (n) { return n.id === modelId; })) {
      var apiObj = (global.BP_API_STUDIO && global.BP_API_STUDIO.getApiById) ? global.BP_API_STUDIO.getApiById(modelId) : null;
      st.nodes.push({
        id: modelId,
        title: apiObj ? apiObj.name : ("🤖 " + modelId),
        layer: "api",
        status: "done",
        color: modelId.indexOf("COMFY") !== -1 ? "#F97316" : "#22C55E",
        x: 560 + (st.nodes.length % 3) * 60,
        y: 120 + (st.nodes.length % 3) * 140,
        file: apiObj ? (apiObj.baseUrl + apiObj.endpoint) : "http://127.0.0.1:11434/api/generate",
        apiId: modelId,
        apiKind: apiObj ? apiObj.kind : "ollama",
        summary: apiObj ? (apiObj.notes || apiObj.model) : "Linked local AI model"
      });
    }
    if (!st.edges.some(function (e) { return e.from === fromNodeId && e.to === modelId; })) {
      st.edges.push({ from: fromNodeId, to: modelId, color: "#A855F7" });
    }
  }

  function addComponentNodeToCanvas(c) {
    if (!global.BP_UML_STUDIO) return;
    var st = global.BP_UML_STUDIO.getState();
    var existing = st.nodes.find(function (n) { return n.id === c.id; });
    if (existing) {
      existing.title = (KIND_META[c.kind] ? KIND_META[c.kind].icon + " " : "") + c.name;
      existing.uiComponentId = c.id;
      existing.thumbUrl = c.imageUrl || existing.thumbUrl || "";
      existing.color = c.borderColor || "#38BDF8";
      existing.summary = c.notes || c.label;
      if (c.linkedModelId) ensureModelNodeAndWire(st, c.id, c.linkedModelId);
      global.BP_UML_STUDIO.setState(st);
      toast("🔄 Updated UI node on canvas: " + c.id);
      return;
    }
    st.nodes.push({
      id: c.id,
      title: (KIND_META[c.kind] ? KIND_META[c.kind].icon + " " : "") + c.name,
      layer: "ui",
      status: "done",
      color: c.borderColor || "#38BDF8",
      x: 60 + (st.nodes.length % 4) * 70,
      y: 80 + (st.nodes.length % 3) * 70,
      file: c.imageUrl ? c.imageUrl.replace(/^\//, "") : ("ui/" + c.id.toLowerCase() + ".component"),
      thumbUrl: c.imageUrl || "",
      uiComponentId: c.id,
      summary: c.notes || c.label
    });
    if (c.linkedModelId) ensureModelNodeAndWire(st, c.id, c.linkedModelId);
    global.BP_UML_STUDIO.setState(st);
    toast("➕ Added to canvas" + (c.linkedModelId ? (" + linked " + c.linkedModelId + "!") : (": " + c.id)));
  }

  function readFormDraft() {
    return {
      id: document.getElementById("uId").value.trim(),
      kind: document.getElementById("uKind").value,
      name: document.getElementById("uName").value.trim(),
      label: document.getElementById("uLabel").value,
      placeholder: document.getElementById("uPlaceholder").value,
      bgColor: document.getElementById("uBg").value,
      textColor: document.getElementById("uText").value,
      borderColor: document.getElementById("uBorder").value,
      radius: Number(document.getElementById("uRadius").value) || 12,
      size: document.getElementById("uSize").value,
      svgIcon: document.getElementById("uSvgIcon") ? document.getElementById("uSvgIcon").value : "wand",
      svgStyle: document.getElementById("uSvgStyle") ? document.getElementById("uSvgStyle").value : "glossy",
      linkedModelId: document.getElementById("uLinkedModel") ? document.getElementById("uLinkedModel").value : "",
      imageUrl: document.getElementById("uImgUrl").value.trim(),
      comfyPrompt: document.getElementById("uComfyPrompt").value.trim(),
      action: document.getElementById("uAction").value.trim(),
      notes: document.getElementById("uNotes").value.trim()
    };
  }

  function renderModal() {
    var box = document.getElementById("uiBuilderBody");
    if (!box) return;
    var ed = (editingId && getComponentById(editingId)) || {
      id: "", kind: "button", name: "", label: "New Button", placeholder: "",
      bgColor: "#2563eb", textColor: "#ffffff", borderColor: "#60a5fa",
      radius: 10, size: "md", imageUrl: "", comfyPrompt: "", action: "", notes: ""
    };

    var filtered = filterKind === "all" ? components : components.filter(function (c) { return c.kind === filterKind; });
    var filterBar = ['all', 'files', 'button', 'image', 'card', 'input', 'navbar', 'modal'].map(function (k) {
      var lbl = k === "all"
        ? ("All (" + components.length + ")")
        : (k === "files" ? ("📁 Files on Disk (" + assets.length + ")") : (KIND_META[k].icon + " " + KIND_META[k].label));
      return '<button type="button" class="bp-btn' + (filterKind === k ? " active" : "") + '" data-ui-flt="' + k + '" style="padding:3px 8px;font-size:11px;">' + lbl + "</button>";
    }).join("");

    var filesCardsHtml = assets.map(function (a) {
      var preview = a.isImage
        ? '<img src="' + esc(apiBase + a.url) + '" alt="' + esc(a.name) + '" style="max-width:100%;max-height:70px;object-fit:contain;display:block;margin:0 auto;">'
        : '<div style="font-family:Consolas,monospace;font-size:11px;color:#bae6fd;">📄 ' + esc(a.relPath) + "</div>";
      return '<div class="tree-card" style="margin-bottom:8px;border-color:#38bdf8;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">' +
          '<div><span class="q-badge" style="background:#38bdf8;color:#0f172a;margin-right:5px;">' + esc(a.source) + '</span><strong>' + esc(a.name) + '</strong> <span style="font-size:10.5px;color:#94a3b8;">(' + Math.round((a.size || 0) / 1024 * 10) / 10 + ' KB)</span></div>' +
          '<div style="display:flex;gap:4px;flex-wrap:wrap;">' +
            '<button type="button" class="bp-btn purple" data-file-node="' + esc(a.url) + '" style="padding:2px 7px;font-size:11px;">➕ Add to Canvas</button>' +
            '<button type="button" class="bp-btn green" data-file-wire-ai="' + esc(a.url) + '" style="padding:2px 7px;font-size:11px;">🤖 Link AI</button>' +
            '<button type="button" class="bp-btn cyan" data-file-use="' + esc(a.url) + '" style="padding:2px 7px;font-size:11px;">✏️ Load in Form</button>' +
            (a.source === "ui_assets" ? '<button type="button" class="bp-btn red" data-file-del="' + esc(a.name) + '" style="padding:2px 7px;font-size:11px;">🗑️</button>' : "") +
          "</div>" +
        "</div>" +
        '<div style="background:#070d19;border-radius:8px;padding:8px;text-align:center;">' + preview + "</div>" +
      "</div>";
    }).join("");

    var listHtml = filterKind === "files"
      ? (filesCardsHtml || '<div class="q-meta">No uploaded or generated files on disk yet.</div>')
      : (filtered.length ? filtered.map(function (c) {
      var km = KIND_META[c.kind] || { icon: "🧩", label: c.kind };
      return '<div class="tree-card" style="margin-bottom:8px;border-color:' + esc(c.borderColor || "#334155") + ';">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">' +
          '<div><span class="q-badge" style="background:' + esc(c.borderColor || "#38bdf8") + ';color:#0f172a;margin-right:5px;">' + km.icon + " " + esc(km.label) + '</span>' +
          '<strong>' + esc(c.name) + '</strong> <span style="font-size:10.5px;color:#94a3b8;">(' + esc(c.id) + ")</span>" +
          (c.linkedModelId ? (' <span class="q-badge" style="background:#22c55e;color:#0f172a;margin-left:4px;">🤖 ' + esc(c.linkedModelId) + "</span>") : "") + "</div>" +
          '<div style="display:flex;gap:4px;flex-wrap:wrap;">' +
            '<button type="button" class="bp-btn purple" data-ui-node="' + esc(c.id) + '" style="padding:2px 7px;font-size:11px;">➕ Add to Canvas</button>' +
            (c.kind === "button" ? '<button type="button" class="bp-btn amber" data-ui-svg="' + esc(c.id) + '" style="padding:2px 7px;font-size:11px;">✨ Download SVG</button>' : "") +
            '<button type="button" class="bp-btn cyan" data-ui-edit="' + esc(c.id) + '" style="padding:2px 7px;font-size:11px;">✏️</button>' +
            '<button type="button" class="bp-btn" data-ui-dup="' + esc(c.id) + '" style="padding:2px 7px;font-size:11px;">📄</button>' +
            '<button type="button" class="bp-btn red" data-ui-del="' + esc(c.id) + '" style="padding:2px 7px;font-size:11px;">🗑️</button>' +
          "</div>" +
        "</div>" +
        '<div style="background:#070d19;border-radius:8px;padding:8px;margin-bottom:4px;">' + renderLiveComponentHtml(c, false) + "</div>" +
        (c.action ? ('<div style="font-size:10.5px;color:#94a3b8;font-family:Consolas,monospace;">⚡ ' + esc(c.action) + "</div>") : "") +
      "</div>";
    }).join("") : '<div class="q-meta">No components in this category. Create one on the right!</div>');

    var assetOptions = '<option value="">— Pick uploaded asset (optional) —</option>' +
      assets.map(function (a) {
        return '<option value="' + esc(a.url) + '"' + (ed.imageUrl === a.url ? " selected" : "") + '>' + esc(a.name) + "</option>";
      }).join("");

    box.innerHTML =
      '<div class="tree-grid">' +
        '<div>' +
          '<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:8px;">' +
            '<div style="display:flex;gap:5px;flex-wrap:wrap;">' + filterBar + '</div>' +
            '<button type="button" id="btnSyncAllAssetsToCanvas" class="bp-btn purple" style="padding:4px 9px;font-size:11px;">🖼️ Add All Assets to Canvas (' + assets.length + ')</button>' +
          "</div>" +
          listHtml +
        "</div>" +
        '<div class="tree-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
            '<h3 class="sec-title cyan" style="margin:0;">' + (editingId ? ("✏️ Edit Component: " + esc(editingId)) : "➕ New Frontend / ComfyUI Component") + "</h3>" +
            (editingId ? '<button type="button" id="btnUiResetForm" class="bp-btn" style="padding:2px 8px;font-size:11px;">+ New Mode</button>' : "") +
          "</div>" +
          '<div id="uiLivePreviewBox" style="background:#070d19;border:1.5px solid #334155;border-radius:8px;padding:12px;margin-bottom:8px;text-align:center;">' + renderLiveComponentHtml(ed, false) + "</div>" +
          '<div style="display:flex;flex-direction:column;gap:6px;">' +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
              '<div><label class="insp-label">Component Type</label><select id="uKind" class="insp-select">' +
                Object.keys(KIND_META).map(function (k) {
                  return '<option value="' + k + '"' + (ed.kind === k ? " selected" : "") + '>' + KIND_META[k].icon + " " + KIND_META[k].label + "</option>";
                }).join("") +
              "</select></div>" +
              '<div><label class="insp-label">ID (No spaces)</label><input id="uId" class="insp-input" value="' + esc(ed.id) + '" placeholder="UI_BTN_PLAY"></div>' +
            "</div>" +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
              '<div><label class="insp-label">Component Name</label><input id="uName" class="insp-input" value="' + esc(ed.name) + '" placeholder="e.g. Start Button"></div>' +
              '<div><label class="insp-label">Display Text / Label</label><input id="uLabel" class="insp-input" value="' + esc(ed.label) + '" placeholder="▶ Start"></div>' +
            "</div>" +
            '<div><label class="insp-label">Subtext / Placeholder</label><input id="uPlaceholder" class="insp-input" value="' + esc(ed.placeholder) + '" placeholder="Input hint or card description..."></div>' +
            '<div style="display:grid;grid-template-columns:repeat(3,1fr) 70px 72px;gap:5px;">' +
              '<div><label class="insp-label">Background</label><input type="color" id="uBg" class="insp-input" style="height:31px;padding:2px;" value="' + esc(ed.bgColor || "#2563eb") + '"></div>' +
              '<div><label class="insp-label">Text</label><input type="color" id="uText" class="insp-input" style="height:31px;padding:2px;" value="' + esc(ed.textColor || "#ffffff") + '"></div>' +
              '<div><label class="insp-label">Border</label><input type="color" id="uBorder" class="insp-input" style="height:31px;padding:2px;" value="' + esc(ed.borderColor || "#60a5fa") + '"></div>' +
              '<div><label class="insp-label">Radius px</label><input type="number" id="uRadius" class="insp-input" value="' + esc(ed.radius != null ? ed.radius : 10) + '"></div>' +
              '<div><label class="insp-label">Size</label><select id="uSize" class="insp-select"><option value="sm"' + (ed.size === "sm" ? " selected" : "") + '>sm</option><option value="md"' + (ed.size === "md" ? " selected" : "") + '>md</option><option value="lg"' + (ed.size === "lg" ? " selected" : "") + '>lg</option></select></div>' +
            "</div>" +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
              '<div><label class="insp-label">✨ SVG Icon</label><select id="uSvgIcon" class="insp-select">' +
                [["wand","🪄 Magic / ComfyUI"],["play","▶ Play / Run"],["bolt","⚡ Bolt / Compile"],["brain","🧠 R1 / AI"],["shield","🛡️ Security"],["save","💾 Save / Download"],["plus","➕ Add"],["gear","⚙️ Settings"]].map(function (p) {
                  return '<option value="' + p[0] + '"' + ((ed.svgIcon || "wand") === p[0] ? " selected" : "") + '>' + p[1] + "</option>";
                }).join("") +
              "</select></div>" +
              '<div><label class="insp-label">🎨 SVG Style</label><select id="uSvgStyle" class="insp-select">' +
                [["glossy","✨ Glossy 3D"],["neon","🌟 Neon Glow"],["glass","🪟 Glassmorphism"],["flat","📐 Flat Modern"]].map(function (p) {
                  return '<option value="' + p[0] + '"' + ((ed.svgStyle || "glossy") === p[0] ? " selected" : "") + '>' + p[1] + "</option>";
                }).join("") +
              "</select></div>" +
            "</div>" +
            '<div><label class="insp-label">🖼️ Image / SVG URL (PNG/JPG/WebP/SVG)</label>' +
              '<div style="display:flex;gap:5px;margin-bottom:4px;">' +
                '<input id="uImgUrl" class="insp-input" value="' + esc(ed.imageUrl) + '" placeholder="/saves/ui_assets/...">'+
                '<select id="uAssetPick" class="insp-select" style="max-width:160px;">' + assetOptions + "</select>" +
              "</div>" +
              '<input type="file" id="uImgUpload" accept="image/*" class="insp-input" style="font-size:11px;">' +
            "</div>" +
            '<div><label class="insp-label">🤖 Linked Local Model (Auto-wired on canvas &amp; AI CRUD)</label>' +
              '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
                '<select id="uLinkedModel" class="insp-select" style="flex:1;">' + getLocalModelOptions(ed.linkedModelId || "") + "</select>" +
                '<button type="button" id="btnUiAiCrud" class="bp-btn purple" style="padding:4px 9px;font-size:11px;">🤖 Design with Local AI</button>' +
              "</div>" +
              '<input id="uAiInstruction" class="insp-input" style="margin-top:4px;" placeholder="e.g. Turn this into an emerald-green neon mobile start button...">'+
            "</div>" +
            '<div><label class="insp-label">🎨 ComfyUI Image Prompt (Optional)</label>' +
              '<div style="display:flex;gap:5px;">' +
                '<input id="uComfyPrompt" class="insp-input" value="' + esc(ed.comfyPrompt) + '" placeholder="glossy emerald button icon, clean 2D UI">' +
                '<button type="button" id="btnUiPingComfy" class="bp-btn amber" style="padding:4px 8px;font-size:11px;">🎨 ComfyUI</button>' +
              "</div>" +
            "</div>" +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
              '<div><label class="insp-label">⚡ Action / Binding</label><input id="uAction" class="insp-input" value="' + esc(ed.action) + '" placeholder="POST /api/..."></div>' +
              '<div><label class="insp-label">Notes</label><input id="uNotes" class="insp-input" value="' + esc(ed.notes) + '" placeholder="Short description"></div>' +
            "</div>" +
            '<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:4px;">' +
              '<button type="button" id="btnGenSaveSvg" class="bp-btn amber">✨ Generate &amp; Save SVG (.svg)</button>' +
              '<button type="button" id="btnSaveUiComp" class="bp-btn green">💾 Save Component (CRUD)</button>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    var updatePreview = function () {
      var pv = document.getElementById("uiLivePreviewBox");
      if (pv) pv.innerHTML = renderLiveComponentHtml(readFormDraft(), false);
    };
    ["uKind", "uLabel", "uPlaceholder", "uBg", "uText", "uBorder", "uRadius", "uSize", "uImgUrl"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("input", updatePreview);
      if (el) el.addEventListener("change", updatePreview);
    });

    document.getElementById("uAssetPick").onchange = function (e) {
      if (e.target.value) { document.getElementById("uImgUrl").value = e.target.value; updatePreview(); }
    };

    document.getElementById("uImgUpload").onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        fetch(apiBase + "/api/ui-builder/upload", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: f.name, dataUrl: fr.result })
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (d && d.ok && d.asset) {
            assets = d.assets || assets;
            document.getElementById("uImgUrl").value = d.asset.url;
            updatePreview();
            toast("🖼️ Image uploaded: " + d.asset.origName);
          } else {
            toast("⚠️ " + ((d && d.error) || "Upload failed"));
          }
        });
      };
      fr.readAsDataURL(f);
    };

    document.getElementById("btnUiPingComfy").onclick = function () {
      if (!global.BP_API_STUDIO) return;
      toast("🎨 Checking ComfyUI (127.0.0.1:8188)...");
      global.BP_API_STUDIO.pingApiById("API_COMFYUI_LOCAL").then(function (d) {
        if (d && d.ok) toast("✅ " + d.detail + " — Run workflows via 🔌 API & Local AI!");
        else toast("⚠️ ComfyUI appears offline (127.0.0.1:8188).");
      });
    };

    var btnReset = document.getElementById("btnUiResetForm");
    if (btnReset) btnReset.onclick = function () { editingId = null; renderModal(); };

    document.getElementById("btnGenSaveSvg").onclick = function () {
      var draft = readFormDraft();
      var fname = ((draft.id || draft.name || ("btn_" + Date.now())).toLowerCase().replace(/[^a-z0-9_-]/g, "_")) + ".svg";
      fetch(apiBase + "/api/ui-builder/export-svg", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({}, draft, { name: fname }))
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok && d.asset) {
          assets = d.assets || assets;
          document.getElementById("uImgUrl").value = d.asset.url + "?v=" + Date.now();
          updatePreview();
          toast("✨ SVG generated and saved: " + d.asset.relPath);
        }
      });
    };

    document.getElementById("btnSaveUiComp").onclick = function () {
      var draft = readFormDraft();
      if (!draft.name && !draft.label) { toast("⚠️ Enter a component name or label!"); return; }
      fetch(apiBase + "/api/ui-builder", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft)
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok) {
          components = d.components || components;
          editingId = null;
          renderModal();
          toast("✅ UI component saved: " + d.component.id);
        }
      });
    };

    var btnSyncAll = document.getElementById("btnSyncAllAssetsToCanvas");
    if (btnSyncAll) {
      btnSyncAll.onclick = function () {
        if (!global.BP_UML_STUDIO) return;
        var st = global.BP_UML_STUDIO.getState();
        var added = 0;
        assets.forEach(function (a, i) {
          var nid = "ASSET_" + a.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_]/g, "_").toUpperCase().slice(0, 20);
          if (!st.nodes.some(function (n) { return n.id === nid; })) {
            st.nodes.push({
              id: nid,
              title: "🖼️ " + a.name,
              layer: "ui",
              status: "done",
              color: "#A855F7",
              x: 40 + (i % 4) * 250,
              y: 420 + Math.floor(i / 4) * 165,
              file: a.relPath,
              thumbUrl: a.url,
              summary: "Generated image / SVG asset (" + Math.round((a.size || 0) / 1024 * 10) / 10 + " KB)"
            });
            added++;
          }
        });
        global.BP_UML_STUDIO.setState(st);
        toast("🖼️ Added " + added + " image/SVG asset(s) to canvas as nodes!");
      };
    }

    var btnAiCrud = document.getElementById("btnUiAiCrud");
    if (btnAiCrud) {
      btnAiCrud.onclick = function () {
        var modelId = document.getElementById("uLinkedModel").value || "API_OLLAMA_CODER";
        var instr = document.getElementById("uAiInstruction").value.trim() || "Restyle this UI component for a sleek dark-mode mobile experience.";
        if (!global.BP_API_STUDIO) return;
        toast("🤖 Local model (" + modelId + ") is designing the component...");
        var draft = readFormDraft();
        var prompt = "Return valid JSON ONLY (no markdown). Fields: label, bgColor (#hex), textColor (#hex), borderColor (#hex), radius (number), svgStyle (glossy|neon|glass|flat), notes.\nCurrent: " + JSON.stringify(draft) + "\nRequest: " + instr;
        global.BP_API_STUDIO.runApiById(modelId, prompt).then(function (res) {
          if (!res || !res.ok) { toast("⚠️ Local model did not respond: " + ((res && res.error) || "Error")); return; }
          var raw = res.finalAnswer || res.outputText || "";
          var m = raw.match(/\{[\s\S]*\}/);
          if (m) {
            try {
              var patch = JSON.parse(m[0]);
              if (patch.label) document.getElementById("uLabel").value = patch.label;
              if (patch.bgColor) document.getElementById("uBg").value = patch.bgColor;
              if (patch.textColor) document.getElementById("uText").value = patch.textColor;
              if (patch.borderColor) document.getElementById("uBorder").value = patch.borderColor;
              if (patch.radius != null) document.getElementById("uRadius").value = patch.radius;
              if (patch.svgStyle && document.getElementById("uSvgStyle")) document.getElementById("uSvgStyle").value = patch.svgStyle;
              if (patch.notes) document.getElementById("uNotes").value = patch.notes;
              updatePreview();
              toast("✅ Local AI (" + modelId + ") updated the component! Click Save or Generate SVG.");
              return;
            } catch (e) {}
          }
          toast("🤖 AI response received (could not parse JSON).");
        });
      };
    }

    box.querySelectorAll("[data-file-node]").forEach(function (b) {
      b.onclick = function () {
        var url = b.getAttribute("data-file-node");
        var a = assets.find(function (x) { return x.url === url; });
        if (!a || !global.BP_UML_STUDIO) return;
        var st = global.BP_UML_STUDIO.getState();
        var nid = "FILE_" + a.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_]/g, "_").toUpperCase().slice(0, 18);
        if (!st.nodes.some(function (n) { return n.id === nid; })) {
          st.nodes.push({
            id: nid, title: (a.isImage ? "🖼️ " : "📄 ") + a.name, layer: "ui", status: "done", color: "#38BDF8",
            x: 80 + (st.nodes.length % 4) * 70, y: 380 + (st.nodes.length % 3) * 70,
            file: a.relPath, thumbUrl: a.isImage ? a.url : "", summary: "Disk asset (" + a.source + ")"
          });
          global.BP_UML_STUDIO.setState(st);
        }
        toast("➕ Added file to canvas as node: " + a.name);
      };
    });
    box.querySelectorAll("[data-file-wire-ai]").forEach(function (b) {
      b.onclick = function () {
        var url = b.getAttribute("data-file-wire-ai");
        var a = assets.find(function (x) { return x.url === url; });
        if (!a || !global.BP_UML_STUDIO) return;
        var st = global.BP_UML_STUDIO.getState();
        var nid = "FILE_" + a.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_]/g, "_").toUpperCase().slice(0, 18);
        if (!st.nodes.some(function (n) { return n.id === nid; })) {
          st.nodes.push({
            id: nid, title: (a.isImage ? "🖼️ " : "📄 ") + a.name, layer: "ui", status: "done", color: "#A855F7",
            x: 80 + (st.nodes.length % 4) * 70, y: 380 + (st.nodes.length % 3) * 70,
            file: a.relPath, thumbUrl: a.isImage ? a.url : "", summary: "File linked to local AI"
          });
        }
        var targetModel = a.isImage ? "API_OLLAMA_VISION" : "API_DEEPSEEK_R1";
        ensureModelNodeAndWire(st, nid, targetModel);
        global.BP_UML_STUDIO.setState(st);
        toast("🤖 Wired " + a.name + " → " + targetModel + " on canvas!");
      };
    });
    box.querySelectorAll("[data-file-use]").forEach(function (b) {
      b.onclick = function () {
        var url = b.getAttribute("data-file-use");
        var a = assets.find(function (x) { return x.url === url; });
        if (!a) return;
        document.getElementById("uKind").value = a.name.endsWith(".svg") ? "button" : "image";
        document.getElementById("uName").value = a.name;
        document.getElementById("uLabel").value = a.name.replace(/\.[^.]+$/, "");
        document.getElementById("uImgUrl").value = a.url;
        updatePreview();
        toast("✏️ Loaded file into editor form!");
      };
    });
    box.querySelectorAll("[data-file-del]").forEach(function (b) {
      b.onclick = function () {
        var fname = b.getAttribute("data-file-del");
        fetch(apiBase + "/api/ui-builder/asset/" + encodeURIComponent(fname), { method: "DELETE" })
          .then(function (r) { return r.json(); }).then(function (d) {
            if (d && d.ok) { assets = d.assets || []; renderModal(); toast("🗑️ File deleted: " + fname); }
          });
      };
    });

    box.querySelectorAll("[data-ui-flt]").forEach(function (b) {
      b.onclick = function () { filterKind = b.getAttribute("data-ui-flt"); renderModal(); };
    });
    box.querySelectorAll("[data-ui-svg]").forEach(function (b) {
      b.onclick = function () {
        var c = getComponentById(b.getAttribute("data-ui-svg"));
        if (!c) return;
        var fname = (c.id || "button").toLowerCase() + ".svg";
        fetch(apiBase + "/api/ui-builder/export-svg", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(Object.assign({}, c, { name: fname }))
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (d && d.ok && d.asset && d.asset.svg) {
            var blob = new Blob([d.asset.svg], { type: "image/svg+xml;charset=utf-8" });
            var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fname; a.click();
            toast("⬇️ SVG downloaded & saved to disk: " + d.asset.relPath);
          }
        });
      };
    });
    box.querySelectorAll("[data-ui-edit]").forEach(function (b) {
      b.onclick = function () { editingId = b.getAttribute("data-ui-edit"); renderModal(); };
    });
    box.querySelectorAll("[data-ui-node]").forEach(function (b) {
      b.onclick = function () {
        var c = getComponentById(b.getAttribute("data-ui-node"));
        if (c) addComponentNodeToCanvas(c);
      };
    });
    box.querySelectorAll("[data-ui-dup]").forEach(function (b) {
      b.onclick = function () {
        var c = getComponentById(b.getAttribute("data-ui-dup"));
        if (!c) return;
        var copy = Object.assign({}, c, { id: c.id + "_COPY_" + Date.now().toString().slice(-3), name: c.name + " (Copy)" });
        fetch(apiBase + "/api/ui-builder", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(copy)
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (d && d.ok) { components = d.components || components; renderModal(); toast("📄 Component duplicated!"); }
        });
      };
    });
    box.querySelectorAll("[data-ui-del]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-ui-del");
        fetch(apiBase + "/api/ui-builder/component/" + encodeURIComponent(id), { method: "DELETE" })
          .then(function (r) { return r.json(); }).then(function (d) {
            if (d && d.ok) { components = d.components || []; if (editingId === id) editingId = null; renderModal(); toast("🗑️ Component deleted: " + id); }
          });
      };
    });
  }

  function openModal(optEditId) {
    var ov = document.getElementById("uiBuilderOverlay");
    if (!ov) return;
    if (optEditId) editingId = optEditId;
    ov.classList.add("open");
    fetchAll().then(renderModal);
  }

  if (typeof document !== "undefined") {
    window.addEventListener("DOMContentLoaded", function () {
      fetchAll();
      var btnOpen = document.getElementById("btnUiBuilder");
      var btnClose = document.getElementById("btnCloseUiBuilder");
      if (btnOpen) btnOpen.onclick = function () { openModal(null); };
      if (btnClose) btnClose.onclick = function () { document.getElementById("uiBuilderOverlay").classList.remove("open"); };
    });
  }

  global.BP_UI_BUILDER = {
    openModal: openModal,
    fetchAll: fetchAll,
    getAssets: function () { return assets; },
    getComponentById: getComponentById,
    renderLiveComponentHtml: renderLiveComponentHtml
  };
})(typeof window !== "undefined" ? window : globalThis);
