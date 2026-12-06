// BlueprintUMLDiagram — Custom API, Local Ollama & ComfyUI Manager + Live Runner UI
(function (global) {
  "use strict";

  var apis = [];
  var apiBase = (typeof location !== "undefined" && location.protocol === "file:") ? "http://127.0.0.1:4173" : "";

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

  function fetchApis() {
    return fetch(apiBase + "/api/runners").then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok && Array.isArray(d.apis)) apis = d.apis;
      return apis;
    }).catch(function () {
      return apis;
    });
  }

  function getApiById(id) {
    return apis.find(function (a) { return a.id === id; }) || null;
  }

  function runApiById(apiId, promptText, extraAction) {
    var body = { apiId: apiId, input: { prompt: promptText || "" } };
    if (extraAction) body.input.action = extraAction;
    return fetch(apiBase + "/api/runners/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json(); });
  }

  function pingApiById(apiId) {
    return fetch(apiBase + "/api/runners/ping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apiId: apiId })
    }).then(function (r) { return r.json(); });
  }

  function addApiNodeToCanvas(apiCfg) {
    if (!global.BP_UML_STUDIO) return;
    var st = global.BP_UML_STUDIO.getState();
    var nodeId = apiCfg.id;
    var existing = st.nodes.find(function (n) { return n.id === nodeId; });
    if (existing) {
      toast("ℹ️ This API node is already on the canvas: " + nodeId);
      return;
    }
    var col = apiCfg.kind === "ollama" ? "#A855F7" : (apiCfg.kind === "comfyui" ? "#F97316" : "#22C55E");
    st.nodes.push({
      id: nodeId,
      title: apiCfg.name,
      layer: "api",
      status: "done",
      color: col,
      x: 360 + (st.nodes.length % 4) * 60,
      y: 260 + (st.nodes.length % 3) * 50,
      file: apiCfg.baseUrl + (apiCfg.endpoint || ""),
      apiId: apiCfg.id,
      apiKind: apiCfg.kind,
      summary: (apiCfg.model ? ("Model: " + apiCfg.model + " · ") : "") + (apiCfg.notes || "Runnable Custom API node.")
    });
    global.BP_UML_STUDIO.setState(st);
    toast("➕ Added runnable API node to canvas: " + nodeId);
  }

  function renderModal(editingApi) {
    var box = document.getElementById("apiManagerBody");
    if (!box) return;
    var ed = editingApi || {
      id: "", name: "", kind: "ollama", baseUrl: "http://127.0.0.1:11434", endpoint: "/api/generate",
      method: "POST", model: "qwen2.5-coder:7b", keepAlive: "5m", vramFit: "", systemPrompt: "",
      options: { temperature: 0, num_ctx: 8192, num_predict: 2048, seed: 42 },
      defaultPrompt: "", notes: ""
    };
    var edOpt = ed.options || {};

    var presetBar =
      '<div class="tree-card" style="margin-bottom:10px;border-color:#38bdf8;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
        '<div><strong style="font-size:12.5px;color:#bae6fd;">🎯 Apply Project-Specific RTX 4060 8GB Model Profile</strong>' +
        '<div style="font-size:11px;color:#94a3b8;">Configure all local Ollama models (DeepSeek R1, Qwen2.5-Coder, Qwen3, VL, 1.7B, 14B) + ComfyUI for your project in one click!</div></div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
          '<button type="button" class="bp-btn purple" data-apply-preset="game_2d" style="padding:4px 9px;font-size:11px;">🎮 Game &amp; 2D Engine</button>' +
          '<button type="button" class="bp-btn cyan" data-apply-preset="web_fullstack" style="padding:4px 9px;font-size:11px;">🌐 Web / Full-Stack</button>' +
          '<button type="button" class="bp-btn amber" data-apply-preset="comfy_frontend" style="padding:4px 9px;font-size:11px;">🎨 ComfyUI Frontend</button>' +
          '<button type="button" class="bp-btn green" data-apply-preset="ultra_fast" style="padding:4px 9px;font-size:11px;">⚡ Ultra Fast</button>' +
        "</div>" +
      "</div>";

    var cardsHtml = apis.map(function (a) {
      var badgeCol = a.kind === "ollama" ? "#a855f7" : (a.kind === "comfyui" ? "#f97316" : (a.kind === "openai_compat" ? "#38bdf8" : "#22c55e"));
      var opt = a.options || {};
      var specTxt = a.kind === "ollama"
        ? ("temp:" + (opt.temperature != null ? opt.temperature : 0) + " · ctx:" + (opt.num_ctx || 8192) + " · maxTok:" + (opt.num_predict || 2048) + " · keep:" + (a.keepAlive || "5m"))
        : (a.kind === "comfyui" ? ("steps:" + (opt.steps || 4) + " · cfg:" + (opt.cfg || 1) + " · " + (opt.width || 768) + "x" + (opt.height || 768)) : "");
      return '<div class="tree-card" style="margin-bottom:8px;border-color:' + badgeCol + ';">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">' +
          '<div>' +
            '<span class="q-badge" style="background:' + badgeCol + ';color:#0f172a;margin-right:6px;">' + esc(a.kind.toUpperCase()) + "</span>" +
            '<strong style="font-size:13px;">' + esc(a.name) + "</strong>" +
            (a.vramFit ? (' <span style="font-size:10.5px;color:#fde047;">[' + esc(a.vramFit) + "]</span>") : "") +
            '<div style="font-size:11px;color:#94a3b8;font-family:Consolas,monospace;">' + esc(a.method + " " + a.baseUrl + a.endpoint) + (a.model ? (" · " + esc(a.model)) : "") + (specTxt ? (" · " + esc(specTxt)) : "") + "</div>" +
          "</div>" +
          '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
            '<button type="button" class="bp-btn cyan" data-api-ping="' + esc(a.id) + '" style="padding:3px 8px;font-size:11px;">🩺 Ping</button>' +
            '<button type="button" class="bp-btn green" data-api-run="' + esc(a.id) + '" style="padding:3px 8px;font-size:11px;">▶ Run</button>' +
            '<button type="button" class="bp-btn purple" data-api-node="' + esc(a.id) + '" style="padding:3px 8px;font-size:11px;">➕ Add to Canvas</button>' +
            (a.kind === "comfyui" ? '<button type="button" class="bp-btn amber" data-api-free="' + esc(a.id) + '" style="padding:3px 8px;font-size:11px;">🧹 Free VRAM</button>' : "") +
            (a.kind === "ollama" ? '<button type="button" class="bp-btn amber" data-api-unload="' + esc(a.id) + '" style="padding:3px 8px;font-size:11px;">🧹 Unload Model</button>' : "") +
            '<button type="button" class="bp-btn" data-api-edit="' + esc(a.id) + '" style="padding:3px 7px;font-size:11px;">✏️</button>' +
            '<button type="button" class="bp-btn red" data-api-del="' + esc(a.id) + '" style="padding:3px 7px;font-size:11px;">🗑️</button>' +
          "</div>" +
        "</div>" +
        '<div style="display:flex;gap:6px;align-items:center;">' +
          '<input class="insp-input" data-api-prompt="' + esc(a.id) + '" value="' + esc(a.defaultPrompt || "") + '" placeholder="Enter a prompt or JSON body and click ▶ Run...">' +
        "</div>" +
        '<pre data-api-out="' + esc(a.id) + '" style="display:none;margin:6px 0 0;background:#070d19;border:1px solid #334155;border-radius:6px;padding:7px;font-size:11px;color:#86efac;max-height:160px;overflow:auto;white-space:pre-wrap;"></pre>' +
      "</div>";
    }).join("");

    box.innerHTML =
      presetBar +
      '<div class="tree-grid">' +
        '<div>' +
          '<h3 class="sec-title green">⚡ Registered Local Models &amp; Custom APIs (' + apis.length + ')</h3>' +
          (cardsHtml || '<div class="q-meta">No APIs registered yet.</div>') +
        "</div>" +
        '<div class="tree-card">' +
          '<h3 class="sec-title cyan">' + (ed.id ? ("✏️ Edit API: " + esc(ed.id)) : "➕ Add Custom API / Local Model") + "</h3>" +
          '<div style="display:flex;flex-direction:column;gap:7px;">' +
            '<div><label class="insp-label">API Type</label>' +
              '<select id="fApiKind" class="insp-select">' +
                '<option value="ollama"' + (ed.kind === "ollama" ? " selected" : "") + '>🦙 Ollama (Local LLM — 127.0.0.1:11434)</option>' +
                '<option value="comfyui"' + (ed.kind === "comfyui" ? " selected" : "") + '>🎨 ComfyUI (Local Image Gen — 127.0.0.1:8188)</option>' +
                '<option value="openai_compat"' + (ed.kind === "openai_compat" ? " selected" : "") + '>🤖 OpenAI-Compatible API (LM Studio / vLLM / Gemini)</option>' +
                '<option value="custom_http"' + (ed.kind === "custom_http" ? " selected" : "") + '>🔌 Custom REST / HTTP Webhook API</option>' +
              "</select></div>" +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">' +
              '<div><label class="insp-label">ID (No spaces)</label><input id="fApiId" class="insp-input" value="' + esc(ed.id) + '" placeholder="API_MY_MODEL"></div>' +
              '<div><label class="insp-label">Display Name</label><input id="fApiName" class="insp-input" value="' + esc(ed.name) + '" placeholder="e.g. Ollama Qwen 9B"></div>' +
            "</div>" +
            '<div style="display:grid;grid-template-columns:1fr 140px 84px;gap:6px;">' +
              '<div><label class="insp-label">Base URL</label><input id="fApiBase" class="insp-input" value="' + esc(ed.baseUrl) + '" placeholder="http://127.0.0.1:11434"></div>' +
              '<div><label class="insp-label">Endpoint</label><input id="fApiEp" class="insp-input" value="' + esc(ed.endpoint) + '" placeholder="/api/generate"></div>' +
              '<div><label class="insp-label">Method</label><select id="fApiMethod" class="insp-select"><option' + (ed.method === "POST" ? " selected" : "") + '>POST</option><option' + (ed.method === "GET" ? " selected" : "") + '>GET</option></select></div>' +
            "</div>" +
            '<div><label class="insp-label">Model Name (Optional)</label><input id="fApiModel" class="insp-input" value="' + esc(ed.model) + '" placeholder="qwen2.5-coder:7b / deepseek-r1:8b / flux1-schnell-fp8.safetensors"></div>' +
            '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;">' +
              '<div><label class="insp-label">Temp</label><input id="fApiTemp" type="number" step="0.05" class="insp-input" value="' + esc(edOpt.temperature != null ? edOpt.temperature : 0) + '"></div>' +
              '<div><label class="insp-label">num_ctx</label><input id="fApiCtx" type="number" step="512" class="insp-input" value="' + esc(edOpt.num_ctx || 8192) + '"></div>' +
              '<div><label class="insp-label">max_tok</label><input id="fApiMaxTok" type="number" step="256" class="insp-input" value="' + esc(edOpt.num_predict || 2048) + '"></div>' +
              '<div><label class="insp-label">keep_alive</label><input id="fApiKeep" class="insp-input" value="' + esc(ed.keepAlive || "5m") + '"></div>' +
            "</div>" +
            '<div><label class="insp-label">Project System Prompt (Model Behavior Rules)</label><textarea id="fApiSys" class="insp-textarea" style="min-height:54px;">' + esc(ed.systemPrompt || "") + "</textarea></div>" +
            '<div><label class="insp-label">Default Prompt / Test Input</label><textarea id="fApiPrompt" class="insp-textarea" style="min-height:50px;">' + esc(ed.defaultPrompt) + "</textarea></div>" +
            '<div><label class="insp-label">Notes / Description</label><input id="fApiNotes" class="insp-input" value="' + esc(ed.notes) + '" placeholder="What is this profile used for?"></div>' +
            '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">' +
              '<button type="button" id="btnSaveCustomApi" class="bp-btn green">💾 Save API</button>' +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    document.getElementById("fApiKind").onchange = function (e) {
      var k = e.target.value;
      if (k === "ollama") {
        document.getElementById("fApiBase").value = "http://127.0.0.1:11434";
        document.getElementById("fApiEp").value = "/api/generate";
      } else if (k === "comfyui") {
        document.getElementById("fApiBase").value = "http://127.0.0.1:8188";
        document.getElementById("fApiEp").value = "/prompt";
      } else if (k === "openai_compat") {
        document.getElementById("fApiBase").value = "http://127.0.0.1:1234";
        document.getElementById("fApiEp").value = "/v1/chat/completions";
      }
    };

    box.querySelectorAll("[data-apply-preset]").forEach(function (b) {
      b.onclick = function () {
        var pid = b.getAttribute("data-apply-preset");
        fetch(apiBase + "/api/runners/apply-preset", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ presetId: pid })
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (d && d.ok) {
            apis = d.apis || apis;
            renderModal(null);
            toast("🎯 Project profile applied: " + (d.preset && d.preset.label));
          }
        });
      };
    });

    document.getElementById("btnSaveCustomApi").onclick = function () {
      var payload = {
        id: document.getElementById("fApiId").value.trim(),
        name: document.getElementById("fApiName").value.trim(),
        kind: document.getElementById("fApiKind").value,
        baseUrl: document.getElementById("fApiBase").value.trim(),
        endpoint: document.getElementById("fApiEp").value.trim() || "/",
        method: document.getElementById("fApiMethod").value,
        model: document.getElementById("fApiModel").value.trim(),
        keepAlive: document.getElementById("fApiKeep").value.trim() || "5m",
        systemPrompt: document.getElementById("fApiSys").value.trim(),
        options: {
          temperature: Number(document.getElementById("fApiTemp").value) || 0,
          num_ctx: Number(document.getElementById("fApiCtx").value) || 8192,
          num_predict: Number(document.getElementById("fApiMaxTok").value) || 2048,
          seed: 42
        },
        defaultPrompt: document.getElementById("fApiPrompt").value,
        notes: document.getElementById("fApiNotes").value.trim()
      };
      if (!payload.baseUrl) { toast("⚠️ Base URL is required!"); return; }
      fetch(apiBase + "/api/runners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok) {
          apis = d.apis || apis;
          renderModal(null);
          toast("✅ Custom API saved: " + d.api.id);
        } else {
          toast("⚠️ Error: " + ((d && d.error) || "Failed to save"));
        }
      }).catch(function () { toast("⚠️ Server unreachable (run node server.js)."); });
    };

    box.querySelectorAll("[data-api-ping]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-api-ping");
        var out = box.querySelector('[data-api-out="' + id + '"]');
        out.style.display = "block"; out.style.color = "#bae6fd";
        out.textContent = "🩺 Checking connection...";
        pingApiById(id).then(function (d) {
          out.style.color = d.ok ? "#86efac" : "#fca5a5";
          out.textContent = d.ok
            ? ("✅ " + d.detail + " (" + d.latencyMs + "ms)" + (d.models ? ("\nModels: " + d.models.join(", ")) : ""))
            : ("❌ Connection failed: " + (d.error || ("HTTP " + d.status)));
        }).catch(function (e) { out.style.color = "#fca5a5"; out.textContent = "❌ " + e.message; });
      };
    });

    box.querySelectorAll("[data-api-run]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-api-run");
        var inp = box.querySelector('[data-api-prompt="' + id + '"]');
        var out = box.querySelector('[data-api-out="' + id + '"]');
        out.style.display = "block"; out.style.color = "#fef08a";
        out.textContent = "⏳ Running...";
        runApiById(id, inp ? inp.value : "").then(function (d) {
          out.style.color = d.ok ? "#86efac" : "#fca5a5";
          out.textContent = d.ok
            ? ("✅ HTTP " + d.status + " (" + d.latencyMs + "ms)\n\n" + (d.outputText || "(empty response)"))
            : ("❌ Error: " + (d.error || ("HTTP " + d.status)));
        }).catch(function (e) { out.style.color = "#fca5a5"; out.textContent = "❌ " + e.message; });
      };
    });

    box.querySelectorAll("[data-api-free]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-api-free");
        runApiById(id, "", "free_vram").then(function (d) {
          toast(d.ok ? "🧹 ComfyUI VRAM freed!" : ("❌ " + (d.error || "Error")));
        });
      };
    });

    box.querySelectorAll("[data-api-unload]").forEach(function (b) {
      b.onclick = function () {
        var a = getApiById(b.getAttribute("data-api-unload"));
        if (!a) return;
        fetch(apiBase + "/api/runners/unload-ollama", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ baseUrl: a.baseUrl, model: a.model })
        }).then(function (r) { return r.json(); }).then(function (d) {
          toast(d.ok ? ("🧹 Ollama VRAM unloaded (" + a.model + ")") : ("❌ " + (d.error || "Error")));
        });
      };
    });

    box.querySelectorAll("[data-api-node]").forEach(function (b) {
      b.onclick = function () {
        var a = getApiById(b.getAttribute("data-api-node"));
        if (a) addApiNodeToCanvas(a);
      };
    });

    box.querySelectorAll("[data-api-edit]").forEach(function (b) {
      b.onclick = function () {
        var a = getApiById(b.getAttribute("data-api-edit"));
        if (a) renderModal(a);
      };
    });

    box.querySelectorAll("[data-api-del]").forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-api-del");
        fetch(apiBase + "/api/runners/" + encodeURIComponent(id), { method: "DELETE" })
          .then(function (r) { return r.json(); }).then(function (d) {
            if (d && d.ok) { apis = d.apis || []; renderModal(null); toast("🗑️ API deleted: " + id); }
          });
      };
    });
  }

  function openModal() {
    var ov = document.getElementById("apiManagerOverlay");
    if (!ov) return;
    ov.classList.add("open");
    fetchApis().then(function () { renderModal(null); });
  }

  if (typeof document !== "undefined") {
    window.addEventListener("DOMContentLoaded", function () {
      fetchApis();
      var btnOpen = document.getElementById("btnApiManager");
      var btnClose = document.getElementById("btnCloseApiManager");
      if (btnOpen) btnOpen.onclick = openModal;
      if (btnClose) btnClose.onclick = function () {
        document.getElementById("apiManagerOverlay").classList.remove("open");
      };
    });
  }

  global.BP_API_STUDIO = {
    openModal: openModal,
    fetchApis: fetchApis,
    getApiById: getApiById,
    runApiById: runApiById,
    pingApiById: pingApiById
  };
})(typeof window !== "undefined" ? window : globalThis);
