// BlueprintUMLDiagram — Custom API, Local Ollama & ComfyUI Runner Engine (RTX 4060 8GB Tuned)
// Handles CORS-free proxying, CRUD persistence (saves/blueprint/custom_apis.json), project-specific model tuning,
// <think> parsing, health checks, and safe VRAM handoff.
"use strict";

const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

const PROJECT_PRESETS = {
  game_2d: {
    id: "game_2d",
    label: "🎮 Game & 2D Engine (RTX 4060 8GB)",
    systemSuffix: "Rules: 100% offline, zero CDN, modular IC design, add without touching Working System Shield (🟢), write deterministic tests.",
    ctxCoder: 8192,
    ctxReason: 8192,
    tempCoder: 0.0,
    tempReason: 0.15,
    comfySteps: 4,
    comfySize: 768
  },
  web_fullstack: {
    id: "web_fullstack",
    label: "🌐 Web / Full-Stack & API",
    systemSuffix: "Rules: Keep Backend API and Frontend UI business rules in sync, mask secrets, make atomic changes, and write smoke tests.",
    ctxCoder: 8192,
    ctxReason: 8192,
    tempCoder: 0.0,
    tempReason: 0.1,
    comfySteps: 4,
    comfySize: 768
  },
  comfy_frontend: {
    id: "comfy_frontend",
    label: "🎨 ComfyUI Frontend & Visual Studio",
    systemSuffix: "Rules: Design UI components (buttons, images, cards) for mobile/tablet responsiveness; unload Ollama VRAM before ComfyUI and call /free afterward.",
    ctxCoder: 6144,
    ctxReason: 6144,
    tempCoder: 0.05,
    tempReason: 0.2,
    comfySteps: 4,
    comfySize: 1024
  },
  ultra_fast: {
    id: "ultra_fast",
    label: "⚡ Ultra Fast / Low VRAM Mode",
    systemSuffix: "Rules: Keep responses very short, immediately actionable, and fast.",
    ctxCoder: 4096,
    ctxReason: 4096,
    tempCoder: 0.0,
    tempReason: 0.1,
    comfySteps: 4,
    comfySize: 512
  }
};

function makeDefaultApis(presetId) {
  const pr = PROJECT_PRESETS[presetId] || PROJECT_PRESETS.game_2d;
  const sysBase = pr.systemSuffix;
  return [
    {
      id: "API_DEEPSEEK_R1",
      name: "🧠 DeepSeek R1 8B (Architecture & Consistency Auditor)",
      role: "architect_audit",
      vramFit: "5.2 GB · 100% GPU (RTX 4060)",
      kind: "ollama",
      baseUrl: "http://127.0.0.1:11434",
      endpoint: "/api/generate",
      method: "POST",
      model: "deepseek-r1:8b",
      keepAlive: "5m",
      systemPrompt: "You are a senior software architect and security auditor. Identify disconnections, contradictions, and risks in the Mermaid diagram in concise bullet points. " + sysBase,
      headers: {},
      options: { temperature: pr.tempReason, top_p: 0.9, repeat_penalty: 1.08, seed: 42, num_ctx: pr.ctxReason, num_predict: 4096 },
      defaultPrompt: "Are there any contradictions, disconnected nodes, or security vulnerabilities in the current Blueprint architecture? Audit in concise bullet points.",
      notes: "Installed · Architecture audit, consistency, and security analysis."
    },
    {
      id: "API_OLLAMA_CODER",
      name: "🦙 Qwen2.5-Coder 7B (Primary Fast Coder)",
      role: "fast_coder",
      vramFit: "4.7 GB · 100% GPU (RTX 4060)",
      kind: "ollama",
      baseUrl: "http://127.0.0.1:11434",
      endpoint: "/api/generate",
      method: "POST",
      model: "qwen2.5-coder:7b",
      keepAlive: "5m",
      systemPrompt: "You are a deterministic code generator. Write only clean, bug-free code that preserves existing shielded systems. " + sysBase,
      headers: {},
      options: { temperature: pr.tempCoder, top_p: 0.9, repeat_penalty: 1.05, seed: 42, num_ctx: pr.ctxCoder, num_predict: 2048 },
      defaultPrompt: "Write a 3-line JS hello world function.",
      notes: "Installed · Primary IC coding model (0 cloud tokens)."
    },
    {
      id: "API_OLLAMA_LOGIC",
      name: "⚡ Qwen3 8B (Complex Debug & 3-Strike Escalation)",
      role: "logic_escalation",
      vramFit: "5.2 GB · 100% GPU (RTX 4060)",
      kind: "ollama",
      baseUrl: "http://127.0.0.1:11434",
      endpoint: "/api/generate",
      method: "POST",
      model: "qwen3:8b",
      keepAlive: "5m",
      systemPrompt: "You are an expert in complex debugging and root-cause analysis. Identify the root cause and propose a safe single-step fix. " + sysBase,
      headers: {},
      options: { temperature: pr.tempReason, top_p: 0.9, repeat_penalty: 1.08, seed: 42, num_ctx: pr.ctxReason, num_predict: 4096 },
      defaultPrompt: "Summarize clean microservice architecture in 2 bullet points.",
      notes: "Installed · 3-strike escalation and logic verification."
    },
    {
      id: "API_OLLAMA_VISION",
      name: "👁️ Qwen2.5-VL 7B (UI, Sprite & Mermaid Visual QA)",
      role: "vision_qa",
      vramFit: "6.0 GB · 100% GPU (RTX 4060)",
      kind: "ollama",
      baseUrl: "http://127.0.0.1:11434",
      endpoint: "/api/generate",
      method: "POST",
      model: "qwen2.5vl:7b",
      keepAlive: "3m",
      systemPrompt: "You are a UI/UX and game visuals QA specialist. Detect overflow, alignment, contrast, and readability issues.",
      headers: {},
      options: { temperature: 0.1, top_p: 0.9, seed: 42, num_ctx: 4096, num_predict: 1024 },
      defaultPrompt: "List any alignment and readability issues in this UI screenshot.",
      notes: "Installed · ComfyUI outputs, UI screenshots, and Mermaid PNG inspection."
    },
    {
      id: "API_OLLAMA_MICRO",
      name: "🚀 Qwen3 1.7B (Ultra-Fast Summary & Health Check)",
      role: "micro_fast",
      vramFit: "1.4 GB · Ultra-Fast GPU",
      kind: "ollama",
      baseUrl: "http://127.0.0.1:11434",
      endpoint: "/api/generate",
      method: "POST",
      model: "qwen3:1.7b",
      keepAlive: "5m",
      systemPrompt: "Respond concisely and clearly in a single short paragraph.",
      headers: {},
      options: { temperature: 0.1, top_p: 0.9, seed: 42, num_ctx: 4096, num_predict: 512 },
      defaultPrompt: "Are you up and running? Reply in 1 short sentence.",
      notes: "Installed · Instant ping, tagging, and quick micro-tasks."
    },
    {
      id: "API_OLLAMA_HEAVY_14B",
      name: "🏋️ Qwen2.5-Coder 14B (Opt-In Heavy Refactor — Shared RAM)",
      role: "heavy_optin",
      vramFit: "9.0 GB · Opt-In (Spills to RAM)",
      kind: "ollama",
      baseUrl: "http://127.0.0.1:11434",
      endpoint: "/api/generate",
      method: "POST",
      model: "qwen2.5-coder:14b",
      keepAlive: "2m",
      systemPrompt: "Use only for manually selected deep architectural refactoring tasks. " + sysBase,
      headers: {},
      options: { temperature: 0.0, top_p: 0.9, seed: 42, num_ctx: 4096, num_predict: 2048 },
      defaultPrompt: "Refactor this module cleanly without breaking public interfaces.",
      notes: "Installed (Opt-in) · Never auto-selected; uses num_ctx=4096 for memory safety."
    },
    {
      id: "API_COMFYUI_LOCAL",
      name: "🎨 ComfyUI Local Image Gen (flux1-schnell-fp8)",
      role: "image_gen",
      vramFit: "8 GB VRAM · Auto Ollama Handoff",
      kind: "comfyui",
      baseUrl: "http://127.0.0.1:8188",
      endpoint: "/prompt",
      method: "POST",
      model: "flux1-schnell-fp8.safetensors",
      keepAlive: "",
      systemPrompt: "",
      headers: {},
      options: { steps: pr.comfySteps, cfg: 1.0, width: pr.comfySize, height: pr.comfySize, autoUnloadOllama: true, autoFreeVramAfter: true },
      defaultPrompt: "A clean isometric 2D game icon of a golden compass, white background",
      notes: "RTX 4060 8GB: 4 steps, cfg 1.0 · Supports Ollama VRAM handoff before runs and /free afterward."
    }
  ];
}

function isLocalhostUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch (e) {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase();
  return host === "127.0.0.1" || host === "localhost" || host === "[::1]" || host === "::1";
}

function assertAllowedRunnerUrl(rawUrl, apiCfg) {
  const kind = apiCfg && apiCfg.kind;
  const isLocalOnlyKind = kind === "ollama" || kind === "comfyui";
  const allowRemote = !isLocalOnlyKind && Boolean(apiCfg && apiCfg.allowRemote === true);
  if (!allowRemote && !isLocalhostUrl(rawUrl)) {
    throw new Error("SSRF Guard: Only localhost URLs (127.0.0.1, localhost, ::1) are allowed: " + rawUrl);
  }
}

function httpRequestJson(fullUrl, method, headers, bodyObj, timeoutMs) {
  return new Promise(function (resolve, reject) {
    let parsed;
    try { parsed = new URL(fullUrl); } catch (e) { return reject(new Error("Invalid URL: " + fullUrl)); }
    const isHttps = parsed.protocol === "https:";
    const lib = isHttps ? https : http;
    const payload = bodyObj != null ? (typeof bodyObj === "string" ? bodyObj : JSON.stringify(bodyObj)) : null;
    const reqHeaders = Object.assign({}, headers || {});
    if (payload != null && !reqHeaders["Content-Type"] && !reqHeaders["content-type"]) {
      reqHeaders["Content-Type"] = "application/json";
    }
    if (payload != null) {
      reqHeaders["Content-Length"] = Buffer.byteLength(payload);
    }

    const t0 = Date.now();
    const req = lib.request({
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: method || "GET",
      headers: reqHeaders,
      timeout: timeoutMs || 60000
    }, function (res) {
      let raw = "";
      res.on("data", function (c) { raw += c.toString("utf8"); });
      res.on("end", function () {
        const ms = Date.now() - t0;
        let json = null;
        try { json = raw ? JSON.parse(raw) : null; } catch (e) {}
        resolve({ status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 300, latencyMs: ms, json: json, raw: raw });
      });
    });

    req.on("timeout", function () {
      req.destroy(new Error("Request timed out (" + (timeoutMs || 60000) + "ms)."));
    });
    req.on("error", function (err) {
      reject(err);
    });
    if (payload != null) req.write(payload);
    req.end();
  });
}

function createApiRunnerStore(saveDir) {
  const APIS_FILE = path.join(saveDir, "custom_apis.json");

  function loadApis() {
    try {
      if (fs.existsSync(APIS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(APIS_FILE, "utf8"));
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}
    return makeDefaultApis("game_2d");
  }

  function saveApis(list) {
    fs.mkdirSync(saveDir, { recursive: true });
    const tmp = APIS_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(list, null, 2), "utf8");
    fs.renameSync(tmp, APIS_FILE);
    return list;
  }

  function applyProjectPreset(presetId) {
    const preset = PROJECT_PRESETS[presetId] || PROJECT_PRESETS.game_2d;
    const tunedDefaults = makeDefaultApis(preset.id);
    const existing = loadApis();
    const defaultIds = new Set(tunedDefaults.map(function (d) { return d.id; }));
    // Preserve any user-created custom APIs while updating all project-tuned local model profiles!
    const userCustom = existing.filter(function (x) { return !defaultIds.has(x.id); });
    const merged = tunedDefaults.concat(userCustom);
    saveApis(merged);
    return { preset: preset, apis: merged };
  }

  function upsertApi(item) {
    const list = loadApis();
    const id = String(item.id || ("API_" + Date.now().toString().slice(-4))).replace(/[^a-zA-Z0-9_]/g, "_").toUpperCase();
    const clean = {
      id: id,
      name: String(item.name || id).slice(0, 90),
      role: String(item.role || "custom").slice(0, 40),
      vramFit: String(item.vramFit || "").slice(0, 60),
      kind: ["ollama", "comfyui", "openai_compat", "custom_http"].includes(item.kind) ? item.kind : "custom_http",
      baseUrl: String(item.baseUrl || "").replace(/\/+$/, ""),
      endpoint: String(item.endpoint || "/"),
      method: String(item.method || "POST").toUpperCase(),
      model: String(item.model || ""),
      keepAlive: item.keepAlive != null ? String(item.keepAlive) : "5m",
      systemPrompt: String(item.systemPrompt || ""),
      headers: (item.headers && typeof item.headers === "object") ? item.headers : {},
      options: (item.options && typeof item.options === "object") ? item.options : {},
      defaultPrompt: String(item.defaultPrompt || ""),
      notes: String(item.notes || "")
    };
    const idx = list.findIndex(function (x) { return x.id === id; });
    if (idx !== -1) list[idx] = clean;
    else list.push(clean);
    saveApis(list);
    return clean;
  }

  function deleteApi(id) {
    const list = loadApis().filter(function (x) { return x.id !== id; });
    saveApis(list);
    return list;
  }

  async function pingApi(apiCfg) {
    const base = String(apiCfg.baseUrl || "").replace(/\/+$/, "");
    if (!base) throw new Error("baseUrl cannot be empty.");
    assertAllowedRunnerUrl(base, apiCfg);

    if (apiCfg.kind === "ollama") {
      const targetUrl = base + "/api/tags";
      assertAllowedRunnerUrl(targetUrl, apiCfg);
      const r = await httpRequestJson(targetUrl, "GET", apiCfg.headers, null, 5000);
      const models = (r.json && Array.isArray(r.json.models)) ? r.json.models.map(function (m) { return m.name; }) : [];
      const installed = apiCfg.model ? models.includes(apiCfg.model) : true;
      return {
        ok: r.ok, status: r.status, latencyMs: r.latencyMs, models: models, installed: installed,
        detail: "Ollama online (" + models.length + " models · " + (installed ? ("✅ " + apiCfg.model + " ready") : ("⚠️ " + apiCfg.model + " not installed")) + ")"
      };
    }
    if (apiCfg.kind === "comfyui") {
      const targetUrl = base + "/system_stats";
      assertAllowedRunnerUrl(targetUrl, apiCfg);
      const r = await httpRequestJson(targetUrl, "GET", apiCfg.headers, null, 5000);
      const dev = r.json && Array.isArray(r.json.devices) && r.json.devices[0] ? r.json.devices[0].name : "GPU";
      return { ok: r.ok, status: r.status, latencyMs: r.latencyMs, detail: "ComfyUI online (" + dev + ")", stats: r.json };
    }
    if (apiCfg.kind === "openai_compat") {
      const targetUrl = base + "/v1/models";
      assertAllowedRunnerUrl(targetUrl, apiCfg);
      const r = await httpRequestJson(targetUrl, "GET", apiCfg.headers, null, 6000);
      return { ok: r.ok, status: r.status, latencyMs: r.latencyMs, detail: "OpenAI-compatible API responded (HTTP " + r.status + ")" };
    }
    const ep = apiCfg.endpoint || "/";
    const targetUrl = base + (ep.startsWith("/") ? ep : ("/" + ep));
    assertAllowedRunnerUrl(targetUrl, apiCfg);
    const r = await httpRequestJson(targetUrl, "GET", apiCfg.headers, null, 6000);
    return { ok: r.ok, status: r.status, latencyMs: r.latencyMs, detail: "HTTP " + r.status };
  }

  async function runApi(apiCfg, input) {
    const base = String(apiCfg.baseUrl || "").replace(/\/+$/, "");
    if (!base) throw new Error("baseUrl cannot be empty.");
    assertAllowedRunnerUrl(base, apiCfg);
    const prompt = String((input && input.prompt) != null ? input.prompt : (apiCfg.defaultPrompt || ""));
    const customBody = input && input.bodyJson;
    const timeoutMs = Number((input && input.timeoutMs) || 60000);

    if (apiCfg.kind === "ollama") {
      const ep = apiCfg.endpoint || "/api/generate";
      const targetUrl = base + (ep.startsWith("/") ? ep : ("/" + ep));
      assertAllowedRunnerUrl(targetUrl, apiCfg);
      const payload = customBody || {
        model: (input && input.model) || apiCfg.model || "qwen2.5-coder:7b",
        prompt: prompt,
        system: (input && input.systemPrompt) || apiCfg.systemPrompt || undefined,
        keep_alive: apiCfg.keepAlive || "5m",
        stream: false,
        options: Object.assign({ temperature: 0, seed: 42, num_ctx: 8192 }, apiCfg.options || {})
      };
      const r = await httpRequestJson(targetUrl, "POST", apiCfg.headers, payload, timeoutMs);
      let thinking = "";
      let finalAnswer = "";
      if (r.json && typeof r.json === "object" && ("response" in r.json || "thinking" in r.json || "message" in r.json)) {
        const msg = r.json.message || {};
        const respText = String(r.json.response != null ? r.json.response : (msg.content || ""));
        const nativeThink = String(r.json.thinking != null ? r.json.thinking : (msg.thinking || "")).trim();
        const thinkMatch = respText.match(/<think>([\s\S]*?)<\/think>/i);
        thinking = nativeThink || (thinkMatch ? thinkMatch[1].trim() : "");
        finalAnswer = thinkMatch ? respText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim() : respText.trim();
        if (!finalAnswer && thinking) finalAnswer = thinking;
      } else {
        const rawOut = String(r.raw || "");
        const thinkMatch2 = rawOut.match(/<think>([\s\S]*?)<\/think>/i);
        thinking = thinkMatch2 ? thinkMatch2[1].trim() : "";
        finalAnswer = thinkMatch2 ? rawOut.replace(/<think>[\s\S]*?<\/think>/gi, "").trim() : rawOut.trim();
      }
      return {
        ok: r.ok, status: r.status, latencyMs: r.latencyMs,
        thinking: thinking,
        outputText: thinking && finalAnswer !== thinking
          ? ("💭 [Thinking Process]\n" + thinking + "\n\n✅ [Result]\n" + finalAnswer)
          : finalAnswer,
        finalAnswer: finalAnswer,
        data: r.json
      };
    }

    if (apiCfg.kind === "comfyui") {
      if (input && input.action === "free_vram") {
        const rFree = await httpRequestJson(base + "/free", "POST", apiCfg.headers, { unload_models: true, free_memory: true }, 10000);
        return { ok: rFree.ok, status: rFree.status, latencyMs: rFree.latencyMs, outputText: "🧹 ComfyUI VRAM freed (HTTP " + rFree.status + ")", data: rFree.json };
      }
      let wf = customBody;
      if (!wf && prompt.trim().startsWith("{")) {
        try { wf = JSON.parse(prompt); } catch (e) {}
      }
      if (wf && typeof wf === "object") {
        const ep = apiCfg.endpoint || "/prompt";
        const targetUrl = base + (ep.startsWith("/") ? ep : ("/" + ep));
        assertAllowedRunnerUrl(targetUrl, apiCfg);
        const payload = wf.prompt ? wf : { prompt: wf };
        const r = await httpRequestJson(targetUrl, "POST", apiCfg.headers, payload, timeoutMs);
        return {
          ok: r.ok, status: r.status, latencyMs: r.latencyMs,
          outputText: r.json && r.json.prompt_id ? ("🎨 ComfyUI job queued! prompt_id: " + r.json.prompt_id) : r.raw,
          data: r.json
        };
      }
      const rStat = await httpRequestJson(base + "/system_stats", "GET", apiCfg.headers, null, 6000);
      return {
        ok: rStat.ok, status: rStat.status, latencyMs: rStat.latencyMs,
        outputText: "🎨 ComfyUI ready! (Settings: " + JSON.stringify(apiCfg.options || {}) + ")\n\n" + JSON.stringify(rStat.json || {}, null, 2),
        data: rStat.json
      };
    }

    if (apiCfg.kind === "openai_compat") {
      const ep = apiCfg.endpoint || "/v1/chat/completions";
      const targetUrl = base + (ep.startsWith("/") ? ep : ("/" + ep));
      assertAllowedRunnerUrl(targetUrl, apiCfg);
      const msgs = [];
      if (apiCfg.systemPrompt) msgs.push({ role: "system", content: apiCfg.systemPrompt });
      msgs.push({ role: "user", content: prompt });
      const payload = customBody || {
        model: (input && input.model) || apiCfg.model || "gpt-4o-mini",
        messages: msgs,
        temperature: (apiCfg.options && apiCfg.options.temperature != null) ? apiCfg.options.temperature : 0
      };
      const r = await httpRequestJson(targetUrl, "POST", apiCfg.headers, payload, timeoutMs);
      const txt = r.json && r.json.choices && r.json.choices[0] && r.json.choices[0].message
        ? r.json.choices[0].message.content
        : r.raw;
      return { ok: r.ok, status: r.status, latencyMs: r.latencyMs, outputText: txt, data: r.json };
    }

    const ep = apiCfg.endpoint || "/";
    const url = base + (ep.startsWith("/") ? ep : ("/" + ep));
    assertAllowedRunnerUrl(url, apiCfg);
    const method = (apiCfg.method || "POST").toUpperCase();
    const payload = (method === "GET" || method === "HEAD") ? null : (customBody || (prompt ? { prompt: prompt } : {}));
    const r = await httpRequestJson(url, method, apiCfg.headers, payload, timeoutMs);
    return {
      ok: r.ok, status: r.status, latencyMs: r.latencyMs,
      outputText: r.json ? JSON.stringify(r.json, null, 2) : r.raw,
      data: r.json
    };
  }

  async function unloadOllamaModel(baseUrl, model) {
    const base = String(baseUrl || "http://127.0.0.1:11434").replace(/\/+$/, "");
    if (!isLocalhostUrl(base)) {
      throw new Error("SSRF Guard: Ollama unload is restricted to localhost URLs only: " + base);
    }
    const targetUrl = base + "/api/generate";
    if (!isLocalhostUrl(targetUrl)) {
      throw new Error("SSRF Guard: Ollama unload is restricted to localhost URLs only: " + targetUrl);
    }
    const r = await httpRequestJson(targetUrl, "POST", {}, { model: model, keep_alive: 0 }, 10000);
    return { ok: r.ok, status: r.status, latencyMs: r.latencyMs };
  }

  return { loadApis, saveApis, applyProjectPreset, upsertApi, deleteApi, pingApi, runApi, unloadOllamaModel, APIS_FILE, PROJECT_PRESETS };
}

module.exports = { createApiRunnerStore, makeDefaultApis, PROJECT_PRESETS, isLocalhostUrl };
