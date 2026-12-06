// BlueprintUMLDiagram — Frontend UI Components, SVG Button Generator & ComfyUI Visual Assets CRUD Store
// Persists UI components in saves/blueprint/ui_components.json and SVG/PNG visuals in saves/ui_assets/.
"use strict";

const fs = require("fs");
const path = require("path");

const SVG_ICONS = {
  wand: '<path d="M12 4l1.5 3.5L17 9l-3.5 1.5L12 14l-1.5-3.5L7 9l3.5-1.5L12 4zM5 17l5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  play: '<polygon points="8,5 19,12 8,19" fill="currentColor"/>',
  bolt: '<polygon points="13,2 4,14 11,14 10,22 20,10 13,10" fill="currentColor"/>',
  brain: '<circle cx="12" cy="12" r="7" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="9.5" cy="10.5" r="1.4" fill="currentColor"/><circle cx="14.5" cy="10.5" r="1.4" fill="currentColor"/><path d="M9 15c1.5 1.3 4.5 1.3 6 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" stroke="currentColor" stroke-width="2" fill="none"/>',
  save: '<path d="M5 4h11l3 3v13H5V4z" stroke="currentColor" stroke-width="2" fill="none"/><rect x="8" y="4" width="7" height="5" fill="currentColor" opacity="0.35"/><rect x="8" y="13" width="8" height="6" rx="1" fill="currentColor" opacity="0.45"/>',
  plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  gear: '<circle cx="12" cy="12" r="3.5" stroke="currentColor" stroke-width="2" fill="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
};

function escXml(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function generateButtonSvg(comp) {
  const c = comp || {};
  const label = String(c.label || c.name || "Button").replace(/^[^\w\u00C0-\u024F\s]+/u, "").trim() || "Button";
  const bg = c.bgColor || "#7c3aed";
  const fg = c.textColor || "#ffffff";
  const border = c.borderColor || "#c084fc";
  const radius = Math.max(0, Math.min(28, Number(c.radius != null ? c.radius : 12)));
  const style = c.svgStyle || "glossy";
  const iconKey = c.svgIcon || "wand";
  const iconMarkup = SVG_ICONS[iconKey] || SVG_ICONS.wand;
  const w = Math.max(180, Math.min(340, 86 + label.length * 9));
  const h = c.size === "lg" ? 56 : (c.size === "sm" ? 40 : 48);
  const cy = Math.round(h / 2);
  const fz = c.size === "lg" ? 16 : (c.size === "sm" ? 13 : 14.5);

  const glossRect = style === "glossy"
    ? `<rect x="3" y="3" width="${w - 6}" height="${Math.round(h * 0.44)}" rx="${Math.max(2, radius - 2)}" fill="#ffffff" opacity="0.16"/>`
    : "";
  const shadowFilter = style === "neon"
    ? `<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="0" stdDeviation="3.2" flood-color="${escXml(border)}" flood-opacity="0.75"/></filter>`
    : `<filter id="glow" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.4"/></filter>`;
  const fillVal = style === "glass" ? `${escXml(bg)}` : "url(#btnGrad)";
  const fillOpacity = style === "glass" ? ' fill-opacity="0.32"' : "";

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escXml(label)}">`,
    `  <defs>`,
    `    <linearGradient id="btnGrad" x1="0%" y1="0%" x2="100%" y2="100%">`,
    `      <stop offset="0%" stop-color="${escXml(bg)}" stop-opacity="1"/>`,
    `      <stop offset="100%" stop-color="${escXml(border)}" stop-opacity="0.82"/>`,
    `    </linearGradient>`,
    `    ${shadowFilter}`,
    `  </defs>`,
    `  <g filter="url(#glow)">`,
    `    <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="${radius}" fill="${fillVal}"${fillOpacity} stroke="${escXml(border)}" stroke-width="2.2"/>`,
    `    ${glossRect}`,
    `    <g transform="translate(16, ${cy - 12})" color="${escXml(fg)}">${iconMarkup}</g>`,
    `    <text x="${Math.round((w + 26) / 2)}" y="${cy + 5}" text-anchor="middle" fill="${escXml(fg)}" font-family="Segoe UI, system-ui, sans-serif" font-size="${fz}" font-weight="800" letter-spacing="0.3">${escXml(label)}</text>`,
    `  </g>`,
    `</svg>`
  ].join("\n");
}

function makeDefaultUiComponents() {
  return [
    {
      id: "UI_BTN_GENERATE",
      kind: "button",
      name: "ComfyUI Generate Image Button",
      label: "Generate Image (ComfyUI)",
      placeholder: "",
      bgColor: "#7c3aed",
      textColor: "#ffffff",
      borderColor: "#c084fc",
      radius: 12,
      size: "md",
      svgIcon: "wand",
      svgStyle: "glossy",
      linkedModelId: "API_COMFYUI_LOCAL",
      imageUrl: "/saves/ui_assets/btn_generate_comfy.svg",
      comfyPrompt: "glossy purple magic wand icon, flat vector UI icon, transparent background",
      action: "POST /api/runners/run -> API_COMFYUI_LOCAL",
      notes: "Primary ComfyUI image generation SVG button."
    },
    {
      id: "UI_BTN_RUN",
      kind: "button",
      name: "Run / Start SVG Button",
      label: "Run / Test",
      placeholder: "",
      bgColor: "#15803d",
      textColor: "#f0fdf4",
      borderColor: "#4ade80",
      radius: 12,
      size: "md",
      svgIcon: "play",
      svgStyle: "glossy",
      linkedModelId: "API_OLLAMA_CODER",
      imageUrl: "/saves/ui_assets/btn_play_run.svg",
      comfyPrompt: "emerald green glossy play button icon, game UI",
      action: "run:active_workflow",
      notes: "Local model or workflow execution SVG button."
    },
    {
      id: "UI_BTN_COMPILE",
      kind: "button",
      name: "Compile & Mermaid SVG Button",
      label: "Compile + Mermaid",
      placeholder: "",
      bgColor: "#b45309",
      textColor: "#fef3c7",
      borderColor: "#facc15",
      radius: 12,
      size: "md",
      svgIcon: "bolt",
      svgStyle: "neon",
      imageUrl: "/saves/ui_assets/btn_compile_blueprint.svg",
      comfyPrompt: "golden lightning bolt button badge, dark UI",
      action: "blueprint:compile",
      notes: "Blueprint compiler and Mermaid export SVG button."
    },
    {
      id: "UI_BTN_AUDIT_R1",
      kind: "button",
      name: "DeepSeek R1 Audit SVG Button",
      label: "R1 Architecture Audit",
      placeholder: "",
      bgColor: "#0e7490",
      textColor: "#ecfeff",
      borderColor: "#38bdf8",
      radius: 12,
      size: "md",
      svgIcon: "brain",
      svgStyle: "neon",
      linkedModelId: "API_DEEPSEEK_R1",
      imageUrl: "/saves/ui_assets/btn_audit_r1.svg",
      comfyPrompt: "glowing cyan AI brain icon, clean dark UI",
      action: "POST /api/runners/run -> API_DEEPSEEK_R1",
      notes: "DeepSeek R1 8B consistency audit SVG button."
    },
    {
      id: "UI_BTN_SHIELD",
      kind: "button",
      name: "Security & Shield SVG Button",
      label: "Security & Skills",
      placeholder: "",
      bgColor: "#1d4ed8",
      textColor: "#eff6ff",
      borderColor: "#60a5fa",
      radius: 12,
      size: "md",
      svgIcon: "shield",
      svgStyle: "glass",
      imageUrl: "/saves/ui_assets/btn_security_shield.svg",
      comfyPrompt: "blue cyber shield icon, minimal flat vector",
      action: "open:security_skills",
      notes: "Security policy and skill downloader SVG button."
    },
    {
      id: "UI_BTN_SAVE_SVG",
      kind: "button",
      name: "Save & Download SVG Button",
      label: "Save / Download SVG",
      placeholder: "",
      bgColor: "#4338ca",
      textColor: "#eef2ff",
      borderColor: "#818cf8",
      radius: 12,
      size: "md",
      svgIcon: "save",
      svgStyle: "glossy",
      imageUrl: "/saves/ui_assets/btn_save_export.svg",
      comfyPrompt: "indigo save export icon, crisp UI vector",
      action: "export:svg",
      notes: "SVG export and save button."
    },
    {
      id: "UI_INPUT_PROMPT",
      kind: "input",
      name: "ComfyUI Prompt Input Field",
      label: "Image Prompt",
      placeholder: "e.g. golden compass icon, 2D game art...",
      bgColor: "#0b1120",
      textColor: "#f8fafc",
      borderColor: "#475569",
      radius: 8,
      size: "md",
      imageUrl: "",
      comfyPrompt: "",
      action: "bind:comfyPrompt",
      notes: "Text input component for entering ComfyUI prompts."
    },
    {
      id: "UI_CARD_PREVIEW",
      kind: "card",
      name: "Live Output & Gallery Card",
      label: "Recently Generated Images & SVGs",
      placeholder: "ComfyUI outputs and generated SVG buttons are previewed here.",
      bgColor: "#162034",
      textColor: "#f8fafc",
      borderColor: "#22c55e",
      radius: 12,
      size: "md",
      imageUrl: "",
      comfyPrompt: "",
      action: "gallery:select",
      notes: "Card layout for previewing generated visual assets."
    }
  ];
}

function createUiBuilderStore(saveDir) {
  const UI_FILE = path.join(saveDir, "ui_components.json");
  const UI_ASSETS_DIR = path.join(saveDir, "..", "ui_assets");

  function ensureDirs() {
    fs.mkdirSync(saveDir, { recursive: true });
    fs.mkdirSync(UI_ASSETS_DIR, { recursive: true });
  }

  function ensureStarterSvgs() {
    ensureDirs();
    const defaults = makeDefaultUiComponents();
    defaults.forEach(function (c) {
      if (c.kind === "button" && c.imageUrl && c.imageUrl.endsWith(".svg")) {
        const fname = path.basename(c.imageUrl);
        const full = path.join(UI_ASSETS_DIR, fname);
        if (!fs.existsSync(full)) {
          fs.writeFileSync(full, generateButtonSvg(c), "utf8");
        }
      }
    });
  }

  function loadComponents() {
    ensureStarterSvgs();
    try {
      if (fs.existsSync(UI_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(UI_FILE, "utf8"));
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return makeDefaultUiComponents();
  }

  function saveComponents(list) {
    ensureDirs();
    const tmp = UI_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(list, null, 2), "utf8");
    fs.renameSync(tmp, UI_FILE);
    return list;
  }

  function upsertComponent(item) {
    const list = loadComponents();
    const allowedKinds = ["button", "image", "card", "input", "navbar", "modal"];
    const id = String(item.id || ("UI_" + Date.now().toString().slice(-4))).replace(/[^a-zA-Z0-9_]/g, "_").toUpperCase();
    const clean = {
      id: id,
      kind: allowedKinds.includes(item.kind) ? item.kind : "button",
      name: String(item.name || item.label || id).slice(0, 80),
      label: String(item.label || item.name || id).slice(0, 120),
      placeholder: String(item.placeholder || "").slice(0, 200),
      bgColor: String(item.bgColor || "#1e293b").slice(0, 24),
      textColor: String(item.textColor || "#f8fafc").slice(0, 24),
      borderColor: String(item.borderColor || "#38bdf8").slice(0, 24),
      radius: Math.max(0, Math.min(40, Number(item.radius != null ? item.radius : 12))),
      size: ["sm", "md", "lg"].includes(item.size) ? item.size : "md",
      svgIcon: SVG_ICONS[item.svgIcon] ? item.svgIcon : "wand",
      svgStyle: ["glossy", "neon", "flat", "glass"].includes(item.svgStyle) ? item.svgStyle : "glossy",
      linkedModelId: String(item.linkedModelId || "").slice(0, 60),
      imageUrl: String(item.imageUrl || "").slice(0, 300),
      comfyPrompt: String(item.comfyPrompt || "").slice(0, 600),
      action: String(item.action || "").slice(0, 160),
      notes: String(item.notes || "").slice(0, 400)
    };
    const idx = list.findIndex(function (x) { return x.id === id; });
    if (idx !== -1) list[idx] = clean;
    else list.push(clean);
    saveComponents(list);
    return clean;
  }

  function deleteComponent(id) {
    const list = loadComponents().filter(function (x) { return x.id !== id; });
    saveComponents(list);
    return list;
  }

  function listAssets() {
    ensureStarterSvgs();
    const out = [];
    const scanDir = function (dir, relPrefix, sourceTag) {
      if (!fs.existsSync(dir)) return;
      const files = fs.readdirSync(dir).filter(function (f) {
        return /\.(png|jpg|jpeg|webp|svg|gif|json|md|txt)$/i.test(f) && !f.endsWith(".tmp");
      });
      files.forEach(function (f) {
        const full = path.join(dir, f);
        try {
          const st = fs.statSync(full);
          if (!st.isFile()) return;
          const isImg = /\.(png|jpg|jpeg|webp|svg|gif)$/i.test(f);
          out.push({
            name: f,
            source: sourceTag,
            isImage: isImg,
            relPath: relPrefix + "/" + f,
            url: "/" + relPrefix + "/" + f,
            size: st.size
          });
        } catch (e) {}
      });
    };
    scanDir(UI_ASSETS_DIR, "saves/ui_assets", "ui_assets");
    scanDir(path.join(saveDir, "attachments"), "saves/blueprint/attachments", "attachments");
    return out;
  }

  function saveSvgAsset(name, compOrSvg) {
    ensureDirs();
    let safe = path.basename(String(name || "button.svg")).replace(/[^a-zA-Z0-9._-]/g, "_");
    if (!safe.endsWith(".svg")) safe += ".svg";
    const svgCode = typeof compOrSvg === "string" ? compOrSvg : generateButtonSvg(compOrSvg);
    const dest = path.join(UI_ASSETS_DIR, safe);
    fs.writeFileSync(dest, svgCode, "utf8");
    return {
      name: safe,
      relPath: "saves/ui_assets/" + safe,
      url: "/saves/ui_assets/" + safe,
      svg: svgCode,
      size: Buffer.byteLength(svgCode, "utf8")
    };
  }

  function saveAsset(name, dataUrl) {
    ensureDirs();
    const orig = path.basename(String(name || "asset.png")).replace(/[^a-zA-Z0-9._-]/g, "_");
    const ext = path.extname(orig).toLowerCase();
    if (![".png", ".jpg", ".jpeg", ".webp", ".svg", ".gif"].includes(ext)) {
      throw new Error("Unsupported image extension (allowed: png, jpg, webp, svg, gif).");
    }
    const safeName = Date.now() + "_" + orig.slice(-50);
    const dest = path.join(UI_ASSETS_DIR, safeName);
    const b64 = String(dataUrl || "").indexOf("base64,") !== -1 ? String(dataUrl).split("base64,")[1] : String(dataUrl || "");
    const buf = Buffer.from(b64, "base64");
    fs.writeFileSync(dest, buf);
    return { name: safeName, origName: orig, relPath: "saves/ui_assets/" + safeName, url: "/saves/ui_assets/" + safeName, size: buf.length };
  }

  function deleteAsset(name) {
    ensureDirs();
    const safe = path.basename(String(name || ""));
    const full = path.resolve(UI_ASSETS_DIR, safe);
    if (!full.startsWith(path.resolve(UI_ASSETS_DIR))) throw new Error("Forbidden");
    if (fs.existsSync(full) && fs.statSync(full).isFile()) fs.unlinkSync(full);
    return listAssets();
  }

  return {
    loadComponents, saveComponents, upsertComponent, deleteComponent,
    listAssets, saveAsset, saveSvgAsset, deleteAsset, generateButtonSvg,
    UI_FILE, UI_ASSETS_DIR
  };
}

module.exports = { createUiBuilderStore, makeDefaultUiComponents, generateButtonSvg };
