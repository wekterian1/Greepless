// Greepless — Project-Agnostic Configuration & Starter UML Templates
// Drop this entire folder into any web, mobile, backend, or game project!
(function (global) {
  "use strict";

  var DEFAULT_LAYERS = [
    { id: "ui", label: "1. UI / Frontend" },
    { id: "api", label: "2. API / Gateway" },
    { id: "core", label: "3. Core / Domain Logic" },
    { id: "middleware", label: "4. Middleware / Services" },
    { id: "data", label: "5. Data / DB / Cache" },
    { id: "infra", label: "6. Test / Deploy / Infra" }
  ];

  var DEFAULT_PRIORITIES = [
    { id: "P0", label: "🔥 P0 CRITICAL", color: "#EF4444" },
    { id: "P1", label: "⚡ P1 HIGH", color: "#F97316" },
    { id: "P2", label: "📌 P2 NORMAL", color: "#38BDF8" },
    { id: "P3", label: "💡 P3 IDEA", color: "#94A3B8" }
  ];

  var EN_TR_ALIASES = {
    ui: "interface screen frontend view",
    api: "service endpoint gateway rest",
    auth: "login identity user oauth",
    db: "database sql storage postgres",
    cache: "memory redis session",
    queue: "worker broker async",
    engine: "core runtime kernel",
    test: "validation qa spec",
    deploy: "release ci cd build"
  };

  var TEMPLATES = {
    fullstack: {
      name: "🌐 Web / Full-Stack App",
      nodes: [
        { id: "WEB_UI", title: "FRONTEND WEB UI", layer: "ui", status: "done", color: "#38BDF8", x: 50, y: 80, file: "src/ui/app.js", summary: "User interface, views, state management, and form validation." },
        { id: "AUTH_GW", title: "AUTH & API GATEWAY", layer: "api", status: "done", color: "#22C55E", x: 350, y: 80, file: "src/api/gateway.js", summary: "Authentication, token verification, rate limiting, and request routing." },
        { id: "CORE_SVC", title: "CORE BUSINESS LOGIC", layer: "core", status: "partial", color: "#F59E0B", x: 660, y: 80, file: "src/core/service.js", summary: "Primary business rules, validation logic, and domain models." },
        { id: "CACHE", title: "CACHE & SESSION", layer: "data", status: "planned", color: "#A855F7", x: 660, y: 270, file: "src/data/cache.js", summary: "High-speed caching and session storage layer." },
        { id: "DATABASE", title: "PRIMARY DATABASE", layer: "data", status: "done", color: "#10B981", x: 970, y: 150, file: "src/data/db.js", summary: "Persistent data storage, schema definitions, and migration management." },
        { id: "TEST_CI", title: "TEST & DEPLOY PIPELINE", layer: "infra", status: "planned", color: "#94A3B8", x: 970, y: 330, file: "tests/e2e.test.js", summary: "Automated unit/integration tests and release packaging." }
      ],
      edges: [
        { from: "WEB_UI", to: "AUTH_GW", color: "#38BDF8" },
        { from: "AUTH_GW", to: "CORE_SVC", color: "#22C55E" },
        { from: "CORE_SVC", to: "DATABASE", color: "#F59E0B" },
        { from: "CORE_SVC", to: "CACHE", color: "#A855F7" },
        { from: "DATABASE", to: "TEST_CI", color: "#94A3B8" }
      ],
      regions: [
        {
          id: "REG_1",
          title: "Core Service Extension Task",
          priority: "P0",
          order: 1,
          included: true,
          mode: "additive",
          x: 642, y: 60, w: 260, h: 162,
          targetNodeIds: ["CORE_SVC"],
          comment: "Add the new service method and its unit tests without modifying the working Auth or DB layers.",
          attachments: []
        }
      ]
    },
    microservices: {
      name: "🧩 Microservices / Event-Driven",
      nodes: [
        { id: "CLIENT", title: "WEB / MOBILE CLIENT", layer: "ui", status: "done", color: "#38BDF8", x: 40, y: 150, file: "client/", summary: "Client application." },
        { id: "GATEWAY", title: "API GATEWAY", layer: "api", status: "done", color: "#22C55E", x: 320, y: 150, file: "gateway/", summary: "Single entry point and authorization." },
        { id: "SVC_USER", title: "USER SERVICE", layer: "core", status: "done", color: "#F59E0B", x: 620, y: 40, file: "services/user/", summary: "User CRUD and profiles." },
        { id: "SVC_ORDER", title: "ORDER / WORKFLOW SVC", layer: "core", status: "partial", color: "#F97316", x: 620, y: 240, file: "examples/order-pipeline/services/order/", summary: "Order and workflow management." },
        { id: "BUS", title: "EVENT BUS / QUEUE", layer: "middleware", status: "done", color: "#EC4899", x: 920, y: 150, file: "examples/order-pipeline/infra/queue/event_bus.js", summary: "Async event queue protected by ACL, validator, rate limiting, and DLQ." },
        { id: "BUS_SEC_BRIDGE", title: "🛡️ BUS-DB SECURITY SHIELD", layer: "middleware", status: "done", color: "#38BDF8", x: 1200, y: 150, file: "examples/order-pipeline/infra/queue/db_security_bridge.js", summary: "Sanitization, topic permissions, and idempotency shield between BUS and DB." },
        { id: "DB_STORE", title: "DISTRIBUTED STORAGE", layer: "data", status: "done", color: "#10B981", x: 1480, y: 150, file: "infra/storage/", summary: "Database and object/file storage." }
      ],
      edges: [
        { from: "CLIENT", to: "GATEWAY", color: "#38BDF8" },
        { from: "GATEWAY", to: "SVC_USER", color: "#22C55E" },
        { from: "GATEWAY", to: "SVC_ORDER", color: "#F97316" },
        { from: "SVC_USER", to: "BUS", color: "#F59E0B" },
        { from: "SVC_ORDER", to: "BUS", color: "#EC4899" },
        { from: "BUS", to: "BUS_SEC_BRIDGE", color: "#38BDF8" },
        { from: "BUS_SEC_BRIDGE", to: "DB_STORE", color: "#10B981" }
      ],
      regions: []
    },
    game_app: {
      name: "🎮 Game / Interactive App",
      nodes: [
        { id: "INPUT_UI", title: "HUD & INPUT CONTROLLER", layer: "ui", status: "done", color: "#38BDF8", x: 50, y: 120, file: "ui/hud.js", summary: "Keyboard, touch, and menu interface." },
        { id: "ENGINE", title: "2D/3D CORE ENGINE", layer: "core", status: "done", color: "#22D3EE", x: 350, y: 120, file: "engine/core.js", summary: "Game loop, camera, physics, and animation." },
        { id: "SCENES", title: "SCENES & LEVELS", layer: "middleware", status: "partial", color: "#F97316", x: 660, y: 60, file: "scenes/", summary: "Levels, quests, and enemy AI." },
        { id: "ASSETS", title: "SPRITES & AUDIO", layer: "data", status: "done", color: "#A855F7", x: 660, y: 240, file: "assets/", summary: "Visuals, animations, and sound effects." },
        { id: "SAVE_SYNC", title: "SAVE & TELEMETRY", layer: "infra", status: "planned", color: "#10B981", x: 960, y: 140, file: "saves/", summary: "Save states, leaderboards, and analytics." }
      ],
      edges: [
        { from: "INPUT_UI", to: "ENGINE", color: "#38BDF8" },
        { from: "ASSETS", to: "ENGINE", color: "#A855F7" },
        { from: "ENGINE", to: "SCENES", color: "#22D3EE" },
        { from: "SCENES", to: "SAVE_SYNC", color: "#10B981" }
      ],
      regions: []
    },
    comfy_frontend: {
      name: "🎨 ComfyUI Frontend & UI Design",
      nodes: [
        { id: "UI_NAV", title: "🧭 TOP NAV & TAB BAR", layer: "ui", status: "done", color: "#38BDF8", x: 40, y: 60, file: "ui/navbar.html", summary: "Primary navigation, theme switcher, and mobile bottom bar." },
        { id: "UI_PROMPT", title: "⌨️ PROMPT & SETTINGS FORM", layer: "ui", status: "done", color: "#22D3EE", x: 40, y: 240, file: "ui/prompt_form.js", summary: "Positive/negative prompt, dimensions, seed, and model inputs." },
        { id: "UI_BTN_GEN", title: "🔘 GENERATE IMAGE BUTTON", layer: "ui", status: "done", color: "#A855F7", x: 340, y: 150, file: "ui/buttons.js", uiComponentId: "UI_BTN_GENERATE", summary: "Primary action button that triggers the ComfyUI queue." },
        { id: "COMFY_API", title: "🎨 COMFYUI LOCAL API", layer: "api", status: "done", color: "#F97316", x: 640, y: 150, file: "http://127.0.0.1:8188/prompt", apiId: "API_COMFYUI_LOCAL", apiKind: "comfyui", summary: "Local ComfyUI workflow runner and /free VRAM management." },
        { id: "UI_GALLERY", title: "🖼️ LIVE IMAGE GALLERY", layer: "ui", status: "partial", color: "#22C55E", x: 940, y: 60, file: "ui/gallery.js", uiComponentId: "UI_CARD_PREVIEW", summary: "Cards to preview, select, and download generated images." },
        { id: "ASSET_STORE", title: "💾 UI ASSET STORE", layer: "data", status: "done", color: "#10B981", x: 940, y: 240, file: "saves/ui_assets/", summary: "Button icons, backgrounds, and ComfyUI outputs." }
      ],
      edges: [
        { from: "UI_NAV", to: "UI_BTN_GEN", color: "#38BDF8" },
        { from: "UI_PROMPT", to: "UI_BTN_GEN", color: "#22D3EE" },
        { from: "UI_BTN_GEN", to: "COMFY_API", color: "#A855F7" },
        { from: "COMFY_API", to: "UI_GALLERY", color: "#F97316" },
        { from: "COMFY_API", to: "ASSET_STORE", color: "#10B981" }
      ],
      regions: [
        {
          id: "REG_UI_1",
          title: "ComfyUI Frontend Button & Image Customization",
          priority: "P0",
          order: 1,
          included: true,
          mode: "additive",
          x: 320, y: 130, w: 264, h: 162,
          targetNodeIds: ["UI_BTN_GEN"],
          comment: "🎨 Add new buttons, images, cards, and inputs from the Frontend & ComfyUI CRUD panel and place them on the canvas.",
          attachments: []
        }
      ]
    },
    blank: {
      name: "📄 Blank Canvas (Start from Scratch)",
      nodes: [
        { id: "START", title: "START NODE", layer: "core", status: "planned", color: "#38BDF8", x: 140, y: 160, file: "src/index.js", summary: "Edit your first component here or add new nodes." }
      ],
      edges: [],
      regions: []
    }
  };

  global.BP_UML_CONFIG = {
    projectTitle: "Greepless",
    storageKey: "blueprint_uml_diagram_standalone_v1",
    defaultLayers: DEFAULT_LAYERS,
    defaultPriorities: DEFAULT_PRIORITIES,
    enTrAliases: EN_TR_ALIASES,
    templates: TEMPLATES
  };
})(typeof window !== "undefined" ? window : globalThis);
